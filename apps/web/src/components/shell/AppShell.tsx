"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { CategoryDto, ShopperDto } from "@sidi/shared";
import { cx } from "@sidi/ui";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { Footer } from "./Footer";
import { CartDrawer } from "../cart/CartDrawer";
import styles from "./Shell.module.css";

interface ShellContextValue {
  shopper: ShopperDto | null;
  activeOrderCount: number;
}

const ShellContext = createContext<ShellContextValue>({ shopper: null, activeOrderCount: 0 });
export const useShell = () => useContext(ShellContext);

/** Sidebar + top bar + footer from the Figma Home frame, shared by every shopping page. */
export function AppShell({
  categories,
  shopper,
  activeOrderCount,
  children,
}: {
  categories: CategoryDto[];
  shopper: ShopperDto | null;
  activeOrderCount: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => setMobileOpen(false), [pathname]);

  const toggleMenu = () => {
    if (window.matchMedia("(max-width: 1023px)").matches) setMobileOpen((open) => !open);
    else setCollapsed((value) => !value);
  };

  return (
    <ShellContext.Provider value={{ shopper, activeOrderCount }}>
      <div className={cx(styles.app, collapsed && styles.collapsed, mobileOpen && styles.sidebarOpen)}>
        <Sidebar categories={categories} activeOrderCount={activeOrderCount} />
        <div className={styles.backdrop} onClick={() => setMobileOpen(false)} aria-hidden />
        <div className={styles.main}>
          <TopBar shopper={shopper} onToggleMenu={toggleMenu} menuExpanded={mobileOpen || !collapsed} />
          <main id="main" className={styles.content}>
            {children}
          </main>
        </div>
      </div>
      <Footer />
      <CartDrawer />
    </ShellContext.Provider>
  );
}
