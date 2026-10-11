import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AisleView } from "@/components/aisle/AisleView";
import { ApiError, safely, storeApi } from "@/lib/api";
import { aisleFilters, searchParamsGetter, type AisleBase } from "@/lib/aisle";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function loadCategory(slug: string) {
  try {
    return await storeApi.category(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = await safely(storeApi.category(slug));
  return { title: category?.name ?? "Category" };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const category = await loadCategory(slug);
  const base: AisleBase = { category: category.slug, defaultSort: "featured" };
  const [categories, initialPage] = await Promise.all([
    safely(storeApi.categories()),
    safely(storeApi.products(aisleFilters(base, searchParamsGetter(await searchParams), true))),
  ]);
  return (
    <AisleView
      key={category.slug}
      title={category.name}
      base={base}
      categories={categories ?? []}
      initialPage={initialPage}
      categoryChipsNavigate
    />
  );
}
