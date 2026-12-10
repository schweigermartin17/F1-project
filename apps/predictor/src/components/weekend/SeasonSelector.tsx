"use client";

import { seasonQuery } from "@f1/shared";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import styles from "../hub.module.css";

/**
 * Season picker (spec 021). Picking one navigates to `/?season=YYYY`: the round is dropped on purpose, because
 * round numbers mean a different race in every season. With a single selectable season there is nothing to
 * pick, and nothing is rendered.
 */
export function SeasonSelector({
  season,
  seasons,
}: {
  season: number;
  seasons: number[];
}): ReactNode {
  const router = useRouter();
  if (seasons.length < 2) return null;

  return (
    <label className={styles.roundSelector}>
      <span className={styles.groupLabel}>Saison</span>
      <select
        className={styles.select}
        aria-label="Saison wählen"
        value={String(season)}
        onChange={(e) => router.push(`/${seasonQuery(Number(e.target.value))}`)}
      >
        {seasons.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
    </label>
  );
}
