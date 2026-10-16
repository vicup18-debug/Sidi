import type { Metadata } from "next";
import { adminApi } from "@/lib/api";
import styles from "./inventory.module.css";

export const metadata: Metadata = { title: "Inventory" };
export const dynamic = "force-dynamic";

interface InventoryRow {
  id: string;
  branchName: string | null;
  productName: string | null;
  productSlug: string | null;
  variantName: string | null;
  sku: string | null;
  quantityAvailable: number;
  lowStockThreshold: number;
  isLow: boolean;
}

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const low = params["low"] === "1";
  const rows: InventoryRow[] = await adminApi(`/admin/inventory${low ? "?low=1" : ""}`);
  return (
    <div>
      <div className={styles.header}>
        <h1 className={styles.title}>Inventory</h1>
        <div className={styles.tabs}>
          <a href="/inventory" className={`${styles.tab} ${!low ? styles.tabActive : ""}`}>
            All
          </a>
          <a href="/inventory?low=1" className={`${styles.tab} ${low ? styles.tabActive : ""}`}>
            Low stock
          </a>
        </div>
      </div>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Product</th>
              <th>Variant / SKU</th>
              <th>Branch</th>
              <th>In stock</th>
              <th>Threshold</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={styles.productName}>{row.productName ?? "—"}</td>
                <td>
                  <span>{row.variantName}</span>
                  {row.sku && <span className={styles.sku}> · {row.sku}</span>}
                </td>
                <td className={styles.meta}>{row.branchName ?? "—"}</td>
                <td className={`${styles.qty} ${row.isLow ? styles.qtyLow : ""}`}>{row.quantityAvailable}</td>
                <td className={styles.meta}>{row.lowStockThreshold}</td>
                <td>
                  <span className={`${styles.badge} ${row.isLow ? styles.badgeLow : styles.badgeOk}`}>
                    {row.isLow ? "Low" : "OK"}
                  </span>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className={styles.empty}>
                  No inventory data
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
