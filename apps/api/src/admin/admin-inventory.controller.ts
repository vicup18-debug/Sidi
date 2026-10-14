import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { InjectDb } from '../db/database.module';
import type { Database } from '../db/client';
import { inventory } from '../db/schema';
import { ZodPipe } from '../common/validation';
import { AdminGuard } from './admin.guard';

const listQuery = z.object({
  branchId: z.string().uuid().optional(),
  low: z
    .enum(['true', '1'])
    .optional()
    .transform((v) => v === 'true' || v === '1'),
});
const patchBody = z.object({
  quantityAvailable: z.number().int().min(0),
});

@UseGuards(AdminGuard)
@Controller('admin/inventory')
export class AdminInventoryController {
  constructor(@InjectDb() private readonly db: Database) {}

  @Get()
  async list(@Query(new ZodPipe(listQuery)) query: z.infer<typeof listQuery>) {
    const rows = await this.db.query.inventory.findMany({
      where: query.branchId ? eq(inventory.branchId, query.branchId) : undefined,
      with: {
        productVariant: {
          columns: { variantName: true, sku: true },
          with: { product: { columns: { name: true, id: true, slug: true } } },
        },
        branch: { columns: { name: true } },
      },
      orderBy: [asc(inventory.quantityAvailable)],
    });
    const result = rows.map((inv) => ({
      id: inv.id,
      branchId: inv.branchId,
      branchName: inv.branch?.name ?? null,
      productId: inv.productVariant?.product?.id,
      productName: inv.productVariant?.product?.name,
      productSlug: inv.productVariant?.product?.slug,
      variantName: inv.productVariant?.variantName,
      sku: inv.productVariant?.sku,
      productVariantId: inv.productVariantId,
      quantityAvailable: inv.quantityAvailable,
      lowStockThreshold: inv.lowStockThreshold,
      isLow: inv.quantityAvailable <= inv.lowStockThreshold,
    }));
    return query.low ? result.filter((r) => r.isLow) : result;
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body(new ZodPipe(patchBody)) body: z.infer<typeof patchBody>,
  ) {
    await this.db.update(inventory).set({ quantityAvailable: body.quantityAvailable }).where(eq(inventory.id, id));
    return { success: true };
  }
}
