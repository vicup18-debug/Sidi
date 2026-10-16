import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { and, asc, desc, eq, inArray, lt, sql } from "drizzle-orm";
import {
  DELIVERY_ETA_MINUTES,
  DELIVERY_STEPS,
  nairaToKobo,
  PICKUP_STEPS,
  type ActiveOrderDto,
  type OrderDetailDto,
  type OrderListDto,
  type OrderStatus,
  type OrderSummaryDto,
  type OrderTab,
  type ReorderDto,
  type StatusTone,
  type TrackerStepDto,
} from "@sidi/shared";
import { InjectDb } from "../db/database.module";
import type { Database, DbOrTx } from "../db/client";
import {
  auditLogs,
  deliveries,
  inventory,
  orderItems,
  orderStatusEvents,
  orders,
  payments,
  productVariants,
  products,
  promotions,
  riders,
  rolePermissions,
  users,
} from "../db/schema";
import { CatalogService } from "../catalog/catalog.service";
import { PaymentsService } from "../payments/payments.service";
import { NotificationsService, type OrderEvent } from "../notifications/notifications.service";
import { assetUrl } from "../common/assets";
import type { SessionUser } from "../auth/session";
import { hoursLabel } from "../checkout/branches";

const TABS: Record<OrderTab, OrderStatus[]> = {
  active: ["pending_payment", "paid", "packed", "ready_for_pickup", "dispatched"],
  delivered: ["delivered"],
  cancelled: ["cancelled", "failed"],
};

/** Unpaid orders are cancelled after this long, so they don't sit in "Active" forever. */
const UNPAID_EXPIRY_MS = 2 * 60 * 60_000;

/** Status changes staff can make, and what each needs. */
const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  paid: ["packed", "cancelled"],
  packed: ["dispatched", "ready_for_pickup", "cancelled"],
  ready_for_pickup: ["delivered"],
  dispatched: ["delivered"],
};

type FullOrder = NonNullable<Awaited<ReturnType<OrdersService["loadOrder"]>>>;

export function statusBadge(
  status: OrderStatus,
  fulfillment: "delivery" | "pickup",
): { label: string; tone: StatusTone } {
  switch (status) {
    case "pending_payment":
      return { label: "Awaiting payment", tone: "warning" };
    case "paid":
      return { label: "Being prepared", tone: "brand" };
    case "packed":
      return { label: "Packed", tone: "brand" };
    case "ready_for_pickup":
      return { label: "Ready for pickup", tone: "success" };
    case "dispatched":
      return { label: "On the way", tone: "warning" };
    case "delivered":
      return { label: fulfillment === "pickup" ? "Collected" : "Delivered", tone: "success" };
    default:
      return { label: "Cancelled", tone: "neutral" };
  }
}

/** Minutes until a dispatched order arrives: a rough ride time from the distance, less time on the road. */
function minutesToArrival(distanceKm: number | null, pickedUpAt: Date | null, now: Date): number {
  const ride = Math.round(8 + 4 * (distanceKm ?? 4));
  const travelled = pickedUpAt ? Math.floor((now.getTime() - pickedUpAt.getTime()) / 60_000) : 0;
  return Math.max(5, Math.round((ride - travelled) / 5) * 5);
}

const formatClock = (date: Date) =>
  date
    .toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Lagos" })
    .replace(/\s/g, "")
    .toLowerCase();

@Injectable()
export class OrdersService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger("Orders");
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @InjectDb() private readonly db: Database,
    private readonly catalog: CatalogService,
    private readonly payments: PaymentsService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit() {
    if (process.env.ORDER_EXPIRY_WORKER === "off") return;
    this.timer = setInterval(() => void this.expireUnpaid().catch(() => undefined), 10 * 60_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private loadOrder(db: DbOrTx, where: ReturnType<typeof and>) {
    return db.query.orders.findFirst({
      where,
      with: {
        items: { orderBy: asc(orderItems.position), with: { variant: { with: { product: true } } } },
        delivery: { with: { rider: { with: { user: true } } } },
        events: { orderBy: asc(orderStatusEvents.createdAt) },
        payments: { orderBy: desc(payments.createdAt) },
        address: true,
        branch: true,
        promotion: true,
        user: true,
      },
    });
  }

  async list(user: SessionUser, tab: OrderTab): Promise<OrderListDto> {
    const countRows = await this.db
      .select({ status: orders.status, count: sql<number>`count(*)::int` })
      .from(orders)
      .where(eq(orders.userId, user.id))
      .groupBy(orders.status);
    const counts: Record<OrderTab, number> = { active: 0, delivered: 0, cancelled: 0 };
    for (const row of countRows) {
      for (const [name, statuses] of Object.entries(TABS) as [OrderTab, OrderStatus[]][]) {
        if (statuses.includes(row.status)) counts[name] += row.count;
      }
    }
    const rows = await this.db.query.orders.findMany({
      where: and(eq(orders.userId, user.id), inArray(orders.status, TABS[tab])),
      orderBy: desc(orders.createdAt),
      limit: 50,
      with: {
        items: { orderBy: asc(orderItems.position), with: { variant: { with: { product: true } } } },
        events: { orderBy: asc(orderStatusEvents.createdAt) },
        delivery: true,
      },
    });
    return {
      tab,
      counts,
      orders: rows.map((order): OrderSummaryDto => {
        const badge = statusBadge(order.status, order.fulfillmentType);
        const productIds = [...new Set(order.items.map((item) => item.variant.productId))];
        const thumbnails = productIds
          .map((id) => order.items.find((item) => item.variant.productId === id)!.variant.product.imageUrl)
          .filter((url): url is string => Boolean(url))
          .slice(0, 3)
          .map((url) => assetUrl(url)!);
        const completed =
          order.status === "delivered"
            ? (order.delivery?.deliveredAt ??
              [...order.events].reverse().find((event) => event.status === "delivered")?.createdAt ??
              order.updatedAt)
            : null;
        return {
          orderNumber: order.orderNumber,
          status: order.status,
          statusLabel: badge.label,
          statusTone: badge.tone,
          fulfillmentType: order.fulfillmentType,
          placedAt: order.createdAt.toISOString(),
          completedAt: completed?.toISOString() ?? null,
          itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
          productCount: productIds.length,
          total: nairaToKobo(order.totalAmount),
          thumbnails,
        };
      }),
    };
  }

  /** Active orders for the sidebar badge. */
  async activeCount(user: SessionUser): Promise<number> {
    const [row] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(orders)
      .where(and(eq(orders.userId, user.id), inArray(orders.status, TABS.active)));
    return row?.count ?? 0;
  }

  async detail(user: SessionUser, orderNumber: string): Promise<OrderDetailDto> {
    const order = await this.loadOrder(this.db, and(eq(orders.userId, user.id), eq(orders.orderNumber, orderNumber)));
    if (!order) throw new NotFoundException("Order not found");
    return this.toDetail(order, new Date());
  }

  /** The Home banner: the most recent order still in progress. */
  async activeOrder(user: SessionUser): Promise<ActiveOrderDto | null> {
    const order = await this.loadOrder(
      this.db,
      and(eq(orders.userId, user.id), inArray(orders.status, ["paid", "packed", "ready_for_pickup", "dispatched"])),
    );
    if (!order) return null;
    return this.toBanner(order, new Date());
  }

  async reorder(user: SessionUser, orderNumber: string): Promise<ReorderDto> {
    const order = await this.loadOrder(this.db, and(eq(orders.userId, user.id), eq(orders.orderNumber, orderNumber)));
    if (!order) throw new NotFoundException("Order not found");
    const productIds = [...new Set(order.items.map((item) => item.variant.productId))];
    const current = await this.catalog.productsByIds(productIds);
    const byId = new Map(current.map((product) => [product.id, product]));
    const lines: ReorderDto["lines"] = [];
    const unavailable: string[] = [];
    for (const item of order.items) {
      const product = byId.get(item.variant.productId);
      if (!product || !product.inStock || !item.variant.isActive) {
        unavailable.push(item.productNameSnapshot);
        continue;
      }
      // Same pack or colour as last time when it's still sold; otherwise the product's default.
      lines.push({ product: { ...product, variantId: item.variant.id }, quantity: item.quantity });
    }
    return { lines, unavailable };
  }

  /** Shopper cancellation, allowed until the order is packed. Paid orders are refunded. */
  async cancel(user: SessionUser, orderNumber: string): Promise<OrderDetailDto> {
    await this.db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(orders)
        .where(and(eq(orders.userId, user.id), eq(orders.orderNumber, orderNumber)))
        .for("update");
      if (!order) throw new NotFoundException("Order not found");
      if (order.status !== "pending_payment" && order.status !== "paid") {
        throw new ConflictException(cancelNote(order.status) ?? "This order can no longer be cancelled.");
      }
      await this.cancelInside(tx, order, user.id, "Cancelled by the shopper");
    });
    return this.detail(user, orderNumber);
  }

  /** Staff move an order along: packed, handed to a rider (or ready for pickup), delivered or collected. */
  async updateStatus(
    staff: SessionUser,
    orderNumber: string,
    input: { status: OrderStatus; riderId?: string },
  ): Promise<OrderDetailDto> {
    const permission = input.status === "cancelled" ? "orders.cancel" : "orders.update_status";
    const [allowed] = await this.db
      .select()
      .from(rolePermissions)
      .where(and(eq(rolePermissions.role, staff.role), eq(rolePermissions.permission, permission)));
    if (!allowed) throw new ForbiddenException("You don't have permission to do that.");

    const userId = await this.applyStatus(staff.id, orderNumber, input);
    const [owner] = await this.db.select().from(users).where(eq(users.id, userId));
    return this.detail(owner!, orderNumber);
  }

  /**
   * The order rules every status change goes through, whoever makes it: allowed next steps,
   * tracker history, rider hand-over, refund and restock on cancel, and the shopper's messages.
   * Returns the shopper's user id. actorId is null for the admin key (no signed-in staff member).
   */
  async applyStatus(
    actorId: string | null,
    orderNumber: string,
    input: { status: OrderStatus; riderId?: string },
  ): Promise<string> {
    let userId = "";
    await this.db.transaction(async (tx) => {
      const [order] = await tx.select().from(orders).where(eq(orders.orderNumber, orderNumber)).for("update");
      if (!order) throw new NotFoundException("Order not found");
      userId = order.userId;
      const allowedNext = NEXT_STATUS[order.status] ?? [];
      if (!allowedNext.includes(input.status)) {
        throw new BadRequestException(`An order that is ${order.status} can't become ${input.status}.`);
      }
      if (input.status === "dispatched" && order.fulfillmentType !== "delivery") {
        throw new BadRequestException("Pickup orders become ready for pickup, not dispatched.");
      }
      if (input.status === "ready_for_pickup" && order.fulfillmentType !== "pickup") {
        throw new BadRequestException("Delivery orders are dispatched, not made ready for pickup.");
      }
      if (input.status === "cancelled") {
        await this.cancelInside(tx, order, actorId, "Cancelled by staff");
        return;
      }

      await tx.update(orders).set({ status: input.status }).where(eq(orders.id, order.id));
      await tx.insert(orderStatusEvents).values({ orderId: order.id, status: input.status, actorUserId: actorId });

      if (input.status === "dispatched") {
        const riderId = input.riderId ?? (await this.pickRider(tx, order.branchId));
        if (!riderId) throw new BadRequestException("Assign a rider first.");
        await tx
          .insert(deliveries)
          .values({ orderId: order.id, riderId, status: "en_route", pickedUpAt: new Date() })
          .onConflictDoUpdate({
            target: deliveries.orderId,
            set: { riderId, status: "en_route", pickedUpAt: new Date() },
          });
      }
      if (input.status === "delivered" && order.fulfillmentType === "delivery") {
        await tx
          .update(deliveries)
          .set({ status: "delivered", deliveredAt: new Date() })
          .where(eq(deliveries.orderId, order.id));
      }
      const event: OrderEvent | null =
        input.status === "packed" && order.fulfillmentType === "pickup" ? null : (input.status as OrderEvent);
      if (event) await this.notifications.queue(tx, { userId: order.userId, orderId: order.id, event });
    });
    return userId;
  }

  /** Cancels unpaid orders left behind when shoppers abandon payment. */
  async expireUnpaid(now = new Date()): Promise<number> {
    const stale = await this.db
      .select()
      .from(orders)
      .where(
        and(eq(orders.status, "pending_payment"), lt(orders.createdAt, new Date(now.getTime() - UNPAID_EXPIRY_MS))),
      )
      .limit(100);
    for (const order of stale) {
      await this.db.transaction(async (tx) => {
        const [locked] = await tx.select().from(orders).where(eq(orders.id, order.id)).for("update");
        if (locked?.status !== "pending_payment") return;
        await tx.update(orders).set({ status: "cancelled" }).where(eq(orders.id, order.id));
        await tx
          .insert(orderStatusEvents)
          .values({ orderId: order.id, status: "cancelled", note: "Not paid within 2 hours" });
      });
    }
    if (stale.length) this.logger.log(`Cancelled ${stale.length} unpaid order(s).`);
    return stale.length;
  }

  private async cancelInside(tx: DbOrTx, order: typeof orders.$inferSelect, actorId: string | null, note: string) {
    if (order.status === "paid" || order.status === "packed") {
      // Refund first: if Paystack refuses, the order stays as it was.
      await this.payments.refundOrder(tx, order.id);
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
      for (const item of items) {
        await tx
          .update(inventory)
          .set({ quantityAvailable: sql`${inventory.quantityAvailable} + ${item.quantity}` })
          .where(and(eq(inventory.branchId, order.branchId), eq(inventory.productVariantId, item.productVariantId)));
      }
      if (order.promotionId) {
        await tx
          .update(promotions)
          .set({ timesUsed: sql`GREATEST(${promotions.timesUsed} - 1, 0)` })
          .where(eq(promotions.id, order.promotionId));
      }
      await tx.insert(auditLogs).values({
        actorUserId: actorId,
        action: "order_cancelled_refunded",
        entityType: "order",
        entityId: order.id,
        details: { orderNumber: order.orderNumber },
      });
    }
    await tx.update(orders).set({ status: "cancelled" }).where(eq(orders.id, order.id));
    await tx.insert(orderStatusEvents).values({ orderId: order.id, status: "cancelled", actorUserId: actorId, note });
    if (order.status !== "pending_payment") {
      await this.notifications.queue(tx, { userId: order.userId, orderId: order.id, event: "cancelled" });
    }
  }

  private async pickRider(tx: DbOrTx, branchId: string): Promise<string | null> {
    const [rider] = await tx
      .select({ id: riders.id })
      .from(riders)
      .where(and(eq(riders.branchId, branchId), eq(riders.isAvailable, true)))
      .limit(1);
    return rider?.id ?? null;
  }

  private steps(order: FullOrder, now: Date): { steps: TrackerStepDto[]; current: number } {
    const delivery = order.fulfillmentType === "delivery";
    const labels: readonly string[] = delivery ? DELIVERY_STEPS : PICKUP_STEPS;
    const eventAt = (status: OrderStatus) =>
      [...order.events].reverse().find((event) => event.status === status)?.createdAt ?? null;
    const times: (Date | null)[] = delivery
      ? [
          order.createdAt,
          eventAt("paid"),
          eventAt("packed"),
          order.delivery?.pickedUpAt ?? eventAt("dispatched"),
          // On its way from the moment the rider has it.
          order.delivery?.pickedUpAt ?? eventAt("dispatched"),
          order.delivery?.deliveredAt ?? eventAt("delivered"),
        ]
      : [order.createdAt, eventAt("paid"), eventAt("packed"), eventAt("ready_for_pickup"), eventAt("delivered")];

    let current: number;
    let detail: string | null = null;
    switch (order.status) {
      case "pending_payment":
        current = 0;
        detail = "Waiting for payment";
        break;
      case "paid":
        current = 1;
        detail = "Our team is picking your items";
        break;
      case "packed":
        current = 3;
        detail = delivery ? "Waiting for a rider to collect it" : "Getting it ready at the counter";
        break;
      case "ready_for_pickup":
        current = 3;
        detail = "Collect at the store before closing";
        break;
      case "dispatched":
        current = 4;
        detail = `Arriving in about ${minutesToArrival(
          order.deliveryDistanceKm ? Number(order.deliveryDistanceKm) : null,
          order.delivery?.pickedUpAt ?? null,
          now,
        )} minutes`;
        break;
      case "delivered":
        current = labels.length;
        break;
      default:
        current = -1;
    }
    const steps = labels.map((label, index): TrackerStepDto => {
      const state = index < current ? "done" : index === current ? "current" : "upcoming";
      return {
        label,
        state,
        at: state === "done" ? (times[index]?.toISOString() ?? null) : null,
        detail: state === "current" ? detail : null,
      };
    });
    return { steps, current };
  }

  toDetail(order: FullOrder, now: Date): OrderDetailDto {
    const badge = statusBadge(order.status, order.fulfillmentType);
    const { steps } = this.steps(order, now);
    const delivery = order.fulfillmentType === "delivery";
    const paid = order.payments.find((payment) => payment.status === "successful" || payment.status === "refunded");
    const pending = order.payments.find((payment) => payment.status === "initiated") ?? order.payments[0];
    const paidWith = paid ? paymentMethodLabel(paid) : null;

    const productIds = new Set(order.items.map((item) => item.variant.productId));
    const weighed = order.items.filter((item) => item.variant.product.soldByWeight);
    let weightNote: string | null = null;
    if (weighed.length === 1) {
      const item = weighed[0]!;
      const name = item.productNameSnapshot;
      const plural = /s$/i.test(name);
      const weight = packWeight(item.variant.variantName);
      weightNote = `${name} ${plural ? "are" : "is"} priced by weight. If ${plural ? "they weigh" : "it weighs"} less than ${weight ?? "the pack size"}, we refund the difference.`;
    } else if (weighed.length > 1) {
      weightNote = "Items sold by weight are priced at packing. If they weigh less, we refund the difference.";
    }

    let etaLabel: string | null = null;
    if (order.status === "dispatched") {
      etaLabel = `Arriving in about ${minutesToArrival(
        order.deliveryDistanceKm ? Number(order.deliveryDistanceKm) : null,
        order.delivery?.pickedUpAt ?? null,
        now,
      )} minutes`;
    } else if (delivery && (order.status === "paid" || order.status === "packed")) {
      etaLabel = `Arriving in about ${DELIVERY_ETA_MINUTES.min} to ${DELIVERY_ETA_MINUTES.max} minutes`;
    } else if (order.status === "ready_for_pickup" && order.branch) {
      etaLabel = hoursLabel(order.branch, now);
    }

    const rider = order.delivery?.rider;
    const address = order.address;
    return {
      orderNumber: order.orderNumber,
      customerFirstName: order.user.fullName.trim().split(/\s+/)[0] ?? order.user.fullName,
      status: order.status,
      statusLabel: badge.label,
      statusTone: badge.tone,
      fulfillmentType: order.fulfillmentType,
      placedAt: order.createdAt.toISOString(),
      itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
      productCount: productIds.size,
      steps,
      etaLabel,
      rider:
        rider && (order.status === "dispatched" || order.status === "delivered")
          ? { name: rider.user.fullName.split(" ")[0] ?? rider.user.fullName, phone: rider.phone }
          : null,
      deliveringTo: address
        ? [address.label ?? address.name, address.line1, address.area].filter(Boolean).join(", ")
        : null,
      pickupBranch:
        !delivery && order.branch
          ? {
              label: [order.branch.name, order.branch.area, order.branch.city].filter(Boolean).join(", "),
              address: order.branch.address,
              hoursLabel: hoursLabel(order.branch, now),
            }
          : null,
      items: order.items.map((item) => ({
        name: item.productNameSnapshot,
        productSlug: item.variant.product.slug,
        variantId: item.variant.id,
        imageUrl: assetUrl(item.variant.product.imageUrl),
        quantity: item.quantity,
        quantityLabel:
          item.variant.product.soldByWeight && item.quantity === 1
            ? (packWeight(item.variant.variantName, true) ?? `Qty ${item.quantity}`)
            : `Qty ${item.quantity}`,
        soldByWeight: item.variant.product.soldByWeight,
        lineTotal: nairaToKobo(item.lineTotal),
      })),
      subtotal: nairaToKobo(order.subtotal),
      discount: nairaToKobo(order.discountAmount),
      couponCode: order.promotion?.code ?? null,
      deliveryFee: nairaToKobo(order.deliveryFee),
      distanceKm: order.deliveryDistanceKm ? Number(order.deliveryDistanceKm) : null,
      total: nairaToKobo(order.totalAmount),
      paymentLabel: paid
        ? paid.status === "refunded"
          ? "Refunded"
          : `Paid by ${paidWith}`
        : order.status === "cancelled"
          ? "Not paid"
          : "Awaiting payment",
      paidWith,
      paid: Boolean(paid && paid.status === "successful"),
      paymentReference: order.status === "pending_payment" ? (pending?.gatewayReference ?? null) : null,
      weightNote,
      canCancel: order.status === "pending_payment" || order.status === "paid",
      cancelNote: cancelNote(order.status),
    };
  }

  private toBanner(order: FullOrder, now: Date): ActiveOrderDto {
    const { steps, current } = this.steps(order, now);
    const n = order.orderNumber;
    const delivery = order.fulfillmentType === "delivery";
    let headline = `Order ${n} is ${statusBadge(order.status, order.fulfillmentType).label.toLowerCase()}`;
    let detail = steps[current]?.detail ?? "";
    if (order.status === "paid") {
      headline = `Order ${n} is being prepared`;
      detail = "Our team is picking your items.";
    } else if (order.status === "packed") {
      headline = `Order ${n} is packed`;
      detail = delivery ? "Waiting for a rider to collect it." : "Getting it ready at the counter.";
    } else if (order.status === "ready_for_pickup") {
      headline = `Order ${n} is ready for pickup`;
      detail = "Show your order number at the store.";
    } else if (order.status === "dispatched") {
      const pickedUp = order.delivery?.pickedUpAt ?? order.updatedAt;
      const minutes = minutesToArrival(
        order.deliveryDistanceKm ? Number(order.deliveryDistanceKm) : null,
        order.delivery?.pickedUpAt ?? null,
        now,
      );
      headline = `Order ${n} is on the way`;
      detail = `Handed to rider at ${formatClock(pickedUp)}. Arriving in about ${minutes} minutes.`;
    }
    return {
      orderNumber: n,
      fulfillmentType: order.fulfillmentType,
      status: order.status,
      headline,
      detail,
      currentStep: Math.min(current, steps.length - 1),
      totalSteps: steps.length,
    };
  }

  /** Loads a full order by id (payments page uses this for the confirmation). */
  async detailById(orderId: string): Promise<OrderDetailDto | null> {
    const order = await this.loadOrder(this.db, and(eq(orders.id, orderId)));
    return order ? this.toDetail(order, new Date()) : null;
  }

  /** The order behind a payment attempt: the reference is the payer's proof (it's random and only they see it). */
  async detailByReference(reference: string): Promise<OrderDetailDto> {
    const [payment] = await this.db
      .select({ orderId: payments.orderId })
      .from(payments)
      .where(eq(payments.gatewayReference, reference));
    const detail = payment ? await this.detailById(payment.orderId) : null;
    if (!detail) throw new NotFoundException("Order not found");
    return detail;
  }

  /** Products ever ordered, for checks in tests and reports. */
  async productIdsFor(orderId: string): Promise<string[]> {
    const rows = await this.db
      .select({ id: products.id })
      .from(orderItems)
      .innerJoin(productVariants, eq(productVariants.id, orderItems.productVariantId))
      .innerJoin(products, eq(products.id, productVariants.productId))
      .where(eq(orderItems.orderId, orderId));
    return rows.map((row) => row.id);
  }
}

export function cancelNote(status: OrderStatus): string | null {
  switch (status) {
    case "packed":
    case "ready_for_pickup":
      return "This order can no longer be cancelled because it's packed.";
    case "dispatched":
      return "This order can no longer be cancelled because the rider has it.";
    default:
      return null;
  }
}

/** "Approx. 1kg, priced by weight" → "1kg" (or "Approx. 1kg" for the item row). */
function packWeight(variantName: string, withApprox = false): string | null {
  const match = variantName.match(/(\d+(?:\.\d+)?\s?(?:kg|g))/i);
  if (!match) return null;
  return withApprox ? `Approx. ${match[1]}` : match[1]!;
}

function paymentMethodLabel(payment: typeof payments.$inferSelect): string {
  if (payment.cardBrand && payment.cardLast4) {
    const brand = payment.cardBrand.charAt(0).toUpperCase() + payment.cardBrand.slice(1);
    return `${brand} ending ${payment.cardLast4}`;
  }
  switch (payment.channel) {
    case "bank_transfer":
      return "bank transfer";
    case "ussd":
      return "USSD";
    case "bank":
      return "bank account";
    case "mobile_money":
      return "mobile money";
    case "card":
      return "card";
    default:
      return "Paystack";
  }
}
