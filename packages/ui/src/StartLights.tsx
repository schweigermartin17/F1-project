"use client";

import { motion, useReducedMotion } from "motion/react";
import { type ReactNode, useEffect, useState } from "react";

import styles from "./ui.module.css";

const LIGHTS = [0, 1, 2, 3, 4];
/** Seconds between two lights coming on. */
const STEP = 0.22;
/** Seconds all five stay lit before they go out. */
const HOLD = 0.45;
const SESSION_KEY = "f1-lights-played";

/** When the lights go out, in seconds after the sequence starts. */
export const LIGHTS_OUT_AT = LIGHTS.length * STEP + HOLD;

/**
 * The start lights: five come on one by one, then all go out. Plays once per browser session, so
 * stepping through rounds does not replay it; afterwards, and with reduced motion, the lights
 * simply stay off. Decorative, hidden from assistive technology.
 */
export function StartLights({ className }: { className?: string | undefined }): ReactNode {
  const reduced = useReducedMotion();
  const [play, setPlay] = useState(false);

  useEffect(() => {
    if (reduced) return;
    try {
      if (window.sessionStorage.getItem(SESSION_KEY)) return;
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // Storage can be unavailable (private mode); then the sequence plays on every load.
    }
    setPlay(true);
  }, [reduced]);

  return (
    <span className={className ? `${styles.lights} ${className}` : styles.lights} aria-hidden>
      {LIGHTS.map((i) => (
        <motion.span
          key={i}
          className={styles.light}
          animate={
            play
              ? {
                  backgroundColor: ["#2e353c", "#e5231b", "#e5231b", "#2e353c"],
                  boxShadow: [
                    "0 0 0 0 rgb(229 35 27 / 0)",
                    "0 0 10px 1px rgb(229 35 27 / 0.8)",
                    "0 0 10px 1px rgb(229 35 27 / 0.8)",
                    "0 0 0 0 rgb(229 35 27 / 0)",
                  ],
                }
              : false
          }
          transition={{
            duration: LIGHTS_OUT_AT + 0.12,
            // On at its own step, held, and all five off together at the end.
            times: [
              (i * STEP) / (LIGHTS_OUT_AT + 0.12),
              (i * STEP + 0.04) / (LIGHTS_OUT_AT + 0.12),
              LIGHTS_OUT_AT / (LIGHTS_OUT_AT + 0.12),
              1,
            ],
            ease: "linear",
          }}
        />
      ))}
    </span>
  );
}
