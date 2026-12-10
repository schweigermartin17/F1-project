"use client";

import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import type { ReactNode } from "react";

import styles from "./ui.module.css";

/** A kerb-striped line along the top edge that follows the scroll position. Decorative. */
export function ScrollProgress(): ReactNode {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 160, damping: 30, restDelta: 0.001 });
  const reduced = useReducedMotion();
  if (reduced) return null;
  return <motion.div className={styles.progress} style={{ scaleX }} aria-hidden />;
}
