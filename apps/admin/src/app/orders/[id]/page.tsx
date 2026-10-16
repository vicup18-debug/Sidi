"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { adminApi, ApiError } from "@/lib/api";
import { formatNaira } from "@sidi/shared";
import styles from "./order-detail.module.css";

/** The next step staff can take. Pickup orders are made ready for pickup instead of dispatched. */
function nextStatus(status: string, fulfillmentType: string): string | null {
  if (status === "paid") return "packed";
  if (status === "packed") return fulfillmentType === "pickup" ? "ready_for_pickup" : "dispatched";
  if (status === "dispatched" || status === "ready_for_pickup") return "delivered";
  return null;
}

const STATUS_LABELS: Record<string, string> = {
  pending_payment: "Awaiting payment",
  paid: "Paid",
  packed: "Packed",
  ready_for_pickup: "Ready for pickup",
  dispatched: "Dispatched",
  delivered: "Delivered",
  cancelled: "Cancelled",
  failed: "Failed",
};

interface OrderItem {
  id: string;
  productNameSnapshot: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

interface OrderDetail {
  id: string;
  orderNumber: string;
  status: string;
  fulfillmentType: string;
  paymentMethod: string;
  total: number;
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  note?: string | null;
  user?: { fullName: string; phone: string | null; email?: string | null } | null;
  branch?: { name: string; address: string } | null;
  address?: { line1: string; line2?: string | null; area?: string | null; city: string } | null;
  items?: OrderItem[];
}

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi<OrderDetail>(`/admin/orders/${id}`)
      .then((data) => setOrder(data))
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, [id]);

  const advance = async () => {
    if (!order) return;
    const next = nextStatus(order.status, order.fulfillmentType);
    if (!next) return;
    setSaving(true);
    try {
      await adminApi(`/admin/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status: next }) });
      setOrder((prev) => (prev ? { ...prev, status: next } : prev));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className={styles.loading}>Loading…</p>;
  if (error) return <p className={styles.error}>{error}</p>;
  if (!order) return null;

  const next = nextStatus(order.status, order.fulfillmentType);
  const nextLabel = next
    ? next === "delivered" && order.fulfillmentType === "pickup"
      ? "Mark as collected"
      : `Mark as ${STATUS_LABELS[next] ?? next}`
    : null;

  return (
    <div className={styles.page}>
      <button type="button" className={styles.back} onClick={() => router.back()}>
        ← Back
      </button>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>{order.orderNumber}</h1>
          <p className={styles.status}>{STATUS_LABELS[order.status] ?? order.status}</p>
        </div>
        {nextLabel && (
          <button type="button" className={styles.advanceBtn} onClick={advance} disabled={saving}>
            {saving ? "Saving…" : nextLabel}
          </button>
        )}
      </div>

      <div className={styles.grid}>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Customer</h2>
          <p>{order.user?.fullName}</p>
          <p className={styles.secondary}>{order.user?.phone}</p>
          {order.user?.email && <p className={styles.secondary}>{order.user.email}</p>}
        </section>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Delivery</h2>
          <p>{order.fulfillmentType === "pickup" ? "Store pickup" : "Delivery"}</p>
          {order.address && (
            <p className={styles.secondary}>
              {[order.address.line1, order.address.area, order.address.city].filter(Boolean).join(", ")}
            </p>
          )}
          {order.note && (
            <p className={styles.secondary}>
              <em>Note: {order.note}</em>
            </p>
          )}
        </section>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Payment</h2>
          <p>{order.paymentMethod.replace("_", " ")}</p>
          <p className={styles.secondary}>{formatNaira(order.total)}</p>
        </section>
      </div>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Items</h2>
        <table className={styles.itemsTable}>
          <thead>
            <tr>
              <th>Product</th>
              <th>Qty</th>
              <th>Unit</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {order.items?.map((item) => (
              <tr key={item.id}>
                <td>{item.productNameSnapshot}</td>
                <td>{item.quantity}</td>
                <td>{formatNaira(item.unitPrice)}</td>
                <td>{formatNaira(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={styles.totals}>
          <span>Subtotal</span>
          <span>{formatNaira(order.subtotal)}</span>
          {order.discountAmount > 0 && (
            <>
              <span>Discount</span>
              <span>-{formatNaira(order.discountAmount)}</span>
            </>
          )}
          {order.deliveryFee > 0 && (
            <>
              <span>Delivery</span>
              <span>{formatNaira(order.deliveryFee)}</span>
            </>
          )}
          <span className={styles.totalLabel}>Total</span>
          <span className={styles.totalLabel}>{formatNaira(order.total)}</span>
        </div>
      </section>
    </div>
  );
}
