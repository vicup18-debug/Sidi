import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { koboToNaira, nairaToKobo } from "@sidi/shared";
import { InjectDb } from "../db/database.module";
import type { Database } from "../db/client";
import { promotions } from "../db/schema";
import { ZodPipe } from "../common/validation";
import { AdminGuard } from "./admin.guard";

const createBody = z.object({
  code: z.string().min(1).max(50).toUpperCase(),
  description: z.string().max(255).optional(),
  discountType: z.enum(["percentage", "fixed_amount"]),
  /** Percent (e.g. 10) for percentage; integer kobo for fixed_amount. */
  discountValue: z.number().positive(),
  /** Integer kobo. */
  minOrderValue: z.number().int().min(0).default(0),
  maxUses: z.number().int().positive().optional().nullable(),
  firstOrderOnly: z.boolean().default(false),
  startsAt: z.string().datetime().optional().nullable(),
  expiresAt: z.string().datetime().optional().nullable(),
});

const patchBody = z.object({
  isActive: z.boolean().optional(),
  expiresAt: z.string().datetime().optional().nullable(),
  maxUses: z.number().int().positive().optional().nullable(),
});

@UseGuards(AdminGuard)
@Controller("admin/promotions")
export class AdminPromotionsController {
  constructor(@InjectDb() private readonly db: Database) {}

  @Get()
  async list() {
    const rows = await this.db.select().from(promotions).orderBy(desc(promotions.isActive), asc(promotions.code));
    return rows.map((p) => ({
      ...p,
      discountValue: p.discountType === "percentage" ? Number(p.discountValue) : nairaToKobo(p.discountValue),
      minOrderValue: nairaToKobo(p.minOrderValue),
      startsAt: p.startsAt?.toISOString() ?? null,
      expiresAt: p.expiresAt?.toISOString() ?? null,
    }));
  }

  @Post()
  async create(@Body(new ZodPipe(createBody)) body: z.infer<typeof createBody>) {
    const [created] = await this.db
      .insert(promotions)
      .values({
        code: body.code.toUpperCase(),
        description: body.description,
        discountType: body.discountType,
        discountValue: (body.discountType === "percentage"
          ? body.discountValue
          : koboToNaira(body.discountValue)
        ).toFixed(2),
        minOrderValue: koboToNaira(body.minOrderValue).toFixed(2),
        maxUses: body.maxUses ?? null,
        firstOrderOnly: body.firstOrderOnly,
        startsAt: body.startsAt ? new Date(body.startsAt) : null,
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      })
      .returning();
    return created;
  }

  @Patch(":id")
  async patch(@Param("id", ParseUUIDPipe) id: string, @Body(new ZodPipe(patchBody)) body: z.infer<typeof patchBody>) {
    const update: Record<string, unknown> = {};
    if (body.isActive !== undefined) update.isActive = body.isActive;
    if ("expiresAt" in body) update.expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
    if ("maxUses" in body) update.maxUses = body.maxUses;
    if (Object.keys(update).length > 0) {
      await this.db
        .update(promotions)
        .set(update as any)
        .where(eq(promotions.id, id));
    }
    return { success: true };
  }
}
