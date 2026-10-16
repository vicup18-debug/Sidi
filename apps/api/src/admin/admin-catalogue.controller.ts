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
import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { koboToNaira, nairaToKobo } from "@sidi/shared";
import { InjectDb } from "../db/database.module";
import type { Database } from "../db/client";
import { categories, products, productVariants } from "../db/schema";
import { ZodPipe } from "../common/validation";
import { AdminGuard } from "./admin.guard";
import { assetUrl } from "../common/assets";

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

const patchProduct = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional().nullable(),
  brand: z.string().max(100).optional().nullable(),
  isActive: z.boolean().optional(),
});

/** Prices in integer kobo, like every other API amount. */
const patchVariant = z.object({
  price: z.number().int().positive().optional(),
  compareAtPrice: z.number().int().positive().optional().nullable(),
  isActive: z.boolean().optional(),
});

@UseGuards(AdminGuard)
@Controller("admin")
export class AdminCatalogueController {
  constructor(@InjectDb() private readonly db: Database) {}

  @Get("categories")
  async listCategories() {
    const rows = await this.db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name));
    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      isActive: c.isActive,
      imageUrl: assetUrl(c.imageUrl),
    }));
  }

  @Get("products")
  async listProducts(@Query(new ZodPipe(listQuery)) query: z.infer<typeof listQuery>) {
    const rows = await this.db.query.products.findMany({
      limit: query.limit,
      offset: query.offset,
      orderBy: [desc(products.updatedAt)],
      with: {
        category: { columns: { name: true, slug: true } },
        variants: {
          orderBy: [desc(productVariants.isDefault), asc(productVariants.price)],
          columns: {
            id: true,
            variantName: true,
            price: true,
            compareAtPrice: true,
            isDefault: true,
            isActive: true,
            sku: true,
          },
        },
      },
    });
    return rows.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      brand: p.brand,
      isActive: p.isActive,
      imageUrl: assetUrl(p.imageUrl),
      category: p.category,
      variants: p.variants.map((v) => ({
        ...v,
        price: nairaToKobo(v.price),
        compareAtPrice: v.compareAtPrice ? nairaToKobo(v.compareAtPrice) : null,
      })),
    }));
  }

  @Patch("products/:id")
  async patchProduct(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodPipe(patchProduct)) body: z.infer<typeof patchProduct>,
  ) {
    const [product] = await this.db.select({ id: products.id }).from(products).where(eq(products.id, id));
    if (!product) throw new NotFoundException("Product not found");
    if (Object.keys(body).length > 0) {
      await this.db.update(products).set(body).where(eq(products.id, id));
    }
    return { success: true };
  }

  @Patch("products/:productId/variants/:variantId")
  async patchVariant(
    @Param("productId", ParseUUIDPipe) productId: string,
    @Param("variantId", ParseUUIDPipe) variantId: string,
    @Body(new ZodPipe(patchVariant)) body: z.infer<typeof patchVariant>,
  ) {
    const [variant] = await this.db
      .select({ id: productVariants.id })
      .from(productVariants)
      .where(and(eq(productVariants.id, variantId), eq(productVariants.productId, productId)));
    if (!variant) throw new NotFoundException("Variant not found");
    const update: Record<string, unknown> = {};
    if (body.isActive !== undefined) update.isActive = body.isActive;
    if (body.price !== undefined) update.price = koboToNaira(body.price).toFixed(2);
    if ("compareAtPrice" in body)
      update.compareAtPrice = body.compareAtPrice != null ? koboToNaira(body.compareAtPrice).toFixed(2) : null;
    if (Object.keys(update).length > 0) {
      await this.db
        .update(productVariants)
        .set(update as any)
        .where(eq(productVariants.id, variantId));
    }
    return { success: true };
  }
}
