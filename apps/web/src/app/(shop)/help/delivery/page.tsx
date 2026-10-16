import type { Metadata } from "next";
import Link from "next/link";
import { DELIVERY_ETA_MINUTES, DELIVERY_PRICING, PICKUP_READY_MINUTES, formatNaira } from "@sidi/shared";
import { InfoPage, InfoSection } from "@/components/info/InfoPage";

export const metadata: Metadata = { title: "Delivery and pickup" };

export default function DeliveryHelpPage() {
  return (
    <InfoPage title="Delivery and pickup" intro="Get your order brought to your door, or collect it from a branch.">
      <InfoSection id="delivery" title="Delivery">
        <ul>
          <li>
            Our riders deliver from the nearest Sidi &amp; Sons branch, usually {DELIVERY_ETA_MINUTES.min} to{" "}
            {DELIVERY_ETA_MINUTES.max} minutes after your order is packed.
          </li>
          <li>
            The fee depends on distance: {formatNaira(DELIVERY_PRICING.baseFee)} plus{" "}
            {formatNaira(DELIVERY_PRICING.perKm)} per km, rounded to the nearest {formatNaira(DELIVERY_PRICING.roundTo)}
            . You see the exact fee at checkout before you pay.
          </li>
          <li>We deliver up to {DELIVERY_PRICING.maxDistanceKm}km from a branch. Further away, choose pickup.</li>
          <li>
            We text you when your order is packed, handed to a rider and on its way. You can call your rider from the
            order page.
          </li>
        </ul>
      </InfoSection>
      <InfoSection id="pickup" title="Pickup">
        <ul>
          <li>Pickup is free. Choose a branch at checkout; the closest one is picked for you.</li>
          <li>Your order is ready in about {PICKUP_READY_MINUTES} minutes. We text you when it is.</li>
          <li>Bring your order number (for example SS-1042) to the counter.</li>
        </ul>
        <p>
          <Link href="/stores">Find a branch near you</Link>
        </p>
      </InfoSection>
    </InfoPage>
  );
}
