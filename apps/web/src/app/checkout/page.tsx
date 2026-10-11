import { DeliveryStep } from "@/components/checkout/DeliveryStep";
import { safely, storeApi } from "@/lib/api";

export default async function CheckoutDeliveryPage() {
  const [me, addresses] = await Promise.all([safely(storeApi.me()), safely(storeApi.addresses())]);
  return <DeliveryStep shopper={me?.shopper ?? null} savedAddresses={addresses ?? []} />;
}
