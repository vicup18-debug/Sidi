"use client";

import { useEffect, useRef, useState } from "react";
import type { QuoteDto, SavedAddressDto } from "@sidi/shared";
import { storeApi } from "./api";
import { useCart } from "./cart";
import { selectedAddress, type CheckoutState } from "./checkout";

export type Quote = QuoteDto & { couponMessage: string | null };

/**
 * Prices the cart on the server for the chosen fulfilment and address
 * (delivery fee by distance, coupon rules, live stock). Re-runs when they change.
 */
export function useQuote(checkout: CheckoutState & { ready: boolean }, savedAddresses: SavedAddressDto[]) {
  const cart = useCart();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);

  const address = selectedAddress(checkout, savedAddresses);
  const key = JSON.stringify({
    lines: cart.lines.map((line) => [line.variantId, line.quantity]),
    coupon: cart.coupon?.code,
    fulfillment: checkout.fulfillment,
    branch: checkout.fulfillment === "pickup" ? checkout.pickupBranch?.id : null,
    address: address && [address.latitude, address.longitude, address.area, address.city],
  });

  useEffect(() => {
    if (!cart.ready || !checkout.ready || cart.lines.length === 0) return;
    const id = ++requestId.current;
    setLoading(true);
    const timer = setTimeout(() => {
      storeApi
        .quote({
          fulfillmentType: checkout.fulfillment,
          branchId: checkout.fulfillment === "pickup" ? checkout.pickupBranch?.id : undefined,
          lines: cart.lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity })),
          couponCode: cart.coupon?.code,
          address:
            checkout.fulfillment === "delivery" && address
              ? { latitude: address.latitude, longitude: address.longitude, area: address.area, city: address.city }
              : undefined,
        })
        .then((result) => {
          if (id !== requestId.current) return;
          setQuote(result);
          setError(null);
        })
        .catch((caught: unknown) => {
          if (id !== requestId.current) return;
          setError(caught instanceof Error ? caught.message : "We couldn't price your order.");
        })
        .finally(() => id === requestId.current && setLoading(false));
    }, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures every input
  }, [key, cart.ready, checkout.ready]);

  return { quote, error, loading };
}
