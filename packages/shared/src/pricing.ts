import type { Kobo } from "./money";

export type DiscountType = "percentage" | "fixed_amount";

export interface CouponRule {
  code: string;
  discountType: DiscountType;
  /** Percent (e.g. 10) for percentage coupons, kobo for fixed-amount coupons. */
  discountValue: number;
  minOrderValue: Kobo;
}

export interface PricedLine {
  unitPrice: Kobo;
  quantity: number;
}

export interface Totals {
  subtotal: Kobo;
  discount: Kobo;
  deliveryFee: Kobo;
  total: Kobo;
  /** Set when a coupon was supplied but could not be applied. */
  couponError: string | null;
}

export function lineTotal(line: PricedLine): Kobo {
  return line.unitPrice * line.quantity;
}

export function subtotalOf(lines: PricedLine[]): Kobo {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}

export function couponDiscount(subtotal: Kobo, coupon: CouponRule): { discount: Kobo; error: string | null } {
  if (subtotal < coupon.minOrderValue) {
    return { discount: 0, error: "below_minimum" };
  }
  const raw =
    coupon.discountType === "percentage" ? Math.round((subtotal * coupon.discountValue) / 100) : coupon.discountValue;
  return { discount: Math.min(raw, subtotal), error: null };
}

/**
 * The single source of truth for order maths. The storefront uses it to show
 * the cart and checkout summary; the API uses it again when it creates the
 * order, so the shopper is never charged a figure they did not see.
 */
export function computeTotals(input: { lines: PricedLine[]; coupon?: CouponRule | null; deliveryFee?: Kobo }): Totals {
  const subtotal = subtotalOf(input.lines);
  const deliveryFee = input.deliveryFee ?? 0;
  let discount = 0;
  let couponError: string | null = null;
  if (input.coupon) {
    const result = couponDiscount(subtotal, input.coupon);
    discount = result.discount;
    couponError = result.error;
  }
  return {
    subtotal,
    discount,
    deliveryFee,
    total: subtotal - discount + deliveryFee,
    couponError,
  };
}
