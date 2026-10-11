import type { ReactNode } from "react";
import { CloudOff } from "lucide-react";
import styles from "./EmptyState.module.css";

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={styles.empty}>
      <span className={styles.icon}>{icon}</span>
      <h2 className={styles.title}>{title}</h2>
      {children && <p className={styles.text}>{children}</p>}
      {action}
    </div>
  );
}

/** Shown when the API can't be reached, so a server hiccup never looks like an empty store. */
export function StoreUnavailable() {
  return (
    <EmptyState icon={<CloudOff aria-hidden strokeWidth={2} />} title="We can't load the store right now">
      Please refresh in a moment. If it keeps happening, call us and we'll take your order by phone.
    </EmptyState>
  );
}
