import type { Metadata } from "next";
import Link from "next/link";
import { adminApi } from "@/lib/api";
import { formatNaira } from "@sidi/shared";
import styles from "./orders.module.css";

export const metadata: Metadata = { title: "Orders" };
export const dynamic = "force-dynamic";

const STATUS_LABELS: Record<string, string> = {
  pending_payment: "Awaiting payment",
  paid: "Paid — packing",
  packed: "Packed",
  ready_for_pickup: "Ready for pickup",
  dispatched: "Dispatched",
  delivered: "Delivered",
  cancelled: "Cancelled",
  failed: "Failed",
};

const STATUS_COLORS: Record<string, string> = {
  pending_payment: "warning",
  paid: "info",
  packed: "info",
  ready_for_pickup: "brand",
  dispatched: "brand",
  delivered: "success",
  cancelled: "neutral",
  failed: "error",
};

interface AdminOrder {
  id: string;
  orderNumber: string;
  status: string;
  fulfillmentType: string;
  paymentMethod: string;
  total: number;
  itemCount: number;
  customer: { name: string; phone: string | null } | null;
  branch: string | null;
  createdAt: string;
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const status = params["status"];
  const orders: AdminOrder[] = await adminApi(`/admin/orders${status ? `?status=${status}` : ""}`);

  const tabs = [
    { label: "All", value: undefined },
    { label: "Paid", value: "paid" },
    { label: "Packed", value: "packed" },
    { label: "Ready for pickup", value: "ready_for_pickup" },
    { label: "Dispatched", value: "dispatched" },
    { label: "Delivered", value: "delivered" },
    { label: "Cancelled", value: "cancelled" },
  ];

  return (
    <div>
      <h1 className={styles.title}>Orders</h1>
      <div className={styles.tabs} role="tablist">
        {tabs.map((tab) => (
          <Link
            key={tab.label}
            href={tab.value ? `/orders?status=${tab.value}` : "/orders"}
            className={`${styles.tab} ${status === tab.value || (!status && !tab.value) ? styles.tabActive : ""}`}
          >
            {tab.label}
          </Link>
        ))}
      </div>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Status</th>
              <th>Type</th>
              <th>Items</th>
              <th>Total</th>
              <th>Placed</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td className={styles.orderNum}>{order.orderNumber}</td>
                <td>
                  <span className={styles.customerName}>{order.customer?.name ?? "—"}</span>
                  <span className={styles.customerPhone}>{order.customer?.phone ?? ""}</span>
                </td>
                <td>
                  <span className={`${styles.badge} ${styles[`badge_${STATUS_COLORS[order.status] ?? "neutral"}`]}`}>
                    {STATUS_LABELS[order.status] ?? order.status}
                  </span>
                </td>
                <td className={styles.meta}>{order.fulfillmentType}</td>
                <td className={styles.meta}>{order.itemCount}</td>
                <td className={styles.amount}>{formatNaira(order.total)}</td>
                <td className={styles.meta}>
                  {new Date(order.createdAt).toLocaleDateString("en-NG", {
                    day: "numeric",
                    month: "short",
                    year: "2-digit",
                  })}
                </td>
                <td>
                  <Link href={`/orders/${order.id}`} className={styles.viewLink}>
                    View
                  </Link>
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={8} className={styles.empty}>
                  No orders found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
