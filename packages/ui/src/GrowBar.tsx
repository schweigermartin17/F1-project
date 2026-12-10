"use client";

import { motion, type MotionStyle } from "motion/react";
import type { ReactNode } from "react";

/**
 * A bar that grows from the left to its width when it enters the view, once. `data-motion` lets
 * the layouts' `<noscript>` rule show it at full size when scripts are off.
 */
export function GrowBar({
  className,
  style,
  delay = 0,
}: {
  className?: string | undefined;
  style?: MotionStyle | undefined;
  /** Seconds to wait, for bars that follow one another. */
  delay?: number;
}): ReactNode {
  return (
    <motion.span
      data-motion
      className={className}
      style={{ ...style, transformOrigin: "0 50%" }}
      initial={{ scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 0.7, delay, ease: [0.16, 1, 0.3, 1] }}
      aria-hidden
    />
  );
}
