"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SearchX } from "lucide-react";
import type { CategoryDto, ProductPage, ProductSort } from "@sidi/shared";
import { Button, Chip } from "@sidi/ui";
import { storeApi } from "@/lib/api";
import { aisleFilters, PAGE_SIZE, PRICE_BANDS, SORTS, type AisleBase, type PriceBand } from "@/lib/aisle";
import { ProductGrid } from "../product/ProductGrid";
import { EmptyState } from "../StoreUnavailable";
import { DropdownChip } from "./DropdownChip";
import styles from "./Aisle.module.css";

/**
 * The "Aisle page" from the design: breadcrumb, title with count, sort, category chips,
 * filters and an infinite-scrolling grid. Filter state lives in the URL so it can be shared.
 */
export function AisleView({
  title,
  base,
  categories,
  initialPage,
  categoryChipsNavigate = false,
}: {
  title: string;
  base: AisleBase;
  categories: CategoryDto[];
  initialPage: ProductPage | null;
  /** On a category page, chips switch category (navigate); elsewhere they filter. */
  categoryChipsNavigate?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const sort = (searchParams.get("sort") as ProductSort | null) ?? base.defaultSort;
  const inStock = searchParams.get("inStock") === "1";
  const price = (searchParams.get("price") as PriceBand | null) ?? "any";
  const chipCategory = categoryChipsNavigate ? base.category : (searchParams.get("category") ?? undefined);
  const filters = useMemo(
    () => aisleFilters(base, searchParams, categoryChipsNavigate),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- base is a fresh object each render; compare its fields
    [base.deals, base.q, base.category, base.defaultSort, searchParams, categoryChipsNavigate],
  );
  const filtersKey = JSON.stringify(filters);

  const [items, setItems] = useState(initialPage?.items ?? []);
  const [total, setTotal] = useState(initialPage?.total ?? 0);
  const [cursor, setCursor] = useState<string | null>(initialPage?.nextCursor ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialPage ? null : "We couldn't load these products.");
  const firstKey = useRef(filtersKey);
  const requestId = useRef(0);

  const load = useCallback(
    async (nextCursor: string | null, replace: boolean) => {
      const id = ++requestId.current;
      setLoading(true);
      setError(null);
      try {
        const page = await storeApi.products({ ...filters, cursor: nextCursor });
        if (id !== requestId.current) return;
        setItems((current) => (replace ? page.items : [...current, ...page.items]));
        setTotal(page.total);
        setCursor(page.nextCursor);
      } catch (caught) {
        if (id === requestId.current) setError(caught instanceof Error ? caught.message : "Something went wrong.");
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- filtersKey captures every filter
    [filtersKey],
  );

  // Refetch from the top when filters change (the server already rendered the first set).
  useEffect(() => {
    if (filtersKey === firstKey.current) return;
    firstKey.current = filtersKey;
    void load(null, true);
  }, [filtersKey, load]);

  // Infinite scroll: load the next page as the sentinel nears the viewport.
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !cursor || loading || error) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void load(cursor, false);
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [cursor, loading, error, load]);

  const setParam = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === null) params.delete(key);
    else params.set(key, value);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const hasFilters = inStock || price !== "any";
  const sortLabel = SORTS.find((option) => option.value === sort)?.label ?? "Most popular";
  const priceLabel = price === "any" ? "Price" : (PRICE_BANDS.find((band) => band.value === price)?.label ?? "Price");

  return (
    <div className={styles.aisle}>
      <div className={styles.heading}>
        <nav aria-label="Breadcrumb">
          <ol className={styles.breadcrumb}>
            <li>
              <Link href="/">Home</Link>
            </li>
            <li aria-current="page">{title}</li>
          </ol>
        </nav>
        <div className={styles.titleRow}>
          <div className={styles.title}>
            <h1>{title}</h1>
            <span className={styles.count} aria-live="polite">
              {total} {total === 1 ? "product" : "products"}
            </span>
          </div>
          <DropdownChip
            label={`Sort: ${sortLabel}`}
            value={sort}
            options={SORTS}
            align="right"
            onChange={(value) => setParam("sort", value === base.defaultSort ? null : value)}
          />
        </div>
      </div>

      {categories.length > 0 && (
        <div className={styles.chips} role="group" aria-label="Categories">
          {categoryChipsNavigate ? (
            categories.map((category) => (
              <Chip
                key={category.id}
                selected={category.slug === base.category}
                onClick={() => router.push(`/c/${category.slug}`)}
              >
                {category.name}
              </Chip>
            ))
          ) : (
            <>
              <Chip selected={!chipCategory} onClick={() => setParam("category", null)}>
                All
              </Chip>
              {categories.map((category) => (
                <Chip
                  key={category.id}
                  selected={chipCategory === category.slug}
                  onClick={() => setParam("category", category.slug)}
                >
                  {category.name}
                </Chip>
              ))}
            </>
          )}
        </div>
      )}

      <div className={styles.filters}>
        <span className={styles.filterLabel}>Filter by</span>
        <DropdownChip
          label={priceLabel}
          value={price}
          options={PRICE_BANDS}
          selected={price !== "any"}
          onChange={(value) => setParam("price", value === "any" ? null : value)}
        />
        <Chip selected={inStock} onClick={() => setParam("inStock", inStock ? null : "1")}>
          In stock only
        </Chip>
        {hasFilters && (
          <button
            type="button"
            className={styles.clear}
            onClick={() => {
              const params = new URLSearchParams(searchParams.toString());
              params.delete("price");
              params.delete("inStock");
              const query = params.toString();
              router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      {items.length === 0 && !loading && !error ? (
        <EmptyState
          icon={<SearchX aria-hidden strokeWidth={2} />}
          title={base.q ? `Nothing found for “${base.q}”` : "No products match these filters"}
        >
          {hasFilters ? "Try clearing a filter." : "Try another aisle or search for something else."}
        </EmptyState>
      ) : (
        <ProductGrid products={items} loadingCount={loading ? 5 : 0} />
      )}

      {error && (
        <div className={styles.error} role="alert">
          {error}
          <Button
            variant="tonal"
            size="medium"
            onClick={() => void load(items.length ? cursor : null, items.length === 0)}
          >
            Try again
          </Button>
        </div>
      )}
      <div ref={sentinelRef} className={styles.sentinel} aria-hidden />
      {!cursor && items.length > PAGE_SIZE && <p className={styles.end}>You've seen everything here.</p>}
    </div>
  );
}
