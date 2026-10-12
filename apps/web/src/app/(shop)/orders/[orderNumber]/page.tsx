import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatNaira } from "@sidi/shared";
import { buttonClassName } from "@sidi/ui";
import { Tracker } from "@/components/orders/Tracker";
import { ApiError, storeApi } from "@/lib/api";
import styles from "../orders.module.css";

type Props = { params: Promise<{ orderNumber: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { orderNumber } = await params;
  return { title: `Order ${orderNumber.toUpperCase()}` };
}

export default async function OrderPage({ params }: Props) {
  const { orderNumber } = await params;
  const order = await storeApi.order(orderNumber).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  });
  const placed = new Date(order.placedAt).toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  });

  return (
    <div className={styles.page}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <Link href="/orders">Orders</Link> / {order.orderNumber}
      </nav>
      <h1 className={styles.title}>{order.headline}</h1>
      <div className={styles.columns}>
        <section className={styles.card} aria-labelledby="progress-heading">
          <h2 id="progress-heading" className={styles.cardTitle}>
            {order.fulfillmentType === "delivery" ? "Delivery" : "Pickup"}
          </h2>
          <Tracker order={order} />
          {order.status === "pending_payment" && order.paymentReference && (
            <Link
              href={`/checkout/callback?reference=${encodeURIComponent(order.paymentReference)}`}
              prefetch={false}
              className={buttonClassName({ variant: "primary", size: "medium", className: styles.payNow })}
            >
              Pay {formatNaira(order.total)}
            </Link>
          )}
        </section>
        <section className={styles.card} aria-labelledby="items-heading">
          <h2 id="items-heading" className={styles.cardTitle}>
            Items
          </h2>
          <p className={styles.meta}>Placed {placed}</p>
          <ul className={styles.items}>
            {order.items.map((item) => (
              <li key={item.name}>
                <span>
                  {item.name} <span className={styles.qty}>× {item.quantity}</span>
                </span>
                <strong>{formatNaira(item.lineTotal)}</strong>
              </li>
            ))}
          </ul>
          <div className={styles.total}>
            <span>Total</span>
            <strong>{formatNaira(order.total)}</strong>
          </div>
        </section>
      </div>
    </div>
  );
}
