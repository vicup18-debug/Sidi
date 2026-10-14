import type {
  ActiveOrderDto,
  CategoryDto,
  CreateOrderRequest,
  HomeFeedDto,
  OrderDto,
  PaymentStatusDto,
  ProductDetailDto,
  ProductPage,
  ProductSort,
  QuoteDto,
  QuoteRequest,
  SavedAddressDto,
  ShopperDto,
  TrackedOrderDto,
} from "@sidi/shared";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1").replace(/\/$/, "");

/** TEMPORARY until SMS-code login: see .env.example. */
const DEMO_SHOPPER_PHONE = process.env.NEXT_PUBLIC_DEMO_SHOPPER_PHONE?.trim() || null;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  if (DEMO_SHOPPER_PHONE) headers.set("x-shopper-phone", DEMO_SHOPPER_PHONE);
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { cache: "no-store", ...init, headers });
  } catch {
    throw new ApiError("We can't reach the store right now. Check your connection and try again.", 0, null);
  }
  const text = await response.text();
  const body: unknown = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const raw = body && typeof body === "object" && "message" in body ? body.message : null;
    const message = typeof raw === "string" && raw ? raw : "Something went wrong. Please try again.";
    throw new ApiError(message, response.status, body);
  }
  return body as T;
}

export interface ProductFilters {
  category?: string;
  deals?: boolean;
  inStock?: boolean;
  q?: string;
  sort?: ProductSort;
  cursor?: string | null;
  limit?: number;
  minPrice?: number;
  maxPrice?: number;
  ids?: string[];
}

export function productQueryString(filters: ProductFilters): string {
  const params = new URLSearchParams();
  if (filters.category) params.set("category", filters.category);
  if (filters.deals) params.set("deals", "true");
  if (filters.inStock) params.set("inStock", "true");
  if (filters.q) params.set("q", filters.q);
  if (filters.sort) params.set("sort", filters.sort);
  if (filters.cursor) params.set("cursor", filters.cursor);
  if (filters.minPrice !== undefined) params.set("minPrice", String(filters.minPrice));
  if (filters.maxPrice !== undefined) params.set("maxPrice", String(filters.maxPrice));
  if (filters.ids) params.set("ids", filters.ids.join(","));
  params.set("limit", String(filters.limit ?? 15));
  return params.toString();
}

export const storeApi = {
  categories: () => api<CategoryDto[]>("/categories"),
  category: (slug: string) => api<CategoryDto>(`/categories/${encodeURIComponent(slug)}`),
  products: (filters: ProductFilters) => api<ProductPage>(`/products?${productQueryString(filters)}`),
  product: (slug: string) => api<ProductDetailDto>(`/products/${encodeURIComponent(slug)}`),
  home: () => api<HomeFeedDto>("/home"),
  me: () => api<{ shopper: ShopperDto | null }>("/me"),
  addresses: () => api<SavedAddressDto[]>("/me/addresses"),
  activeOrder: () => api<{ order: ActiveOrderDto | null }>("/me/active-order"),
  order: (orderNumber: string) => api<TrackedOrderDto>(`/me/orders/${encodeURIComponent(orderNumber)}`),
  areas: () => api<{ city: string; areas: string[] }[]>("/areas"),
  quote: (request: QuoteRequest) =>
    api<QuoteDto & { couponMessage: string | null }>("/checkout/quote", {
      method: "POST",
      body: JSON.stringify(request),
    }),
  createOrder: (request: CreateOrderRequest & { addressId?: string }) =>
    api<OrderDto>("/orders", { method: "POST", body: JSON.stringify(request) }),
  payment: (reference: string) => api<PaymentStatusDto>(`/payments/${encodeURIComponent(reference)}`),
  retryPayment: (reference: string) =>
    api<{ paymentUrl: string; paymentReference: string }>(`/payments/${encodeURIComponent(reference)}/retry`, {
      method: "POST",
    }),
};

/** Server components: returns null instead of throwing, so one failed section doesn't break the page. */
export async function safely<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (error) {
    console.error("[api]", error instanceof Error ? error.message : error);
    return null;
  }
}
