import type { Kobo } from "./money";

/** Shapes returned by the API at /api/v1. Prices are always kobo. */

export interface CategoryDto {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
}

export interface ProductDto {
  id: string;
  slug: string;
  name: string;
  /** Short line under the name, e.g. "Pack of 4" or "Approx. 1kg, priced by weight". */
  unitLabel: string;
  imageUrl: string | null;
  categorySlug: string;
  /** The variant a quick "add" puts in the cart. */
  variantId: string;
  price: Kobo;
  /** Set when the item is on offer; the card shows it struck through. */
  compareAtPrice: Kobo | null;
  soldByWeight: boolean;
  inStock: boolean;
}

export interface ProductPage {
  items: ProductDto[];
  total: number;
  nextCursor: string | null;
}

export type ProductSort = "featured" | "biggest_discount" | "price_asc" | "price_desc";

export interface HomeSectionDto {
  key: "buy_again" | "deals" | "popular";
  title: string;
  linkLabel: string;
  linkHref: string;
  products: ProductDto[];
}

export interface HomeFeedDto {
  sections: HomeSectionDto[];
}

export interface BranchDto {
  id: string;
  name: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
}

export interface CouponDto {
  code: string;
  description: string | null;
  discountType: "percentage" | "fixed_amount";
  discountValue: number;
  minOrderValue: Kobo;
}

export type FulfillmentType = "delivery" | "pickup";

export type PaymentMethod = "card" | "bank_transfer" | "mobile_money";

export type OrderStatus = "pending_payment" | "paid" | "packed" | "dispatched" | "delivered" | "cancelled" | "failed";

export interface AddressInput {
  label: string;
  name?: string;
  fullName: string;
  phone: string;
  line1: string;
  area: string;
  city: string;
  state: string;
  landmark?: string;
  latitude?: number;
  longitude?: number;
  isDefault?: boolean;
}

export interface QuoteRequest {
  branchId?: string;
  fulfillmentType: FulfillmentType;
  lines: { variantId: string; quantity: number }[];
  couponCode?: string;
  address?: Pick<AddressInput, "latitude" | "longitude" | "area" | "city">;
}

export interface QuoteLineDto {
  variantId: string;
  name: string;
  unitLabel: string;
  imageUrl: string | null;
  quantity: number;
  unitPrice: Kobo;
  lineTotal: Kobo;
  available: boolean;
}

export interface QuoteDto {
  branchId: string;
  lines: QuoteLineDto[];
  subtotal: Kobo;
  discount: Kobo;
  deliveryFee: Kobo;
  total: Kobo;
  distanceKm: number | null;
  coupon: CouponDto | null;
  couponError: string | null;
}

export interface CreateOrderRequest extends QuoteRequest {
  address?: AddressInput;
  note?: string;
  paymentMethod: PaymentMethod;
  customer: { fullName: string; phone: string; email?: string };
}

export interface ShopperDto {
  id: string;
  fullName: string;
  firstName: string;
  phone: string | null;
  initials: string;
  defaultAddressLabel: string | null;
  defaultAddressArea: string | null;
}

export interface SavedAddressDto {
  id: string;
  label: string;
  name: string | null;
  fullName: string;
  phone: string;
  line1: string;
  area: string | null;
  city: string;
  state: string;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
}

/** The six steps of the delivery tracker; pickup orders use the first three plus "Ready for pickup". */
export const DELIVERY_STEPS = [
  "Order placed",
  "Payment confirmed",
  "Packed",
  "Handed to rider",
  "On the way",
  "Delivered",
] as const;

export interface ActiveOrderDto {
  orderNumber: string;
  fulfillmentType: FulfillmentType;
  status: OrderStatus;
  headline: string;
  detail: string;
  /** Index into the tracker steps of the step currently in progress. */
  currentStep: number;
  totalSteps: number;
}

export interface TrackedOrderDto extends ActiveOrderDto {
  placedAt: string;
  total: Kobo;
  items: { name: string; quantity: number; lineTotal: Kobo }[];
  /** Latest payment attempt, for a "Pay now" link while the order awaits payment. */
  paymentReference: string | null;
}

/** Tracker step labels for pickup orders (delivery uses DELIVERY_STEPS). */
export const PICKUP_STEPS = ["Order placed", "Payment confirmed", "Packed", "Ready for pickup"] as const;

export interface OrderDto {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  fulfillmentType: FulfillmentType;
  total: Kobo;
  createdAt: string;
  /** Paystack's checkout page. Null when payments aren't switched on, or the page couldn't be opened. */
  paymentUrl: string | null;
  /** The payment attempt's reference; set whenever payments are switched on, even if opening the page failed. */
  paymentReference: string | null;
}

/**
 * Outcome of a payment attempt as the shopper sees it:
 * paid (order confirmed), pending (still waiting on the bank), unpaid (not completed, can try again).
 */
export type PaymentOutcome = "paid" | "pending" | "unpaid";

export interface PaymentStatusDto {
  reference: string;
  orderNumber: string;
  outcome: PaymentOutcome;
  total: Kobo;
  /** False once the order is paid by another attempt, cancelled, or otherwise can't be paid. */
  canRetry: boolean;
}

export interface ProductVariantDetailDto {
  id: string;
  variantName: string;
  price: Kobo;
  compareAtPrice: Kobo | null;
  isDefault: boolean;
  inStock: boolean;
}

export interface ProductDetailDto {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  brand: string | null;
  imageUrl: string | null;
  categorySlug: string;
  categoryName: string;
  soldByWeight: boolean;
  variants: ProductVariantDetailDto[];
  /** The default/first variant for quick-add. */
  defaultVariant: ProductVariantDetailDto;
  related: ProductDto[];
}
