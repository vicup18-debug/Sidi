import type { Metadata } from 'next';
import { adminApi } from '@/lib/api';
import { formatNaira } from '@sidi/shared';
import styles from './catalogue.module.css';

export const metadata: Metadata = { title: 'Catalogue' };
export const dynamic = 'force-dynamic';

interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  brand: string | null;
  isActive: boolean;
  imageUrl: string | null;
  category: { name: string; slug: string };
  variants: {
    id: string;
    variantName: string;
    price: number;
    compareAtPrice: number | null;
    isDefault: boolean;
    isActive: boolean;
    sku: string;
  }[];
}

export default async function CataloguePage() {
  const products: AdminProduct[] = await adminApi('/admin/products?limit=100');
  return (
    <div>
      <div className={styles.header}>
        <h1 className={styles.title}>Catalogue</h1>
        <span className={styles.count}>{products.length} products</span>
      </div>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Variants &amp; Price</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const defaultV = product.variants.find((v) => v.isDefault) ?? product.variants[0];
              return (
                <tr key={product.id}>
                  <td>
                    <div className={styles.productCell}>
                      {product.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={product.imageUrl} alt="" className={styles.thumb} />
                      ) : (
                        <div className={styles.thumbPlaceholder} />
                      )}
                      <div>
                        <span className={styles.productName}>{product.name}</span>
                        {product.brand && <span className={styles.brand}>{product.brand}</span>}
                      </div>
                    </div>
                  </td>
                  <td className={styles.meta}>{product.category.name}</td>
                  <td>
                    {defaultV && <span className={styles.price}>{formatNaira(defaultV.price)}</span>}
                    {product.variants.length > 1 && (
                      <span className={styles.variantCount}> +{product.variants.length - 1} more</span>
                    )}
                  </td>
                  <td>
                    <span className={`${styles.badge} ${product.isActive ? styles.badgeActive : styles.badgeInactive}`}>
                      {product.isActive ? 'Active' : 'Hidden'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
