import { Check } from "lucide-react";
import { DELIVERY_STEPS, PICKUP_STEPS, type ActiveOrderDto } from "@sidi/shared";
import { cx } from "@sidi/ui";
import styles from "./Tracker.module.css";

/** Vertical delivery or pickup tracker, built from the "Tracker step" component. */
export function Tracker({ order }: { order: ActiveOrderDto }) {
  const steps = order.fulfillmentType === "delivery" ? DELIVERY_STEPS : PICKUP_STEPS;
  const finished = order.status === "delivered";
  return (
    <ol className={styles.steps}>
      {steps.map((label, index) => {
        const state =
          finished || index < order.currentStep ? "done" : index === order.currentStep ? "current" : "upcoming";
        return (
          <li
            key={label}
            className={cx(styles.step, state === "done" && styles.done, state === "current" && styles.current)}
            aria-current={state === "current" ? "step" : undefined}
          >
            <span className={styles.rail} aria-hidden>
              <span className={styles.dot}>{state === "done" && <Check strokeWidth={3} />}</span>
              <span className={styles.line} />
            </span>
            <span className={styles.text}>
              <span className={styles.label}>
                {label}
                {state === "done" && <span className="visually-hidden"> (done)</span>}
              </span>
              {state === "current" && <span className={styles.detail}>{order.detail}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
