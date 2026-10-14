"use client";

import { Heart, ImageIcon } from "lucide-react";
import { discountPercent, formatNaira, type ProductDto } from "@sidi/shared";
import { cx } from "../cx";
import { Badge } from "./Badge";
import { AddButton } from "./QuantityStepper";
import styles from "./ProductCard.module.css";

/**
 * Product card in four types: Regular, On offer (compareAtPrice set), Sold by weight
 * (unit label says so) and Out of stock.
 */
export interface ProductCardProps {
  product: ProductDto;
  quantity: number;
  onAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
  saved?: boolean;
  onToggleSave?: () => void;
  className?: string;
  /** When provided, the image + name area becomes a clickable link to the PDP. */
  href?: string;
}

export function ProductCard({
  product,
  quantity,
  onAdd,
  onIncrement,
  onDecrement,
  saved = false,
  onToggleSave,
  className,
  href,
}: ProductCardProps) {
  const percentOff = discountPercent(product.price, product.compareAtPrice);
  const onOffer = percentOff !== null && product.inStock;
  const outOfStock = !product.inStock;

  const imageAndDetails = (
    <>
      <div className={styles.image}>
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- the UI package stays framework-agnostic
          <img className={styles.photo} src={product.imageUrl} alt="" loading="lazy" decoding="async" />
        ) : (
          <ImageIcon className={styles.placeholder} aria-hidden strokeWidth={1.75} />
        )}
        {onOffer && (
          <Badge tone="offer" className={styles.offerBadge}>
            -{percentOff}%
          </Badge>
        )}
        {outOfStock && (
          <Badge tone="neutral" className={styles.stockBadge}>
            Out of stock
          </Badge>
        )}
        {onToggleSave && (
          <button
            type="button"
            className={cx(styles.save, saved && styles.saved)}
            onClick={onToggleSave}
            aria-pressed={saved}
            aria-label={saved ? `Remove ${product.name} from saved items` : `Save ${product.name}`}
          >
            <Heart aria-hidden strokeWidth={2} />
          </button>
        )}
      </div>
      <div className={styles.details}>
        <h3 className={styles.name}>{product.name}</h3>
        <p className={styles.unit}>{product.unitLabel}</p>
      </div>
    </>
  );

  return (
    <article className={cx(styles.card, outOfStock && styles.outOfStock, className)} aria-label={product.name}>
      {href ? (
        <a href={href} className={styles.cardLink} tabIndex={-1} aria-hidden>
          {imageAndDetails}
        </a>
      ) : (
        imageAndDetails
      )}
      <div className={styles.priceRow}>
        <div className={styles.prices}>
          <span className={cx(styles.price, onOffer && styles.offerPrice)}>
            {onOffer && <span className="visually-hidden">Now </span>}
            {formatNaira(product.price)}
          </span>
          {onOffer && product.compareAtPrice && (
            <span className={styles.wasPrice}>
              <span className="visually-hidden">Was </span>
              {formatNaira(product.compareAtPrice)}
            </span>
          )}
        </div>
        <AddButton
          quantity={quantity}
          onAdd={onAdd}
          onIncrement={onIncrement}
          onDecrement={onDecrement}
          itemName={product.name}
          disabled={outOfStock}
        />
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className={cx(styles.card, styles.skeleton)} aria-hidden>
      <div className={styles.skeletonImage} />
      <div className={styles.bar} style={{ width: 110, height: 10 }} />
      <div className={styles.bar} style={{ width: 70, height: 10 }} />
      <div className={styles.skeletonBottom}>
        <div className={styles.bar} style={{ width: 60, height: 14, borderRadius: 7 }} />
        <div className={styles.skeletonCircle} />
      </div>
    </div>
  );
}
