"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ChevronDown, MapPin, Menu, Search, ShoppingCart, User } from "lucide-react";
import type { ShopperDto } from "@sidi/shared";
import { cx } from "@sidi/ui";
import { useCart } from "@/lib/cart";
import styles from "./Shell.module.css";

export function TopBar({
  shopper,
  onToggleMenu,
  menuExpanded,
}: {
  shopper: ShopperDto | null;
  onToggleMenu: () => void;
  menuExpanded: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const cart = useCart();

  useEffect(() => setQuery(searchParams.get("q") ?? ""), [searchParams]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const q = query.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  };

  const deliverTo =
    shopper?.defaultAddressLabel && shopper.defaultAddressArea
      ? `${shopper.defaultAddressLabel}, ${shopper.defaultAddressArea}`
      : "Set your address";
  const count = cart.ready ? cart.itemCount : 0;

  return (
    <header className={styles.topBar}>
      <button
        type="button"
        className={styles.iconButton}
        onClick={onToggleMenu}
        aria-label="Menu"
        aria-expanded={menuExpanded}
      >
        <Menu aria-hidden strokeWidth={2} />
      </button>

      <form role="search" className={styles.search} onSubmit={submit}>
        <Search aria-hidden strokeWidth={2} />
        <label htmlFor="site-search" className="visually-hidden">
          Search products
        </label>
        <input
          id="site-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search rice, oil, tomatoes and more"
          autoComplete="off"
          enterKeyHint="search"
        />
      </form>

      <Link
        href="/checkout"
        prefetch={false}
        className={styles.deliverTo}
        aria-label={`Deliver to ${deliverTo}. Change`}
      >
        <span className={styles.pinCircle}>
          <MapPin aria-hidden strokeWidth={2} />
        </span>
        <span className={styles.deliverText}>
          <span className={styles.deliverLabel}>Deliver to</span>
          <span className={styles.deliverValue}>{deliverTo}</span>
        </span>
        <ChevronDown className={styles.chevron} aria-hidden strokeWidth={2} />
      </Link>

      <button
        type="button"
        className={cx(styles.iconButton, styles.cartButton)}
        onClick={cart.open}
        aria-label={count > 0 ? `Cart, ${count} items` : "Cart, empty"}
        aria-haspopup="dialog"
      >
        <ShoppingCart aria-hidden strokeWidth={2} />
        {count > 0 && (
          <span className={styles.cartCount} aria-hidden>
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      <Link
        href="/account"
        prefetch={false}
        className={styles.account}
        aria-label={shopper ? `Account, ${shopper.fullName}` : "Sign in"}
      >
        <span className={styles.avatar}>{shopper ? shopper.initials : <User size={18} aria-hidden />}</span>
        <ChevronDown className={styles.chevron} aria-hidden strokeWidth={2} />
      </Link>
    </header>
  );
}
