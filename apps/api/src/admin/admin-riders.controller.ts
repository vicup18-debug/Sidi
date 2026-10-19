import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { and, asc, count, desc, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import {
  displayPhone,
  koboToNaira,
  nairaToKobo,
  normalisePhone,
  type AdminRiderRow,
  type AdminRidersDto,
} from "@sidi/shared";
import { InjectDb } from "../db/database.module";
import type { Database } from "../db/client";
import { auditLogs, cashHandIns, deliveries, orders, riders, users } from "../db/schema";
import { ZodPipe } from "../common/validation";
import { lagosStartOfDay } from "../common/time";
import { initials } from "./admin-auth.controller";
import { Staff, StaffGuard, branchScope, type StaffContext } from "./staff";

const riderBody = z.object({
  kind: z.enum(["in_house", "third_party"]),
  fullName: z.string().trim().min(2, "Enter the rider's full name.").max(150),
  phone: z.string().trim().min(7).max(20),
  feePerDelivery: z.number().int().positive().nullable().optional(),
  vehicle: z.enum(["motorbike", "bicycle", "car", "tricycle"]).default("motorbike"),
  branchId: z.string().uuid().nullable(),
  idNumber: z.string().trim().max(40).nullable().optional(),
  canBeOffered: z.boolean().default(true),
});
const patchBody = riderBody.partial().extend({ isActive: z.boolean().optional() });
const listQuery = z.object({ range: z.enum(["today", "7d", "30d"]).default("today"), branch: z.string().optional() });

/** Cash a rider holds: pay-on-delivery cash collected and not yet handed in. */
export async function cashHeld(db: Database, riderIds: string[]): Promise<Map<string, number>> {
  if (!riderIds.length) return new Map();
  const rows = await db
    .select({ riderId: deliveries.riderId, amount: sql<string>`coalesce(sum(${deliveries.collectedAmount}), 0)` })
    .from(deliveries)
    .where(
      and(
        inArray(deliveries.riderId, riderIds),
        eq(deliveries.collectedMethod, "cash"),
        isNull(deliveries.cashHandInId),
      ),
    )
    .groupBy(deliveries.riderId);
  return new Map(rows.map((row) => [row.riderId!, nairaToKobo(row.amount)]));
}

@Controller("admin/riders")
@UseGuards(StaffGuard)
export class AdminRidersController {
  constructor(@InjectDb() private readonly db: Database) {}

  @Get()
  async list(
    @Staff() staff: StaffContext,
    @Query(new ZodPipe(listQuery)) query: z.infer<typeof listQuery>,
  ): Promise<AdminRidersDto> {
    branchScope(staff, query.branch);
    const now = new Date();
    const from = lagosStartOfDay(now, query.range === "7d" ? -6 : query.range === "30d" ? -29 : 0);
    const all = await this.db.select().from(riders).where(eq(riders.isActive, true)).orderBy(asc(riders.fullName));
    const ids = all.map((r) => r.id);
    const done = ids.length
      ? await this.db
          .select({
            riderId: deliveries.riderId,
            n: count(),
            avg: sql<
              number | null
            >`avg(extract(epoch from (${deliveries.deliveredAt} - ${deliveries.pickedUpAt})) / 60)`,
          })
          .from(deliveries)
          .where(
            and(
              inArray(deliveries.riderId, ids),
              eq(deliveries.status, "delivered"),
              gte(deliveries.deliveredAt, from),
            ),
          )
          .groupBy(deliveries.riderId)
      : [];
    const active = ids.length
      ? await this.db
          .select({
            riderId: deliveries.riderId,
            number: orders.orderNumber,
            status: deliveries.status,
            km: orders.deliveryDistanceKm,
            branchId: orders.branchId,
          })
          .from(deliveries)
          .innerJoin(orders, eq(orders.id, deliveries.orderId))
          .where(
            and(
              inArray(deliveries.riderId, ids),
              inArray(orders.status, ["paid", "confirmed", "packed", "dispatched"]),
            ),
          )
      : [];
    const last = ids.length
      ? await this.db
          .selectDistinctOn([deliveries.riderId], {
            riderId: deliveries.riderId,
            number: orders.orderNumber,
            branchId: orders.branchId,
          })
          .from(deliveries)
          .innerJoin(orders, eq(orders.id, deliveries.orderId))
          .where(and(inArray(deliveries.riderId, ids), eq(deliveries.status, "delivered")))
          .orderBy(deliveries.riderId, desc(deliveries.deliveredAt))
      : [];
    const branchNames = new Map(
      (await this.db.query.branches.findMany({ columns: { id: true, name: true } })).map((b) => [b.id, b.name]),
    );
    const cash = await cashHeld(this.db, ids);
    const stats = new Map(done.map((row) => [row.riderId, row]));
    const rows: AdminRiderRow[] = all.map((r) => {
      const current =
        active.find((row) => row.riderId === r.id && row.status !== "assigned") ??
        active.find((row) => row.riderId === r.id);
      const out = current && (current.status === "picked_up" || current.status === "en_route");
      const status: AdminRiderRow["status"] =
        r.kind === "third_party"
          ? out
            ? "on_delivery"
            : "available"
          : !r.onDuty || !r.isAvailable
            ? "off_duty"
            : out
              ? "on_delivery"
              : "available";
      const prior = last.find((row) => row.riderId === r.id);
      const stat = stats.get(r.id);
      return {
        id: r.id,
        name: r.fullName,
        initials: initials(r.fullName),
        phone: displayPhone(r.phone),
        kind: r.kind,
        status,
        statusLabel: status === "available" ? "Available" : status === "on_delivery" ? "On a delivery" : "Off duty",
        currentOrder: current
          ? {
              title: `${current.number} · ${current.status === "en_route" ? "On the way" : current.status === "picked_up" ? "Picked up" : current.status === "at_branch" ? "At the branch" : "Assigned"}`,
              detail: `From ${branchNames.get(current.branchId) ?? ""}${current.km ? `, ${Number(current.km)}km` : ""}`,
            }
          : prior
            ? {
                title: `Last: ${prior.number}`,
                detail: `Back at ${branchNames.get(r.branchId ?? prior.branchId) ?? ""}`,
              }
            : null,
        today: stat?.n ?? 0,
        avgMinutes: stat?.avg === null || stat?.avg === undefined ? null : Math.round(Number(stat.avg)),
        cashHeld: cash.get(r.id) ?? 0,
        feePerDelivery: r.feePerDelivery ? nairaToKobo(r.feePerDelivery) : null,
        vehicle: r.vehicle,
        branchId: r.branchId,
        canBeOffered: r.isAvailable,
      };
    });
    const inHouse = rows.filter((r) => r.kind === "in_house");
    const thirdParty = rows.filter((r) => r.kind === "third_party");
    const [thirdToday] = await this.db
      .select({ n: count() })
      .from(deliveries)
      .innerJoin(riders, eq(riders.id, deliveries.riderId))
      .where(and(eq(riders.kind, "third_party"), gte(deliveries.assignedAt, lagosStartOfDay(now))));
    const assignedToday = await this.db
      .select({ riderId: deliveries.riderId, n: count() })
      .from(deliveries)
      .where(and(isNotNull(deliveries.riderId), gte(deliveries.assignedAt, lagosStartOfDay(now))))
      .groupBy(deliveries.riderId);
    return {
      stats: {
        onDuty: inHouse.filter((r) => r.status !== "off_duty").length,
        available: inHouse.filter((r) => r.status === "available").length,
        onDelivery: inHouse.filter((r) => r.status === "on_delivery").length,
        thirdPartyToday: thirdToday?.n ?? 0,
      },
      inHouse,
      thirdParty,
      thirdPartySummary: thirdParty.map((r) => {
        const n = assignedToday.find((row) => row.riderId === r.id)?.n ?? 0;
        return {
          id: r.id,
          name: r.name,
          phone: r.phone,
          detail: `${r.phone} · ${n} today${r.feePerDelivery ? ` · ₦${(r.feePerDelivery / 100).toLocaleString("en-NG")} a delivery` : ""}`,
        };
      }),
    };
  }

  /** "Add rider". In-house riders sign in to the rider app with this number. */
  @Post()
  async add(@Staff() staff: StaffContext, @Body(new ZodPipe(riderBody)) body: z.infer<typeof riderBody>) {
    const phone = normalisePhone(body.phone);
    if (!phone) throw new BadRequestException("Enter a valid Nigerian phone number.");
    if (body.kind === "third_party" && !body.feePerDelivery)
      throw new BadRequestException("Enter the usual fee per delivery.");
    if (body.branchId && staff.branchIds && !staff.branchIds.includes(body.branchId)) {
      throw new BadRequestException("Choose your own branch.");
    }
    const [taken] = await this.db
      .select({ id: riders.id })
      .from(riders)
      .where(and(eq(riders.phone, phone), eq(riders.isActive, true)));
    if (taken) throw new ConflictException("A rider with that number already exists.");
    const created = await this.db.transaction(async (tx) => {
      let userId: string | null = null;
      if (body.kind === "in_house") {
        // The rider app signs in by SMS code to this number.
        const [existing] = await tx.select().from(users).where(eq(users.phone, phone));
        if (existing && existing.role !== "customer" && existing.role !== "rider") {
          throw new ConflictException("That number belongs to a staff account.");
        }
        if (existing) {
          await tx.update(users).set({ role: "rider" }).where(eq(users.id, existing.id));
          userId = existing.id;
        } else {
          const [user] = await tx.insert(users).values({ fullName: body.fullName, phone, role: "rider" }).returning();
          userId = user!.id;
        }
      }
      const [rider] = await tx
        .insert(riders)
        .values({
          userId,
          kind: body.kind,
          fullName: body.fullName,
          phone,
          vehicle: body.vehicle,
          branchId: body.branchId,
          areaBranchIds: body.branchId ? [body.branchId] : null,
          feePerDelivery: body.feePerDelivery ? koboToNaira(body.feePerDelivery).toFixed(2) : null,
          idNumber: body.idNumber || null,
          isAvailable: body.canBeOffered,
        })
        .onConflictDoUpdate({
          target: riders.userId,
          set: {
            isActive: true,
            fullName: body.fullName,
            kind: body.kind,
            branchId: body.branchId,
            isAvailable: body.canBeOffered,
          },
        })
        .returning();
      await tx
        .insert(auditLogs)
        .values({
          actorUserId: staff.user.id,
          action: "rider_added",
          entityType: "rider",
          entityId: rider!.id,
          details: { name: body.fullName },
        });
      return rider!;
    });
    return { id: created.id };
  }

  @Patch(":id")
  async update(
    @Staff() staff: StaffContext,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodPipe(patchBody)) body: z.infer<typeof patchBody>,
  ) {
    const [rider] = await this.db.select().from(riders).where(eq(riders.id, id));
    if (!rider) throw new NotFoundException("Rider not found");
    const phone = body.phone ? normalisePhone(body.phone) : undefined;
    if (body.phone && !phone) throw new BadRequestException("Enter a valid Nigerian phone number.");
    await this.db
      .update(riders)
      .set({
        ...(body.fullName ? { fullName: body.fullName } : {}),
        ...(phone ? { phone } : {}),
        ...(body.vehicle ? { vehicle: body.vehicle } : {}),
        ...(body.branchId !== undefined ? { branchId: body.branchId } : {}),
        ...(body.idNumber !== undefined ? { idNumber: body.idNumber } : {}),
        ...(body.canBeOffered !== undefined ? { isAvailable: body.canBeOffered } : {}),
        ...(body.isActive !== undefined
          ? { isActive: body.isActive, ...(body.isActive ? {} : { onDuty: false }) }
          : {}),
        ...(body.feePerDelivery !== undefined
          ? { feePerDelivery: body.feePerDelivery ? koboToNaira(body.feePerDelivery).toFixed(2) : null }
          : {}),
      })
      .where(eq(riders.id, id));
    if (phone && rider.userId) await this.db.update(users).set({ phone }).where(eq(users.id, rider.userId));
    await this.db
      .insert(auditLogs)
      .values({
        actorUserId: staff.user.id,
        action: "rider_updated",
        entityType: "rider",
        entityId: id,
        details: body,
      });
    return { ok: true };
  }

  /** The manager confirms the rider's end-of-shift cash ("Hand in ₦12,300 cash"). */
  @Post(":id/cash-hand-in")
  @HttpCode(200)
  async handIn(@Staff() staff: StaffContext, @Param("id", ParseUUIDPipe) id: string) {
    return this.db.transaction(async (tx) => {
      const held = await tx
        .select({ id: deliveries.id, amount: deliveries.collectedAmount })
        .from(deliveries)
        .where(and(eq(deliveries.riderId, id), eq(deliveries.collectedMethod, "cash"), isNull(deliveries.cashHandInId)))
        .for("update");
      const total = held.reduce((sum, row) => sum + nairaToKobo(row.amount ?? "0"), 0);
      if (total <= 0) throw new ConflictException("This rider has no cash to hand in.");
      const [handIn] = await tx
        .insert(cashHandIns)
        .values({ riderId: id, amount: koboToNaira(total).toFixed(2), confirmedBy: staff.user.id })
        .returning();
      await tx
        .update(deliveries)
        .set({ cashHandInId: handIn!.id })
        .where(
          inArray(
            deliveries.id,
            held.map((row) => row.id),
          ),
        );
      return { amount: total };
    });
  }
}
