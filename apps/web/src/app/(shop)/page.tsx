import { ActiveOrderBanner } from "@/components/home/ActiveOrderBanner";
import { PromoTiles } from "@/components/home/PromoTiles";
import { ProductSection } from "@/components/product/ProductGrid";
import { StoreUnavailable } from "@/components/StoreUnavailable";
import { safely, storeApi } from "@/lib/api";
import styles from "@/components/home/Home.module.css";

function greetingFor(date: Date): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Lagos" }).format(date),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function HomePage() {
  const [feed, me, active] = await Promise.all([
    safely(storeApi.home()),
    safely(storeApi.me()),
    safely(storeApi.activeOrder()),
  ]);
  const name = me?.shopper?.firstName;

  return (
    <>
      <div className={styles.greeting}>
        <h1 className={styles.greetingTitle}>
          {greetingFor(new Date())}
          {name ? `, ${name}` : ""}
        </h1>
        <p className={styles.greetingSub}>Everything you need, under one roof.</p>
      </div>

      {active?.order && <ActiveOrderBanner order={active.order} />}
      <PromoTiles />

      {feed ? (
        feed.sections
          .filter((section) => section.products.length > 0)
          .map((section) => (
            <ProductSection
              key={section.key}
              title={section.title}
              linkLabel={section.linkLabel}
              linkHref={section.linkHref}
              products={section.products}
            />
          ))
      ) : (
        <StoreUnavailable />
      )}
    </>
  );
}
