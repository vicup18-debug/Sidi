import type { Metadata } from 'next';
import { adminApi } from '@/lib/api';
import { formatNaira } from '@sidi/shared';
import styles from './promotions.module.css';

export const metadata: Metadata = { title: 'Promotions' };
export const dynamic = 'force-dynamic';

interface Promotion {
  id: string;
  code: string;
  description: string | null;
  discountType: string;
  discountValue: number;
  minOrderValue: number;
  maxUses: number | null;
  timesUsed: number;
  firstOrderOnly: boolean;
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
}

export default async function PromotionsPage() {
  const promotions: Promotion[] = await adminApi('/admin/promotions');
  const fmt = (date: string | null) =>
    date
      ? new Date(date).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: '2-digit' })
      : '—';

  return (
    <div>
      <h1 className={styles.title}>Promotions</h1>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Code</th>
              <th>Discount</th>
              <th>Min order</th>
              <th>Uses</th>
              <th>Expires</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {promotions.map((promo) => (
              <tr key={promo.id}>
                <td>
                  <span className={styles.code}>{promo.code}</span>
                  {promo.firstOrderOnly && <span className={styles.tag}>First order</span>}
                  {promo.description && <span className={styles.desc}>{promo.description}</span>}
                </td>
                <td className={styles.discount}>
                  {promo.discountType === 'percentage'
                    ? `${promo.discountValue}% off`
                    : `${formatNaira(promo.discountValue)} off`}
                </td>
                <td className={styles.meta}>
                  {promo.minOrderValue > 0 ? formatNaira(promo.minOrderValue) : '—'}
                </td>
                <td className={styles.meta}>
                  {promo.timesUsed}
                  {promo.maxUses != null && ` / ${promo.maxUses}`}
                </td>
                <td className={styles.meta}>{fmt(promo.expiresAt)}</td>
                <td>
                  <span className={`${styles.badge} ${promo.isActive ? styles.badgeActive : styles.badgeInactive}`}>
                    {promo.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
              </tr>
            ))}
            {promotions.length === 0 && (
              <tr>
                <td colSpan={6} className={styles.empty}>
                  No promotions found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
