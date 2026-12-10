"use client";

import { motion, type MotionStyle } from "motion/react";
import type { ReactNode } from "react";

/** An SVG path that is drawn from its start when it enters the view, once. */
export function DrawPath({
  d,
  className,
  style,
  duration = 1.6,
  delay = 0,
}: {
  d: string;
  className?: string | undefined;
  style?: MotionStyle | undefined;
  duration?: number;
  delay?: number;
}): ReactNode {
  return (
    <motion.path
      data-motion
      d={d}
      className={className}
      {...(style ? { style } : {})}
      initial={{ pathLength: 0 }}
      whileInView={{ pathLength: 1 }}
      viewport={{ once: true }}
      transition={{ duration, delay, ease: [0.65, 0, 0.35, 1] }}
    />
  );
}
