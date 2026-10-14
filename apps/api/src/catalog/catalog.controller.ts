import { Controller, Get, Param, Query } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { ZodPipe } from "../common/validation";
import { ShopperPhone } from "../common/shopper";
import { InjectDb } from "../db/database.module";
import type { Database } from "../db/client";
import { users } from "../db/schema";
import { CatalogService } from "./catalog.service";

const booleanFlag = z
  .enum(["true", "false", "1", "0"])
  .optional()
  .transform((value) => value === "true" || value === "1");

const productQuery = z.object({
  branchId: z.string().uuid().optional(),
  category: z.string().max(120).optional(),
  deals: booleanFlag,
  inStock: booleanFlag,
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["featured", "biggest_discount", "price_asc", "price_desc"]).optional(),
  limit: z.coerce.number().int().min(1).max(60).optional(),
  cursor: z.string().regex(/^\d+$/).optional(),
  /** Price range in kobo, for the Price filter chip. */
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  /** Comma-separated product ids, e.g. for Saved items. */
  ids: z
    .string()
    .optional()
    .transform((value) => (value ? value.split(",").filter(Boolean).slice(0, 100) : undefined))
    .pipe(z.array(z.string().uuid()).optional()),
});

const branchQuery = z.object({ branchId: z.string().uuid().optional() });

@Controller()
export class CatalogController {
  constructor(
    private readonly catalog: CatalogService,
    @InjectDb() private readonly db: Database,
  ) {}

  @Get("branches")
  branches() {
    return this.catalog.listBranches();
  }

  @Get("categories")
  categories() {
    return this.catalog.listCategories();
  }

  @Get("categories/:slug")
  category(@Param("slug") slug: string) {
    return this.catalog.getCategory(slug);
  }

  @Get("products")
  products(@Query(new ZodPipe(productQuery)) query: z.infer<typeof productQuery>) {
    return this.catalog.listProducts(query);
  }

  @Get("products/:slug")
  productDetail(
    @Param("slug") slug: string,
    @Query(new ZodPipe(branchQuery)) query: z.infer<typeof branchQuery>,
  ) {
    return this.catalog.getProductDetail(slug, query.branchId);
  }

  @Get("home")
  async home(
    @Query(new ZodPipe(branchQuery)) query: z.infer<typeof branchQuery>,
    @ShopperPhone() phone: string | null,
  ) {
    const [shopper] = phone ? await this.db.select({ id: users.id }).from(users).where(eq(users.phone, phone)) : [];
    return this.catalog.homeFeed({ branchId: query.branchId, shopperId: shopper?.id ?? null });
  }
}
