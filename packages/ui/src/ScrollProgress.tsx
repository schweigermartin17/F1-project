"use client";

import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import type { ReactNode } from "react";

import styles from "./ui.module.css";

/** A kerb-striped line along the top edge that follows the scroll position. Decorative. */
export function ScrollProgress(): ReactNode {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 160, damping: 30, restDelta: 0.001 });
  // Nothing to show at the very top: a sliver of kerb in the corner reads as a glitch.
  const opacity = useTransform(scrollYProgress, [0, 0.02], [0, 1]);
  const reduced = useReducedMotion();
  if (reduced) return null;
  return <motion.div className={styles.progress} style={{ scaleX, opacity }} aria-hidden />;
}
