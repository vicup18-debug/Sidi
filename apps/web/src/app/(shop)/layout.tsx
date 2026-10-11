import { Suspense } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { safely, storeApi } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [categories, me, active] = await Promise.all([
    safely(storeApi.categories()),
    safely(storeApi.me()),
    safely(storeApi.activeOrder()),
  ]);
  return (
    <Suspense>
      <AppShell categories={categories ?? []} shopper={me?.shopper ?? null} activeOrderCount={active?.order ? 1 : 0}>
        {children}
      </AppShell>
    </Suspense>
  );
}
