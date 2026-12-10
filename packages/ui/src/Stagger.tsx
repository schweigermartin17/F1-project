"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

/**
 * Children that enter one after another when the group comes into view, once: the way a timing
 * tower fills row by row. Wrap each child in `StaggerItem`.
 */
export function Stagger({
  children,
  className,
  step = 0.045,
  delay = 0,
}: {
  children: ReactNode;
  className?: string | undefined;
  /** Seconds between two children. */
  step?: number;
  delay?: number;
}): ReactNode {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, margin: "0px 0px -5% 0px" }}
      variants={{
        hidden: {},
        shown: { transition: { staggerChildren: step, delayChildren: delay } },
      }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
  from = "left",
}: {
  children: ReactNode;
  className?: string | undefined;
  /** Where the child comes from. */
  from?: "left" | "below";
}): ReactNode {
  const offset = from === "left" ? { x: -16 } : { y: 14 };
  return (
    <motion.div
      data-motion
      className={className}
      variants={{
        hidden: { opacity: 0, ...offset },
        shown: {
          opacity: 1,
          x: 0,
          y: 0,
          transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] },
        },
      }}
    >
      {children}
    </motion.div>
  );
}
