"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { type ReactNode, useEffect, useRef } from "react";

export interface CountUpProps {
  value: number;
  /** Digits after the decimal separator. */
  decimals?: number;
  /** Seconds the count takes. */
  duration?: number;
  className?: string | undefined;
}

function format(n: number, decimals: number): string {
  return n.toLocaleString("de-DE", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * A figure that counts up to its value when it enters the view, once. The markup always holds the
 * final value, so the page is complete without JavaScript; the count only replaces the text while
 * it runs. Use tabular figures on the parent so the width does not jitter.
 */
export function CountUp({
  value,
  decimals = 0,
  duration = 0.9,
  className,
}: CountUpProps): ReactNode {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || !inView || reduced) return;
    const controls = animate(0, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        el.textContent = format(v, decimals);
      },
    });
    return () => {
      controls.stop();
      el.textContent = format(value, decimals);
    };
  }, [inView, reduced, value, decimals, duration]);

  return (
    <span ref={ref} className={className}>
      {format(value, decimals)}
    </span>
  );
}
