'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Package, ShoppingBag, Tag, Warehouse } from 'lucide-react';
import styles from './AdminShell.module.css';

const NAV = [
  { href: '/orders', label: 'Orders', Icon: ShoppingBag },
  { href: '/catalogue', label: 'Catalogue', Icon: Package },
  { href: '/inventory', label: 'Inventory', Icon: Warehouse },
  { href: '/promotions', label: 'Promotions', Icon: Tag },
] as const;

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isActive = (href: string) => pathname.startsWith(href);
  return (
    <div className={styles.app}>
      <nav className={styles.sidebar} aria-label="Admin">
        <div className={styles.logoArea}>
          <span className={styles.logo}>Sidi &amp; Sons</span>
          <span className={styles.logoSub}>Admin</span>
        </div>
        {NAV.map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            className={`${styles.navItem} ${isActive(href) ? styles.navItemActive : ''}`}
            aria-current={isActive(href) ? 'page' : undefined}
          >
            <Icon aria-hidden strokeWidth={2} size={18} />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
      <main className={styles.main}>{children}</main>
    </div>
  );
}
