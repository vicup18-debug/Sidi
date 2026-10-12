import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import { and, asc, desc, eq, inArray, notInArray } from "drizzle-orm";
import {
  computeTotals,
  deliveryFeeForDistance,
  distanceKm,
  isDeliverable,
  koboToNaira,
  nairaToKobo,
  roundKm,
  DELIVERY_ETA_MINUTES,
  DELIVERY_STEPS,
  type ActiveOrderDto,
  type CouponDto,
  type CouponRule,
  type LatLng,
  type OrderDto,
  type QuoteDto,
  type SavedAddressDto,
  type ShopperDto,
} from "@sidi/shared";
import { InjectDb } from "../db/database.module";
import type { Database, DbOrTx } from "../db/client";
import {
  addresses,
  deliveries,
  inventory,
  nextOrderNumberSql,
  notifications,
  orderItems,
  orders,
  productVariants,
  promotions,
  users,
} from "../db/schema";
import { CatalogService } from "../catalog/catalog.service";
import { PaymentsService } from "../payments/payments.service";
import { assetUrl } from "../common/assets";
import { normalisePhone } from "../common/shopper";
import { areaCentre, DELIVERY_AREAS } from "./areas";
import type { CreateOrderInput, QuoteInput } from "./checkout.schemas";

const COUPON_ERRORS: Record<string, string> = {
  not_found: "That code doesn't exist.",
  inactive: "That code is no longer active.",
  not_started: "That code isn't active yet.",
  expired: "That code has expired.",
  used_up: "That code has reached its usage limit.",
  first_order_only: "That code is for your first order only.",
  below_minimum: "Your order is below this code's minimum.",
};

export function couponErrorMessage(code: string): string {
  return COUPON_ERRORS[code] ?? "That code can't be used on this order.";
}

type QuoteResult = QuoteDto & { promotionId: string | null };

@Injectable()
export class CheckoutService {
  constructor(
    @InjectDb() private readonly db: Database,
    private readonly catalog: CatalogService,
    private readonly payments: PaymentsService,
  ) {}

  listAreas(): { city: string; areas: string[] }[] {
    return Object.entries(DELIVERY_AREAS).map(([city, areas]) => ({ city, areas: Object.keys(areas).sort() }));
  }

  async shopperIdForPhone(phone: string | null): Promise<string | null> {
    if (!phone) return null;
    const [user] = await this.db.select({ id: users.id }).from(users).where(eq(users.phone, phone));
    return user?.id ?? null;
  }

  /** Looks a code up and checks the rules that don't depend on the basket. */
  async findCoupon(
    code: string,
    shopperId?: string | null,
    db: DbOrTx = this.db,
  ): Promise<{ coupon: CouponDto; id: string } | { error: string }> {
    const [promotion] = await db.select().from(promotions).where(eq(promotions.code, code.toUpperCase()));
    if (!promotion) return { error: "not_found" };
    const now = new Date();
    if (!promotion.isActive) return { error: "inactive" };
    if (promotion.startsAt && promotion.startsAt > now) return { error: "not_started" };
    if (promotion.expiresAt && promotion.expiresAt < now) return { error: "expired" };
    if (promotion.maxUses !== null && promotion.timesUsed >= promotion.maxUses) return { error: "used_up" };
    if (promotion.firstOrderOnly && shopperId) {
      const previous = await db
        .select({ id: orders.id })
        .from(orders)
        .where(and(eq(orders.userId, shopperId), notInArray(orders.status, ["cancelled", "failed", "pending_payment"])))
        .limit(1);
      if (previous.length > 0) return { error: "first_order_only" };
    }
    return {
      id: promotion.id,
      coupon: {
        code: promotion.code,
        description: promotion.description,
        discountType: promotion.discountType,
        discountValue:
          promotion.discountType === "percentage"
            ? Number(promotion.discountValue)
            : nairaToKobo(promotion.discountValue),
        minOrderValue: nairaToKobo(promotion.minOrderValue),
      },
    };
  }

  async quote(input: QuoteInput, shopperId?: string | null, db: DbOrTx = this.db): Promise<QuoteResult> {
    const branch = await this.catalog.resolveBranch(input.branchId, db);

    const variantIds = input.lines.map((line) => line.variantId);
    const variants = await db.query.productVariants.findMany({
      where: inArray(productVariants.id, variantIds),
      with: {
        product: { columns: { name: true, imageUrl: true, isActive: true } },
        inventory: { where: eq(inventory.branchId, branch.id), columns: { quantityAvailable: true } },
      },
    });
    const byId = new Map(variants.map((variant) => [variant.id, variant]));

    const lines = input.lines.map((line) => {
      const variant = byId.get(line.variantId);
      if (!variant) throw new NotFoundException(`Item ${line.variantId} not found`);
      const unitPrice = nairaToKobo(variant.price);
      const stock = variant.inventory[0]?.quantityAvailable ?? 0;
      return {
        variantId: variant.id,
        name: variant.product.name,
        unitLabel: variant.variantName,
        imageUrl: assetUrl(variant.product.imageUrl),
        quantity: line.quantity,
        unitPrice,
        lineTotal: unitPrice * line.quantity,
        available: variant.isActive && variant.product.isActive && stock >= line.quantity,
      };
    });

    let coupon: CouponDto | null = null;
    let promotionId: string | null = null;
    let couponError: string | null = null;
    if (input.couponCode) {
      const found = await this.findCoupon(input.couponCode, shopperId, db);
      if ("error" in found) couponError = found.error;
      else {
        coupon = found.coupon;
        promotionId = found.id;
      }
    }

    let deliveryFee = 0;
    let km: number | null = null;
    if (input.fulfillmentType === "delivery" && input.address) {
      const destination: LatLng | null =
        input.address.latitude !== undefined && input.address.longitude !== undefined
          ? { latitude: input.address.latitude, longitude: input.address.longitude }
          : areaCentre(input.address.city, input.address.area);
      if (destination && branch.latitude && branch.longitude) {
        km = roundKm(
          distanceKm({ latitude: Number(branch.latitude), longitude: Number(branch.longitude) }, destination),
        );
        if (!isDeliverable(km)) {
          throw new UnprocessableEntityException("This address is outside our delivery area. Choose pickup instead.");
        }
        deliveryFee = deliveryFeeForDistance(km);
      }
    }

    const rule: CouponRule | null = coupon
      ? {
          code: coupon.code,
          discountType: coupon.discountType,
          discountValue: coupon.discountValue,
          minOrderValue: coupon.minOrderValue,
        }
      : null;
    const totals = computeTotals({ lines, coupon: rule, deliveryFee });
    if (totals.couponError) {
      couponError = totals.couponError;
      coupon = null;
      promotionId = null;
    }

    return {
      branchId: branch.id,
      lines,
      subtotal: totals.subtotal,
      discount: totals.discount,
      deliveryFee: totals.deliveryFee,
      total: totals.total,
      distanceKm: km,
      coupon,
      couponError,
      promotionId,
    };
  }

  async createOrder(input: CreateOrderInput): Promise<OrderDto> {
    const phone = normalisePhone(input.customer.phone);
    if (!phone) throw new UnprocessableEntityException("Enter a valid Nigerian phone number.");
    if (input.fulfillmentType === "delivery" && !input.address && !input.addressId) {
      throw new UnprocessableEntityException("Choose a delivery address.");
    }

    const placed = await this.db.transaction(async (tx) => {
      // Guest checkout: the phone number identifies the shopper until SMS login exists.
      await tx
        .insert(users)
        .values({ phone, fullName: input.customer.fullName, email: input.customer.email })
        .onConflictDoNothing({ target: users.phone });
      const [user] = await tx.select().from(users).where(eq(users.phone, phone));
      if (!user) throw new ConflictException("Could not create your account, please try again.");

      let addressId: string | null = null;
      let destination: QuoteInput["address"];
      if (input.fulfillmentType === "delivery") {
        if (input.addressId) {
          const [saved] = await tx
            .select()
            .from(addresses)
            .where(and(eq(addresses.id, input.addressId), eq(addresses.userId, user.id)));
          if (!saved) throw new NotFoundException("Address not found");
          addressId = saved.id;
          destination = {
            area: saved.area ?? undefined,
            city: saved.city,
            latitude: saved.latitude ? Number(saved.latitude) : undefined,
            longitude: saved.longitude ? Number(saved.longitude) : undefined,
          };
        } else if (input.address) {
          const { isDefault, phone: recipientPhone, latitude, longitude, ...rest } = input.address;
          if (isDefault) await tx.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, user.id));
          const [created] = await tx
            .insert(addresses)
            .values({
              ...rest,
              userId: user.id,
              phone: normalisePhone(recipientPhone) ?? recipientPhone,
              latitude: latitude?.toFixed(6),
              longitude: longitude?.toFixed(6),
              isDefault: Boolean(isDefault),
            })
            .returning();
          addressId = created!.id;
          destination = input.address;
        }
      }

      // Price the order again on the server; the browser's figures are never trusted.
      const quote = await this.quote({ ...input, address: destination }, user.id, tx);
      const unavailable = quote.lines.filter((line) => !line.available);
      if (unavailable.length > 0) {
        throw new ConflictException({
          message: "Some items are no longer available in the quantity requested.",
          variantIds: unavailable.map((line) => line.variantId),
        });
      }
      if (input.couponCode && quote.couponError) {
        throw new UnprocessableEntityException(couponErrorMessage(quote.couponError));
      }

      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber: nextOrderNumberSql,
          userId: user.id,
          branchId: quote.branchId,
          addressId,
          fulfillmentType: input.fulfillmentType,
          deliveryDistanceKm: quote.distanceKm?.toFixed(1),
          note: input.note,
          paymentMethod: input.paymentMethod,
          subtotal: koboToNaira(quote.subtotal).toFixed(2),
          discountAmount: koboToNaira(quote.discount).toFixed(2),
          deliveryFee: koboToNaira(quote.deliveryFee).toFixed(2),
          totalAmount: koboToNaira(quote.total).toFixed(2),
          promotionId: quote.promotionId,
        })
        .returning();
      if (!order) throw new ConflictException("Could not create the order, please try again.");

      await tx.insert(orderItems).values(
        quote.lines.map((line) => ({
          orderId: order.id,
          productVariantId: line.variantId,
          productNameSnapshot: line.name,
          quantity: line.quantity,
          unitPrice: koboToNaira(line.unitPrice).toFixed(2),
          lineTotal: koboToNaira(line.lineTotal).toFixed(2),
        })),
      );
      if (input.fulfillmentType === "delivery") {
        await tx.insert(deliveries).values({ orderId: order.id });
      }
      await tx
        .insert(notifications)
        .values({ userId: user.id, orderId: order.id, channel: "sms", eventType: "order_placed" });

      return { order, user, total: quote.total };
    });

    // Opened after the order is committed, so a slow or failed Paystack call never
    // loses the order. Stock is taken and the coupon counted only once payment is
    // confirmed (PaymentsService.confirm), so abandoned payments don't hold stock.
    const { order, user, total } = placed;
    const payment = await this.payments.start({
      id: order.id,
      orderNumber: order.orderNumber,
      total,
      paymentMethod: order.paymentMethod,
      customerEmail: input.customer.email ?? user.email,
      customerPhone: phone,
    });
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      fulfillmentType: order.fulfillmentType,
      total,
      createdAt: order.createdAt.toISOString(),
      ...payment,
    };
  }

  async shopper(phone: string): Promise<ShopperDto | null> {
    const user = await this.db.query.users.findFirst({
      where: eq(users.phone, phone),
      with: { addresses: { where: eq(addresses.isDefault, true), limit: 1 } },
    });
    if (!user) return null;
    const names = user.fullName.trim().split(/\s+/);
    const initials = names
      .slice(0, 2)
      .map((name) => name[0]?.toUpperCase() ?? "")
      .join("");
    const address = user.addresses[0];
    return {
      id: user.id,
      fullName: user.fullName,
      firstName: names[0] ?? user.fullName,
      phone: user.phone,
      initials,
      defaultAddressLabel: address?.label ?? null,
      defaultAddressArea: address?.area ?? null,
    };
  }

  async addresses(phone: string): Promise<SavedAddressDto[]> {
    const shopperId = await this.shopperIdForPhone(phone);
    if (!shopperId) return [];
    const rows = await this.db
      .select()
      .from(addresses)
      .where(eq(addresses.userId, shopperId))
      .orderBy(desc(addresses.isDefault), asc(addresses.createdAt));
    return rows.map((address) => ({
      id: address.id,
      label: address.label ?? "Other",
      name: address.name,
      fullName: address.fullName,
      phone: address.phone,
      line1: address.line1,
      area: address.area,
      city: address.city,
      state: address.state,
      landmark: address.landmark,
      latitude: address.latitude ? Number(address.latitude) : null,
      longitude: address.longitude ? Number(address.longitude) : null,
      isDefault: address.isDefault,
    }));
  }

  async activeOrder(phone: string): Promise<ActiveOrderDto | null> {
    const shopperId = await this.shopperIdForPhone(phone);
    if (!shopperId) return null;
    const order = await this.db.query.orders.findFirst({
      where: and(
        eq(orders.userId, shopperId),
        inArray(orders.status, ["pending_payment", "paid", "packed", "dispatched"]),
      ),
      orderBy: desc(orders.createdAt),
      with: { delivery: true },
    });
    if (!order) return null;
    return describeActiveOrder(order, new Date());
  }

  async trackOrder(phone: string, orderNumber: string): Promise<TrackedOrder | null> {
    const shopperId = await this.shopperIdForPhone(phone);
    if (!shopperId) return null;
    const order = await this.db.query.orders.findFirst({
      where: and(eq(orders.userId, shopperId), eq(orders.orderNumber, orderNumber)),
      with: { delivery: true, items: true },
    });
    if (!order) return null;
    return {
      ...describeActiveOrder(order, new Date()),
      placedAt: order.createdAt.toISOString(),
      total: nairaToKobo(order.totalAmount),
      items: order.items.map((item) => ({
        name: item.productNameSnapshot,
        quantity: item.quantity,
        lineTotal: nairaToKobo(item.lineTotal),
      })),
      paymentReference: order.status === "pending_payment" ? await this.payments.latestReference(order.id) : null,
    };
  }
}

/** Read-only order lookup for the tracking page; only the order's own shopper can see it. */
export interface TrackedOrder extends ActiveOrderDto {
  placedAt: string;
  total: number;
  items: { name: string; quantity: number; lineTotal: number }[];
  paymentReference: string | null;
}

type OrderWithDelivery = typeof orders.$inferSelect & { delivery: typeof deliveries.$inferSelect | null };

export function describeActiveOrder(order: OrderWithDelivery, now: Date): ActiveOrderDto {
  const base = {
    orderNumber: order.orderNumber,
    fulfillmentType: order.fulfillmentType,
    status: order.status,
    totalSteps: order.fulfillmentType === "delivery" ? DELIVERY_STEPS.length : 4,
  };
  const n = order.orderNumber;
  switch (order.status) {
    case "delivered":
      return {
        ...base,
        currentStep: base.totalSteps - 1,
        headline: `Order ${n} was ${order.fulfillmentType === "delivery" ? "delivered" : "collected"}`,
        detail: "Thanks for shopping with Sidi and Sons.",
      };
    case "cancelled":
    case "failed":
      return {
        ...base,
        currentStep: 0,
        headline: `Order ${n} was cancelled`,
        detail: "Any payment taken will be refunded.",
      };
    case "pending_payment":
      return {
        ...base,
        currentStep: 1, // "Payment confirmed" is the step in progress
        headline: `Order ${n} is waiting for payment`,
        detail: "Complete payment and we'll start packing.",
      };
    case "paid":
      return {
        ...base,
        currentStep: 2, // paid; packing is in progress
        headline: `Order ${n} is confirmed`,
        detail: "We'll start packing it shortly.",
      };
    case "packed":
      return order.fulfillmentType === "pickup"
        ? {
            ...base,
            currentStep: 3,
            headline: `Order ${n} is ready for pickup`,
            detail: "Show your order number at the store.",
          }
        : { ...base, currentStep: 3, headline: `Order ${n} is packed`, detail: "Waiting for a rider to collect it." };
    default: {
      const pickedUp = order.delivery?.pickedUpAt ?? order.updatedAt;
      const time = pickedUp
        .toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Lagos" })
        .replace(/\s/g, "")
        .toLowerCase();
      const travelled = Math.floor((now.getTime() - pickedUp.getTime()) / 60_000);
      const remaining = Math.max(5, DELIVERY_ETA_MINUTES.min - 10 - travelled);
      const enRoute = order.delivery?.status === "en_route";
      return {
        ...base,
        currentStep: enRoute ? 4 : 3,
        headline: enRoute ? `Order ${n} is on the way` : `Order ${n} is with your rider`,
        detail: `Handed to rider at ${time}. Arriving in about ${remaining} minutes.`,
      };
    }
  }
}
