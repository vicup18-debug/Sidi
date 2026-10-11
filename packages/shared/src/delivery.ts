import type { Kobo } from "./money";

export interface LatLng {
  latitude: number;
  longitude: number;
}

/**
 * Delivery fee rule. PLACEHOLDER until Sidi and Sons confirms their pricing:
 * ₦600 base plus ₦150 per km, rounded to the nearest ₦100.
 * At 4.2km this gives ₦1,200, which matches the figure in the design.
 */
export const DELIVERY_PRICING = {
  baseFee: 60_000,
  perKm: 15_000,
  roundTo: 10_000,
  /** Orders further than this from the branch are not offered delivery. */
  maxDistanceKm: 25,
} as const;

/** Estimated arrival window after packing, shown at checkout. */
export const DELIVERY_ETA_MINUTES = { min: 45, max: 60 } as const;
export const PICKUP_READY_MINUTES = 30;

export function distanceKm(a: LatLng, b: LatLng): number {
  const earthRadiusKm = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(h));
}

export function roundKm(km: number): number {
  return Math.round(km * 10) / 10;
}

export function deliveryFeeForDistance(km: number): Kobo {
  const raw = DELIVERY_PRICING.baseFee + DELIVERY_PRICING.perKm * roundKm(km);
  return Math.round(raw / DELIVERY_PRICING.roundTo) * DELIVERY_PRICING.roundTo;
}

export function isDeliverable(km: number): boolean {
  return km <= DELIVERY_PRICING.maxDistanceKm;
}
