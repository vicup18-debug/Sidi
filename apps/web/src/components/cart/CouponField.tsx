"use client";

import { useState, type FormEvent } from "react";
import { formatNaira } from "@sidi/shared";
import { AlertCircle, CircleCheck, Tag } from "lucide-react";
import type { CouponDto } from "@sidi/shared";
import { cx } from "@sidi/ui";
import { api, ApiError } from "@/lib/api";
import { useCart } from "@/lib/cart";
import styles from "./CouponField.module.css";

export function couponLabel(coupon: { code: string; discountType: string; discountValue: number }): string {
  return coupon.discountType === "percentage"
    ? `${coupon.code} applied, ${coupon.discountValue}% off`
    : `${coupon.code} applied`;
}

/**
 * Applies a promo code to the cart. The server re-checks it at checkout.
 * layout "page" is the cart page's version of the Applied state: "Remove" beside the
 * green box and "You saved ₦2,028 on this order" under it.
 */
export function CouponField({ layout = "panel" }: { layout?: "panel" | "page" }) {
  const cart = useCart();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (cart.coupon && layout === "page") {
    const belowMinimum = cart.totals.couponError === "below_minimum";
    return (
      <div className={styles.form}>
        <div className={styles.appliedRow}>
          <div className={cx(styles.applied, styles.appliedLarge)} role="status">
            <CircleCheck aria-hidden strokeWidth={2} />
            <span>{cart.coupon.code} applied</span>
          </div>
          <button type="button" className={styles.removeLarge} onClick={() => cart.setCoupon(null)}>
            Remove
          </button>
        </div>
        {belowMinimum ? (
          <p className={styles.error}>
            <AlertCircle aria-hidden strokeWidth={2} />
            Add a little more: this code needs an order above {formatNaira(cart.coupon.minOrderValue)}.
          </p>
        ) : (
          <p className={styles.saved}>You saved {formatNaira(cart.totals.discount)} on this order</p>
        )}
      </div>
    );
  }

  if (cart.coupon) {
    const belowMinimum = cart.totals.couponError === "below_minimum";
    return (
      <div className={styles.form}>
        <div className={styles.applied} role="status">
          <CircleCheck aria-hidden strokeWidth={2} />
          <span>{couponLabel(cart.coupon)}</span>
          <button type="button" className={styles.remove} onClick={() => cart.setCoupon(null)}>
            Remove
          </button>
        </div>
        {belowMinimum && (
          <p className={styles.error}>
            <AlertCircle aria-hidden strokeWidth={2} />
            Add a little more: this code needs an order above the minimum.
          </p>
        )}
      </div>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    try {
      const coupon = await api<CouponDto>(`/promotions/${encodeURIComponent(trimmed)}`);
      cart.setCoupon({
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        minOrderValue: coupon.minOrderValue,
      });
      setCode("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "We couldn't check that code. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className={cx(styles.form, error && styles.invalid)} onSubmit={submit}>
      <label htmlFor="promo-code" className="visually-hidden">
        Promo code
      </label>
      <div className={styles.control}>
        <Tag aria-hidden strokeWidth={2} />
        <input
          id="promo-code"
          className={styles.input}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="Promo code"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "promo-error" : undefined}
        />
        <button type="submit" className={styles.apply} disabled={busy || !code.trim()}>
          {busy ? "Checking…" : "Apply"}
        </button>
      </div>
      {error && (
        <p id="promo-error" className={styles.error} role="alert">
          <AlertCircle aria-hidden strokeWidth={2} />
          {error}
        </p>
      )}
    </form>
  );
}
