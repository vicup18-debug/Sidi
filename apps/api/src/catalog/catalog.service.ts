import { Injectable, NotFoundException } from "@nestjs/common";
import { and, asc, desc, eq, ilike, inArray, isNull, type SQL } from "drizzle-orm";
import {
  discountPercent,
  nairaToKobo,
  type BranchDto,
  type CategoryDto,
  type HomeFeedDto,
  type HomeSectionDto,
  type ProductDetailDto,
  type ProductDto,
  type ProductPage,
  type ProductSort,
  type ProductVariantDetailDto,
} from "@sidi/shared";
import { InjectDb } from "../db/database.module";
import type { Database, DbOrTx } from "../db/client";
import { branches, categories, inventory, orderItems, orders, products, productVariants } from "../db/schema";
import { assetUrl } from "../common/assets";

export interface ProductQuery {
  branchId?: string;
  category?: string;
  deals?: boolean;
  inStock?: boolean;
  q?: string;
  sort?: ProductSort;
  limit?: number;
  cursor?: string;
  minPrice?: number;
  maxPrice?: number;
  ids?: string[];
}

/** Loads products with their category slug, active variants and stock at one branch. */
function loadProducts(db: DbOrTx, branchId: string, where?: SQL) {
  return db.query.products.findMany({
    where: and(eq(products.isActive, true), where),
    orderBy: [desc(products.popularity), asc(products.name)],
    with: {
      category: { columns: { slug: true } },
      variants: {
        where: eq(productVariants.isActive, true),
        orderBy: [desc(productVariants.isDefault), asc(productVariants.price)],
        with: {
          inventory: { where: eq(inventory.branchId, branchId), columns: { quantityAvailable: true } },
        },
      },
    },
  });
}

type ProductRow = Awaited<ReturnType<typeof loadProducts>>[number];

@Injectable()
export class CatalogService {
  constructor(@InjectDb() private readonly db: Database) {}

  async listBranches(): Promise<BranchDto[]> {
    const rows = await this.db
      .select()
      .from(branches)
      .where(eq(branches.isActive, true))
      .orderBy(asc(branches.createdAt));
    return rows.map((branch) => ({
      id: branch.id,
      name: branch.name,
      city: branch.city,
      latitude: branch.latitude ? Number(branch.latitude) : null,
      longitude: branch.longitude ? Number(branch.longitude) : null,
    }));
  }

  /** Until shoppers pick a store, everything is priced and stocked from the first active branch. */
  async resolveBranch(branchId?: string, db: DbOrTx = this.db) {
    const [branch] = await db
      .select()
      .from(branches)
      .where(branchId ? and(eq(branches.id, branchId), eq(branches.isActive, true)) : eq(branches.isActive, true))
      .orderBy(asc(branches.createdAt))
      .limit(1);
    if (!branch) {
      throw new NotFoundException(
        branchId ? "Branch not found" : "No active branch. Run `pnpm db:seed` or create one.",
      );
    }
    return branch;
  }

  async listCategories(): Promise<CategoryDto[]> {
    const rows = await this.db
      .select()
      .from(categories)
      .where(and(eq(categories.isActive, true), isNull(categories.parentId)))
      .orderBy(asc(categories.sortOrder), asc(categories.name));
    return rows.map(toCategoryDto);
  }

  async getCategory(slug: string): Promise<CategoryDto> {
    const [category] = await this.db
      .select()
      .from(categories)
      .where(and(eq(categories.slug, slug), eq(categories.isActive, true)))
      .limit(1);
    if (!category) throw new NotFoundException("Category not found");
    return toCategoryDto(category);
  }

  async listProducts(query: ProductQuery): Promise<ProductPage> {
    const branch = await this.resolveBranch(query.branchId);
    const filters: SQL[] = [];
    if (query.category) {
      filters.push(
        inArray(
          products.categoryId,
          this.db.select({ id: categories.id }).from(categories).where(eq(categories.slug, query.category)),
        ),
      );
    }
    if (query.ids) filters.push(inArray(products.id, query.ids));
    if (query.q) filters.push(ilike(products.name, `%${query.q.replace(/[%_\\]/g, "\\$&")}%`));

    // A branch carries a few thousand items at most, so stock and discount filtering
    // and the discount sort run in memory. Move to SQL or Meilisearch if that changes.
    const rows = await loadProducts(this.db, branch.id, filters.length ? and(...filters) : undefined);
    let items = rows.map(toProductDto).filter((p): p is ProductDto => p !== null);
    if (query.inStock) items = items.filter((p) => p.inStock);
    if (query.deals) items = items.filter((p) => discountPercent(p.price, p.compareAtPrice) !== null);
    if (query.minPrice !== undefined) items = items.filter((p) => p.price >= query.minPrice!);
    if (query.maxPrice !== undefined) items = items.filter((p) => p.price <= query.maxPrice!);
    items = sortProducts(items, query.sort ?? (query.deals ? "biggest_discount" : "featured"));

    const limit = Math.min(Math.max(query.limit ?? 20, 1), 60);
    const offset = query.cursor ? Number(query.cursor) || 0 : 0;
    const page = items.slice(offset, offset + limit);
    const nextOffset = offset + page.length;
    return { items: page, total: items.length, nextCursor: nextOffset < items.length ? String(nextOffset) : null };
  }

  async productsByIds(productIds: string[], branchId: string): Promise<ProductDto[]> {
    if (productIds.length === 0) return [];
    const rows = await loadProducts(this.db, branchId, inArray(products.id, productIds));
    const byId = new Map(rows.map((row) => [row.id, toProductDto(row)]));
    return productIds.map((id) => byId.get(id)).filter((p): p is ProductDto => Boolean(p));
  }

  async homeFeed(options: { branchId?: string; shopperId?: string | null }): Promise<HomeFeedDto> {
    const branch = await this.resolveBranch(options.branchId);
    const sections: HomeSectionDto[] = [];

    if (options.shopperId) {
      const recent = await this.db
        .select({ productId: productVariants.productId })
        .from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .innerJoin(productVariants, eq(productVariants.id, orderItems.productVariantId))
        .where(and(eq(orders.userId, options.shopperId), eq(orders.status, "delivered")))
        .orderBy(desc(orders.createdAt))
        .limit(40);
      const productIds = [...new Set(recent.map((row) => row.productId))].slice(0, 5);
      const items = await this.productsByIds(productIds, branch.id);
      if (items.length > 0) {
        sections.push({
          key: "buy_again",
          title: "Buy again",
          linkLabel: "Reorder your last order",
          linkHref: "/orders",
          products: items,
        });
      }
    }

    const deals = await this.listProducts({ branchId: branch.id, deals: true, inStock: true, limit: 5 });
    sections.push({
      key: "deals",
      title: "Deals this week",
      linkLabel: "See all deals",
      linkHref: "/deals",
      products: deals.items,
    });

    const popular = await this.listProducts({ branchId: branch.id, sort: "featured", limit: 5 });
    sections.push({
      key: "popular",
      title: "Popular this week",
      linkLabel: "View all",
      linkHref: "/popular",
      products: popular.items,
    });

    return { sections };
  }

  async getProductDetail(slug: string, branchId?: string): Promise<ProductDetailDto> {
    const branch = await this.resolveBranch(branchId);
    const product = await this.db.query.products.findFirst({
      where: and(eq(products.slug, slug), eq(products.isActive, true)),
      with: {
        category: { columns: { slug: true, name: true } },
        variants: {
          where: eq(productVariants.isActive, true),
          orderBy: [desc(productVariants.isDefault), asc(productVariants.price)],
          with: {
            inventory: { where: eq(inventory.branchId, branch.id), columns: { quantityAvailable: true } },
          },
        },
      },
    });
    if (!product) throw new NotFoundException("Product not found");

    const mappedVariants: ProductVariantDetailDto[] = product.variants.map((v) => ({
      id: v.id,
      variantName: v.variantName,
      price: nairaToKobo(v.price),
      compareAtPrice: v.compareAtPrice ? nairaToKobo(v.compareAtPrice) : null,
      isDefault: v.isDefault,
      inStock: (v.inventory[0]?.quantityAvailable ?? 0) > 0,
    }));
    const defaultVariant = mappedVariants.find((v) => v.isDefault) ?? mappedVariants[0];
    if (!defaultVariant) throw new NotFoundException("Product has no active variants");

    // Related: up to 4 in-stock products from the same category, excluding this one
    const relatedPage = await this.listProducts({
      branchId: branch.id,
      category: product.category.slug,
      inStock: true,
      limit: 5,
    });
    const related = relatedPage.items.filter((p) => p.id !== product.id).slice(0, 4);

    return {
      id: product.id,
      slug: product.slug,
      name: product.name,
      description: product.description,
      brand: product.brand,
      imageUrl: assetUrl(product.imageUrl),
      categorySlug: product.category.slug,
      categoryName: product.category.name,
      soldByWeight: product.soldByWeight,
      variants: mappedVariants,
      defaultVariant,
      related,
    };
  }
}

function toCategoryDto(category: typeof categories.$inferSelect): CategoryDto {
  return { id: category.id, slug: category.slug, name: category.name, imageUrl: assetUrl(category.imageUrl) };
}

export function toProductDto(product: ProductRow): ProductDto | null {
  const variant = product.variants[0];
  if (!variant) return null;
  const stock = variant.inventory[0]?.quantityAvailable ?? 0;
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    unitLabel: variant.variantName,
    imageUrl: assetUrl(product.imageUrl),
    categorySlug: product.category.slug,
    variantId: variant.id,
    price: nairaToKobo(variant.price),
    compareAtPrice: variant.compareAtPrice ? nairaToKobo(variant.compareAtPrice) : null,
    soldByWeight: product.soldByWeight,
    inStock: stock > 0,
  };
}

export function sortProducts(items: ProductDto[], sort: ProductSort): ProductDto[] {
  const copy = [...items];
  switch (sort) {
    case "biggest_discount":
      return copy.sort(
        (a, b) => (discountPercent(b.price, b.compareAtPrice) ?? 0) - (discountPercent(a.price, a.compareAtPrice) ?? 0),
      );
    case "price_asc":
      return copy.sort((a, b) => a.price - b.price);
    case "price_desc":
      return copy.sort((a, b) => b.price - a.price);
    default:
      // Featured keeps the popularity order, but out-of-stock items sink to the end.
      return copy.sort((a, b) => Number(b.inStock) - Number(a.inStock));
  }
}
