import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ApiError, safely, storeApi } from '@/lib/api';
import { ProductDetail } from '@/components/product/ProductDetail';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await safely(storeApi.product(slug));
  if (!product) return { title: 'Product not found' };
  return {
    title: product.name,
    description: product.description ?? undefined,
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await storeApi.product(slug).catch((err) => {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  });
  return <ProductDetail product={product} />;
}
