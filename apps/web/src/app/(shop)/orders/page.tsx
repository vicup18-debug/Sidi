import type { Metadata } from "next";
import { Truck } from "lucide-react";
import { ActiveOrderBanner } from "@/components/home/ActiveOrderBanner";
import { EmptyState } from "@/components/StoreUnavailable";
import { safely, storeApi } from "@/lib/api";
import styles from "./orders.module.css";

export const metadata: Metadata = { title: "Orders" };

/**
 * Not in the Figma file yet. Shows the order in progress; the full order history
 * comes with SMS sign-in (it needs a verified shopper, not the demo header).
 */
export default async function OrdersPage() {
  const active = await safely(storeApi.activeOrder());
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Orders</h1>
      {active?.order ? (
        <ActiveOrderBanner order={active.order} />
      ) : (
        <EmptyState icon={<Truck aria-hidden strokeWidth={2} />} title="No orders in progress">
          When you place an order, you can follow it here from packing to your door.
        </EmptyState>
      )}
      <p className={styles.meta}>Your full order history will appear here once you sign in with your phone number.</p>
    </div>
  );
}
