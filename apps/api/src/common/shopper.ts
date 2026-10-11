import { createParamDecorator, type ExecutionContext } from "@nestjs/common";

/**
 * TEMPORARY until SMS-code login is built: the storefront identifies the shopper
 * by phone in the `x-shopper-phone` header. Read-only endpoints (home feed, saved
 * addresses, active order) use it to personalise. Replace with the JWT user once
 * auth lands, and never use it to authorise anything that changes data.
 */
export const ShopperPhone = createParamDecorator((_data: unknown, ctx: ExecutionContext): string | null => {
  const request = ctx.switchToHttp().getRequest<{ headers: Record<string, string | string[] | undefined> }>();
  const raw = request.headers["x-shopper-phone"];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value ? normalisePhone(value) : null;
});

/** Stores Nigerian numbers in one form: +2348031234567. */
export function normalisePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("234") && digits.length === 13) return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 11) return `+234${digits.slice(1)}`;
  if (digits.length === 10) return `+234${digits}`;
  return null;
}
