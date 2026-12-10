"use client";

import { type ReactNode, useEffect, useState } from "react";

import { remaining } from "../lib/remaining";
import styles from "./hub.module.css";

/**
 * The next event of any sport with the time left until it (spec 029). The server prints day and
 * time; the remaining time appears after mount, so server and client markup agree.
 */
export function NextUp({
  startsAt,
  allDay,
  title,
  sport,
  sportName,
  when,
}: {
  startsAt: string;
  allDay: boolean;
  title: string;
  sport: string;
  sportName: string;
  /** Day and time as text, e.g. "Fr., 11. Dez., 02:15 Uhr". */
  when: string;
}): ReactNode {
  const [left, setLeft] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (allDay) return;
    const tick = (): void => setLeft(remaining(Date.parse(startsAt) - Date.now()));
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [startsAt, allDay]);

  return (
    <a className={styles.nextUp} href={`/${sport}`} data-sport={sport}>
      <span className={styles.nextUpLabel}>
        <span className={styles.pulse} aria-hidden />
        Als Nächstes · {sportName}
      </span>
      <b className={styles.nextUpTitle}>{title}</b>
      <span className={styles.nextUpWhen}>
        {left !== undefined && !allDay ? <b>{left ?? "hat begonnen"}</b> : null}
        <span>{when}</span>
      </span>
    </a>
  );
}
