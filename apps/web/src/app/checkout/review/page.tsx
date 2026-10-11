import { ReviewStep } from "@/components/checkout/ReviewStep";
import { safely, storeApi } from "@/lib/api";

export default async function CheckoutReviewPage() {
  const [me, addresses] = await Promise.all([safely(storeApi.me()), safely(storeApi.addresses())]);
  return <ReviewStep shopper={me?.shopper ?? null} savedAddresses={addresses ?? []} />;
}
