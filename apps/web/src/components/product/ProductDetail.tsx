'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ImageIcon } from 'lucide-react';
import {
  discountPercent,
  formatNaira,
  type ProductDetailDto,
  type ProductVariantDetailDto,
} from '@sidi/shared';
import { Badge, Button, Chip, cx } from '@sidi/ui';
import { useCart } from '@/lib/cart';
import { useSaved } from '@/lib/saved';
import { ProductGrid } from './ProductGrid';
import styles from './ProductDetail.module.css';

export function ProductDetail({ product }: { product: ProductDetailDto }) {
  const cart = useCart();
  const saved = useSaved();
  const [selected, setSelected] = useState<ProductVariantDetailDto>(product.defaultVariant);

  const percentOff = discountPercent(selected.price, selected.compareAtPrice);
  const onOffer = percentOff !== null && selected.inStock;
  const isSaved = saved.isSaved(product.id);

  // Build a minimal ProductDto shape for the cart's add() call
  const asProductDto = {
    id: product.id,
    slug: product.slug,
    name: product.name,
    unitLabel: selected.variantName,
    imageUrl: product.imageUrl,
    categorySlug: product.categorySlug,
    variantId: selected.id,
    price: selected.price,
    compareAtPrice: selected.compareAtPrice,
    soldByWeight: product.soldByWeight,
    inStock: selected.inStock,
  };

  const quantity = cart.quantityOf(selected.id);

  return (
    <div className={styles.page}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumbNav}>
        <ol className={styles.breadcrumb}>
          <li>
            <Link href="/">Home</Link>
          </li>
          <li>
            <Link href={`/c/${product.categorySlug}`}>{product.categoryName}</Link>
          </li>
          <li aria-current="page">{product.name}</li>
        </ol>
      </nav>

      <div className={styles.hero}>
        {/* Image */}
        <div className={styles.imageWrap}>
          {onOffer && (
            <Badge tone="offer" className={styles.badge}>
              -{percentOff}%
            </Badge>
          )}
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.photo} src={product.imageUrl} alt={product.name} />
          ) : (
            <div className={styles.photoPlaceholder}>
              <ImageIcon aria-hidden strokeWidth={1.5} />
            </div>
          )}
        </div>

        {/* Details */}
        <div className={styles.details}>
          {product.brand && <p className={styles.brand}>{product.brand}</p>}
          <h1 className={styles.name}>{product.name}</h1>

          {/* Variant selector */}
          {product.variants.length > 1 && (
            <div className={styles.variants} role="group" aria-label="Size or pack">
              <p className={styles.variantLabel}>Select size</p>
              <div className={styles.variantChips}>
                {product.variants.map((v: ProductVariantDetailDto) => (
                  <Chip
                    key={v.id}
                    selected={selected.id === v.id}
                    onClick={() => setSelected(v)}
                    disabled={!v.inStock}
                  >
                    {v.variantName}
                  </Chip>
                ))}
              </div>
            </div>
          )}

          {/* Price */}
          <div className={styles.priceRow}>
            <span className={cx(styles.price, onOffer && styles.offerPrice)}>
              {formatNaira(selected.price)}
            </span>
            {onOffer && selected.compareAtPrice && (
              <span className={styles.wasPrice}>
                <span className="visually-hidden">Was </span>
                {formatNaira(selected.compareAtPrice)}
              </span>
            )}
          </div>

          {product.soldByWeight && (
            <p className={styles.weightNote}>
              This item is priced at packing. The final price may vary slightly by weight.
            </p>
          )}

          {/* Add to cart */}
          <div className={styles.actions}>
            {selected.inStock ? (
              quantity > 0 ? (
                <div className={styles.stepper}>
                  <Button
                    variant="tonal"
                    size="large"
                    onClick={() => cart.decrement(selected.id)}
                    aria-label={`Remove one ${product.name}`}
                  >
                    −
                  </Button>
                  <span
                    className={styles.qty}
                    aria-live="polite"
                    aria-label={`${quantity} in cart`}
                  >
                    {quantity}
                  </span>
                  <Button
                    variant="primary"
                    size="large"
                    onClick={() => cart.increment(selected.id)}
                    aria-label={`Add another ${product.name}`}
                  >
                    +
                  </Button>
                </div>
              ) : (
                <Button variant="primary" size="large" onClick={() => cart.add(asProductDto)}>
                  Add to cart
                </Button>
              )
            ) : (
              <Button variant="primary" size="large" disabled>
                Out of stock
              </Button>
            )}
            <button
              type="button"
              className={cx(styles.saveBtn, isSaved && styles.saveBtnActive)}
              onClick={() => saved.toggle(product.id)}
              aria-pressed={isSaved}
              aria-label={
                isSaved
                  ? `Remove ${product.name} from saved items`
                  : `Save ${product.name} for later`
              }
            >
              {isSaved ? '♥' : '♡'} {isSaved ? 'Saved' : 'Save'}
            </button>
          </div>

          {/* Description */}
          {product.description && (
            <div className={styles.description}>
              <h2 className={styles.sectionTitle}>About this product</h2>
              <p>{product.description}</p>
            </div>
          )}
        </div>
      </div>

      {/* Related products */}
      {product.related.length > 0 && (
        <section className={styles.related} aria-labelledby="related-heading">
          <h2 id="related-heading" className={styles.sectionTitle}>
            You might also like
          </h2>
          <ProductGrid products={product.related} />
        </section>
      )}
    </div>
  );
}
