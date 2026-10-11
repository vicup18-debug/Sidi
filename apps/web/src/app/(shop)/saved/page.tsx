"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import type { ProductDto } from "@sidi/shared";
import { buttonClassName } from "@sidi/ui";
import { ProductGrid } from "@/components/product/ProductGrid";
import { EmptyState } from "@/components/StoreUnavailable";
import { storeApi } from "@/lib/api";
import { useSaved } from "@/lib/saved";
import styles from "@/components/aisle/Aisle.module.css";

export default function SavedPage() {
  const { savedIds } = useSaved();
  const [products, setProducts] = useState<ProductDto[] | null>(null);
  const idsKey = savedIds.join(",");

  useEffect(() => {
    if (!idsKey) {
      setProducts([]);
      return;
    }
    let cancelled = false;
    storeApi
      .products({ ids: idsKey.split(","), limit: 60 })
      .then((page) => {
        if (cancelled) return;
        const order = idsKey.split(",");
        setProducts([...page.items].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)));
      })
      .catch(() => !cancelled && setProducts([]));
    return () => {
      cancelled = true;
    };
  }, [idsKey]);

  // Keep a product on screen after it's un-saved here, so the heart can be tapped again.
  const shown = products ?? [];

  return (
    <div className={styles.aisle}>
      <div className={styles.heading}>
        <div className={styles.title}>
          <h1>Saved items</h1>
          {products && (
            <span className={styles.count}>
              {savedIds.length} {savedIds.length === 1 ? "item" : "items"}
            </span>
          )}
        </div>
      </div>
      {products === null ? (
        <ProductGrid products={[]} loadingCount={5} />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={<Heart aria-hidden strokeWidth={2} />}
          title="Nothing saved yet"
          action={
            <Link href="/" className={buttonClassName({ variant: "tonal", size: "medium" })}>
              Browse the store
            </Link>
          }
        >
          Tap the heart on any product to keep it here for later.
        </EmptyState>
      ) : (
        <ProductGrid products={shown} />
      )}
    </div>
  );
}
