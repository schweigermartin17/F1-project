"use client";

import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";

import styles from "./ui.module.css";

/** Content whose height animates when it opens or closes. Closed content is not in the DOM. */
export function Collapse({ open, children }: { open: boolean; children: ReactNode }): ReactNode {
  return (
    <AnimatePresence initial={false}>
      {open ? (
        <motion.div
          className={styles.collapse}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        >
          {children}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
