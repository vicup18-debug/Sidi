import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from "@nestjs/common";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { nairaToKobo } from "@sidi/shared";
import { InjectDb } from "../db/database.module";
import type { Database } from "../db/client";
import { orders } from "../db/schema";
import { ZodPipe } from "../common/validation";
import { OrdersService } from "../orders/orders.service";
import { AdminGuard } from "./admin.guard";

const orderStatusValues = [
  "pending_payment",
  "paid",
  "packed",
  "ready_for_pickup",
  "dispatched",
  "delivered",
  "cancelled",
  "failed",
] as const;

const listQuery = z.object({
  status: z.enum(orderStatusValues).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

/** Staff move orders along; only Paystack (via PaymentsService) can mark one paid. */
const patchBody = z.object({
  status: z.enum(["packed", "ready_for_pickup", "dispatched", "delivered", "cancelled"]),
  riderId: z.string().uuid().optional(),
});

@UseGuards(AdminGuard)
@Controller("admin/orders")
export class AdminOrdersController {
  constructor(
    @InjectDb() private readonly db: Database,
    private readonly orderRules: OrdersService,
  ) {}

  @Get()
  async list(@Query(new ZodPipe(listQuery)) query: z.infer<typeof listQuery>) {
    const where = query.status ? eq(orders.status, query.status) : undefined;
    const rows = await this.db.query.orders.findMany({
      where,
      orderBy: desc(orders.createdAt),
      limit: query.limit,
      offset: query.offset,
      with: {
        user: { columns: { fullName: true, phone: true } },
        branch: { columns: { name: true } },
        items: { columns: { productNameSnapshot: true, quantity: true, lineTotal: true } },
      },
    });
    return rows.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      fulfillmentType: o.fulfillmentType,
      paymentMethod: o.paymentMethod,
      total: nairaToKobo(o.totalAmount),
      itemCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
      customer: o.user ? { name: o.user.fullName, phone: o.user.phone } : null,
      branch: o.branch?.name ?? null,
      createdAt: o.createdAt.toISOString(),
    }));
  }

  @Get(":id")
  async get(@Param("id", ParseUUIDPipe) id: string) {
    const order = await this.db.query.orders.findFirst({
      where: eq(orders.id, id),
      with: {
        user: { columns: { fullName: true, phone: true, email: true } },
        branch: { columns: { name: true, address: true } },
        address: true,
        items: true,
      },
    });
    if (!order) throw new NotFoundException("Order not found");
    return {
      ...order,
      total: nairaToKobo(order.totalAmount),
      subtotal: nairaToKobo(order.subtotal),
      deliveryFee: nairaToKobo(order.deliveryFee),
      discountAmount: nairaToKobo(order.discountAmount),
      items: order.items.map((i) => ({
        ...i,
        unitPrice: nairaToKobo(i.unitPrice),
        lineTotal: nairaToKobo(i.lineTotal),
      })),
    };
  }

  @Patch(":id/status")
  async updateStatus(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodPipe(patchBody)) body: z.infer<typeof patchBody>,
  ) {
    const [order] = await this.db.select({ orderNumber: orders.orderNumber }).from(orders).where(eq(orders.id, id));
    if (!order) throw new NotFoundException("Order not found");
    // Same rules as staff: history for the tracker, rider, refund + restock on cancel, shopper messages.
    await this.orderRules.applyStatus(null, order.orderNumber, body);
    return { success: true, status: body.status };
  }
}
