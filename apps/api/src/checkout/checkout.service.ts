import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import { and, eq, inArray, isNull, notInArray } from "drizzle-orm";
import {
  computeTotals,
  deliveryFeeForDistance,
  distanceKm,
  isDeliverable,
  koboToNaira,
  nairaToKobo,
  normalisePhone,
  roundKm,
  type CouponDto,
  type CouponRule,
  type LatLng,
  type OrderDto,
  type QuoteDto,
} from "@sidi/shared";
import { InjectDb } from "../db/database.module";
import type { Database, DbOrTx } from "../db/client";
import {
  addresses,
  branches,
  deliveries,
  inventory,
  nextOrderNumberSql,
  orderItems,
  orderStatusEvents,
  orders,
  productVariants,
  promotions,
  users,
} from "../db/schema";
import { CatalogService } from "../catalog/catalog.service";
import { PaymentsService } from "../payments/payments.service";
import { assetUrl } from "../common/assets";
import { NotificationsService } from "../notifications/notifications.service";
import type { SessionUser } from "../auth/session";
import { areaCentre, DELIVERY_AREAS } from "./areas";
import { pickupBranches } from "./branches";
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
    private readonly notifications: NotificationsService,
  ) {}

  listAreas(): { city: string; areas: string[] }[] {
    return Object.entries(DELIVERY_AREAS).map(([city, areas]) => ({ city, areas: Object.keys(areas).sort() }));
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
    // Delivery always leaves from the delivery store; pickup is priced and stocked at the chosen branch.
    let pickupBranchId = input.fulfillmentType === "pickup" ? input.branchId : undefined;
    if (input.fulfillmentType === "pickup" && !pickupBranchId) {
      const [first] = await db
        .select({ id: branches.id })
        .from(branches)
        .where(and(eq(branches.isActive, true), eq(branches.offersPickup, true)))
        .limit(1);
      pickupBranchId = first?.id;
    }
    const branch = await this.catalog.resolveBranch(pickupBranchId, db);
    if (input.fulfillmentType === "pickup" && input.branchId && !branch.offersPickup) {
      throw new UnprocessableEntityException("That branch doesn't offer pickup. Choose another one.");
    }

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

  async createOrder(input: CreateOrderInput, signedIn: SessionUser | null): Promise<OrderDto> {
    const phone = normalisePhone(input.customer.phone);
    if (!phone) throw new UnprocessableEntityException("Enter a valid Nigerian phone number.");
    if (input.fulfillmentType === "delivery" && !input.address && !input.addressId) {
      throw new UnprocessableEntityException("Choose a delivery address.");
    }
    if (input.addressId && !signedIn) throw new UnprocessableEntityException("Sign in to use a saved address.");

    const placed = await this.db.transaction(async (tx) => {
      let user: typeof users.$inferSelect | undefined;
      if (signedIn) {
        user = signedIn;
        // Signed in with Google, no number yet: keep the checkout number on the account.
        if (!signedIn.phone) {
          const [taken] = await tx.select({ id: users.id }).from(users).where(eq(users.phone, phone));
          if (!taken) {
            [user] = await tx.update(users).set({ phone }).where(eq(users.id, signedIn.id)).returning();
          }
        }
      } else {
        // Guest checkout: the order belongs to the phone number. Signing in with that number
        // (an SMS code proves it's theirs) shows the order in their account.
        await tx
          .insert(users)
          .values({ phone, fullName: input.customer.fullName, email: input.customer.email })
          .onConflictDoNothing({ target: users.phone });
        [user] = await tx.select().from(users).where(eq(users.phone, phone));
      }
      if (!user) throw new ConflictException("Could not create your account, please try again.");

      let addressId: string | null = null;
      let destination: QuoteInput["address"];
      if (input.fulfillmentType === "delivery") {
        if (input.addressId) {
          const [saved] = await tx
            .select()
            .from(addresses)
            .where(and(eq(addresses.id, input.addressId), eq(addresses.userId, user.id), isNull(addresses.archivedAt)));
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
          const userId = user.id;
          if (isDefault) await tx.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, userId));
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
        quote.lines.map((line, position) => ({
          orderId: order.id,
          position,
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
      await tx.insert(orderStatusEvents).values({ orderId: order.id, status: "pending_payment" });
      if (!this.payments.enabled) {
        // No payment step: tell the shopper the order is in. With Paystack on, they hear once it's paid.
        await this.notifications.queue(tx, { userId: user.id, orderId: order.id, event: "order_placed" });
      }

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

  async pickupBranches(user: SessionUser | null, from: { addressId?: string; latitude?: number; longitude?: number }) {
    let origin: LatLng | null = null;
    if (from.latitude !== undefined && from.longitude !== undefined) {
      origin = { latitude: from.latitude, longitude: from.longitude };
    } else if (from.addressId && user) {
      const [address] = await this.db
        .select()
        .from(addresses)
        .where(and(eq(addresses.id, from.addressId), eq(addresses.userId, user.id)));
      if (address?.latitude && address.longitude) {
        origin = { latitude: Number(address.latitude), longitude: Number(address.longitude) };
      } else if (address) {
        origin = areaCentre(address.city, address.area ?? undefined);
      }
    } else if (user) {
      const [address] = await this.db
        .select()
        .from(addresses)
        .where(and(eq(addresses.userId, user.id), eq(addresses.isDefault, true)));
      if (address?.latitude && address.longitude) {
        origin = { latitude: Number(address.latitude), longitude: Number(address.longitude) };
      }
    }
    const rows = await this.db.select().from(branches).where(eq(branches.isActive, true));
    return pickupBranches(rows, origin, new Date());
  }
}
