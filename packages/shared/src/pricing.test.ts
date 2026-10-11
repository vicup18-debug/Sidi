import { test } from "node:test";
import assert from "node:assert/strict";
import { computeTotals, discountPercent, formatNaira, nairaToKobo, deliveryFeeForDistance } from "./index";

const naira = (n: number) => nairaToKobo(n);

// The order shown on the checkout screens in the Figma file.
const designCart = [
  { unitPrice: naira(3240), quantity: 2 }, // Green apples
  { unitPrice: naira(3500), quantity: 1 }, // Ceramic mug
  { unitPrice: naira(2500), quantity: 1 }, // Mixed vegetables
  { unitPrice: naira(7800), quantity: 1 }, // Vitamin D3 supplement
];

const SIDI10 = {
  code: "SIDI10",
  discountType: "percentage" as const,
  discountValue: 10,
  minOrderValue: naira(10_000),
};

test("checkout totals match the design", () => {
  const totals = computeTotals({ lines: designCart, coupon: SIDI10, deliveryFee: naira(1200) });
  assert.equal(formatNaira(totals.subtotal), "₦20,280");
  assert.equal(formatNaira(-totals.discount), "−₦2,028");
  assert.equal(formatNaira(totals.deliveryFee), "₦1,200");
  assert.equal(formatNaira(totals.total), "₦19,452");
});

test("cart estimated total (no delivery yet) matches the cart panel", () => {
  const totals = computeTotals({ lines: designCart, coupon: SIDI10 });
  assert.equal(formatNaira(totals.total), "₦18,252");
});

test("coupon below its minimum order is rejected, not applied", () => {
  const totals = computeTotals({ lines: [{ unitPrice: naira(3200), quantity: 1 }], coupon: SIDI10 });
  assert.equal(totals.discount, 0);
  assert.equal(totals.couponError, "below_minimum");
});

test("fixed-amount coupon never exceeds the subtotal", () => {
  const totals = computeTotals({
    lines: [{ unitPrice: naira(500), quantity: 1 }],
    coupon: { code: "X", discountType: "fixed_amount", discountValue: naira(1000), minOrderValue: 0 },
  });
  assert.equal(totals.total, 0);
});

test("offer badge percentages match the design", () => {
  assert.equal(discountPercent(naira(3240), naira(3600)), 10);
  assert.equal(discountPercent(naira(3570), naira(4200)), 15);
  assert.equal(discountPercent(naira(9200), naira(11500)), 20);
  assert.equal(discountPercent(naira(3200), null), null);
});

test("delivery at 4.2km costs ₦1,200, as in the design", () => {
  assert.equal(formatNaira(deliveryFeeForDistance(4.2)), "₦1,200");
});
