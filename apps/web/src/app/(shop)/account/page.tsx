import type { Metadata } from "next";
import { User } from "lucide-react";
import { EmptyState } from "@/components/StoreUnavailable";
import { safely, storeApi } from "@/lib/api";
import styles from "../orders/orders.module.css";

export const metadata: Metadata = { title: "Account" };

/** Not in the Figma file yet; becomes the profile and saved-addresses page once SMS sign-in lands. */
export default async function AccountPage() {
  const [me, addresses] = await Promise.all([safely(storeApi.me()), safely(storeApi.addresses())]);
  const shopper = me?.shopper;
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Account</h1>
      {shopper ? (
        <section className={styles.card} aria-labelledby="addresses-heading">
          <div>
            <p className={styles.cardTitle}>{shopper.fullName}</p>
            <p className={styles.meta}>{shopper.phone}</p>
          </div>
          <h2 id="addresses-heading" className={styles.cardTitle}>
            Saved addresses
          </h2>
          <ul className={styles.items}>
            {(addresses ?? []).map((address) => (
              <li key={address.id}>
                <span>
                  <strong>{address.name ?? address.label}</strong>
                  <br />
                  <span className={styles.qty}>
                    {[address.line1, address.area, address.city].filter(Boolean).join(", ")}
                  </span>
                </span>
                {address.isDefault && <span className={styles.meta}>Default</span>}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <EmptyState icon={<User aria-hidden strokeWidth={2} />} title="Sign in is coming soon">
          You can check out with just your name and phone number for now.
        </EmptyState>
      )}
    </div>
  );
}
