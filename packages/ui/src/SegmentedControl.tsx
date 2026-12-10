"use client";

import { motion } from "motion/react";
import { type ReactNode, useId } from "react";

import styles from "./ui.module.css";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

/**
 * A row of options with a marker that slides to the chosen one. Buttons with `aria-pressed`, so
 * it reads as a set of toggles; `label` names the group.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string | undefined;
}): ReactNode {
  const markerId = useId();
  return (
    <div
      className={className ? `${styles.segmented} ${className}` : styles.segmented}
      role="group"
      aria-label={label}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            className={active ? `${styles.segment} ${styles.segmentActive}` : styles.segment}
            aria-pressed={active}
            onClick={() => onChange(o.value)}
          >
            {active ? (
              <motion.span
                layoutId={markerId}
                className={styles.segmentMarker}
                transition={{ type: "spring", stiffness: 520, damping: 40 }}
              />
            ) : null}
            <span className={styles.segmentLabel}>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
