import type { Metadata } from "next";
import { AisleView } from "@/components/aisle/AisleView";
import { safely, storeApi } from "@/lib/api";
import { aisleFilters, searchParamsGetter, type AisleBase } from "@/lib/aisle";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = searchParamsGetter(await searchParams);
  const q = params.get("q")?.trim() || undefined;
  const base: AisleBase = { q, defaultSort: "featured" };
  const [categories, initialPage] = await Promise.all([
    safely(storeApi.categories()),
    safely(storeApi.products(aisleFilters(base, params, false))),
  ]);
  return (
    <AisleView
      key={q ?? ""}
      title={q ? `Results for “${q}”` : "All products"}
      base={base}
      categories={categories ?? []}
      initialPage={initialPage}
    />
  );
}
