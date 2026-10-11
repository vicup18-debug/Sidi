import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { buttonClassName } from "@sidi/ui";
import styles from "@/components/checkout/Checkout.module.css";

/**
 * Not in the Figma file. While no payment gateway is connected, orders are
 * created as "awaiting payment" and this page says so plainly.
 */
export default async function OrderPlacedPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  return (
    <div className={styles.done} style={{ gridColumn: "1 / -1" }}>
      <span className={styles.doneIcon}>
        <CircleCheck aria-hidden strokeWidth={2} />
      </span>
      <h1 className="t-h3">Order {orderNumber} is in</h1>
      <p className="t-body-md" style={{ color: "var(--color-text-secondary)" }}>
        We've saved your order and will text you as it's packed and on its way. Card, transfer and mobile money payments
        open here once our payment partner is connected.
      </p>
      <div className={styles.doneActions}>
        <Link href={`/orders/${orderNumber}`} className={buttonClassName({ variant: "primary", size: "medium" })}>
          Track order
        </Link>
        <Link href="/" className={buttonClassName({ variant: "secondary", size: "medium" })}>
          Keep shopping
        </Link>
      </div>
    </div>
  );
}
