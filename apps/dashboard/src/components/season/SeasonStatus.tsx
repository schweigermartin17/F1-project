import { seasonQuery } from "@f1/shared";
import Link from "next/link";
import type { ReactNode } from "react";

import type { SeasonStatus } from "../../lib/season";
import styles from "./season.module.css";
import { NextRaceHero } from "./SeasonWidgets";

/**
 * Where the season stands (spec 021): the next race; in the winter break the first race of the announced
 * season; or one plain sentence when there is nothing to count down to. Never an empty gap.
 */
export function SeasonStatusBlock({ status }: { status: SeasonStatus | null }): ReactNode {
  if (!status) return null;

  if (status.kind === "next-race") return <NextRaceHero race={status.race} />;

  if (status.kind === "next-season") {
    const calendar = (
      <Link href={`/${seasonQuery(status.season)}#saison`}>Kalender {status.season} ansehen</Link>
    );
    if (!status.opener) {
      return (
        <p className={styles.status}>
          Die Saison {status.season} ist angekündigt, ihr Kalender steht noch aus. Bis zum ersten
          Rennen zeigt diese Seite die abgeschlossene Saison {status.showing}.
        </p>
      );
    }
    return (
      <NextRaceHero race={status.opener} kicker={`Saisonstart ${status.season}`}>
        <p className={styles.heroNote}>
          Bis dahin zeigt diese Seite die abgeschlossene Saison {status.showing} mit Endstand und
          allen Rennanalysen. {calendar}
        </p>
      </NextRaceHero>
    );
  }

  if (status.kind === "finished") {
    return (
      <p className={styles.status}>
        Die Saison {status.season} ist beendet: Unten stehen der Endstand und jedes Rennen mit
        Ergebnis und Analyse. Der Kalender für {status.season + 1} ist noch nicht veröffentlicht;
        sobald er da ist, steht hier das erste Rennen.
      </p>
    );
  }

  return (
    <p className={styles.status}>
      Du siehst die abgeschlossene Saison {status.season}.{" "}
      <Link href="/#saison">Zur Saison {status.defaultSeason}</Link>
    </p>
  );
}
