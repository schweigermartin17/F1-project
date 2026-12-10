"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/** Makes every animation below respect the system's reduced-motion setting. */
export function MotionRoot({ children }: { children: ReactNode }): ReactNode {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/**
 * Elements that start hidden carry `data-motion`. Without JavaScript nothing would ever reveal
 * them, so layouts put this rule inside `<noscript>`.
 */
export const NOSCRIPT_MOTION_CSS =
  "[data-motion]{opacity:1!important;transform:none!important;stroke-dasharray:none!important;stroke-dashoffset:0!important}";
