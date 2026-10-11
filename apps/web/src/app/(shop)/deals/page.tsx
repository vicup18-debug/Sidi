import type { Metadata } from "next";
import { AisleView } from "@/components/aisle/AisleView";
import { safely, storeApi } from "@/lib/api";
import { aisleFilters, searchParamsGetter, type AisleBase } from "@/lib/aisle";

export const metadata: Metadata = { title: "Deals this week" };

const BASE: AisleBase = { deals: true, defaultSort: "biggest_discount" };

export default async function DealsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = searchParamsGetter(await searchParams);
  const [categories, initialPage] = await Promise.all([
    safely(storeApi.categories()),
    safely(storeApi.products(aisleFilters(BASE, params, false))),
  ]);
  return <AisleView title="Deals this week" base={BASE} categories={categories ?? []} initialPage={initialPage} />;
}
