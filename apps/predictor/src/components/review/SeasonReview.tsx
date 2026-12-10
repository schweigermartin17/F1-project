import { driverTeamColor } from "@f1/shared";
import { CountUp, GrowBar, StartLights } from "@f1/ui";
import type { ReactNode } from "react";

import { formatRounds, type SeasonReview as Review, type Tally } from "../../lib/season-review";
import type { DriverStanding } from "../../lib/standings-api";
import styles from "./review.module.css";

export interface SeasonReviewProps {
  review: Review;
  standings: DriverStanding[] | null;
  /** Season value race links must carry, null for the default season (spec 020). */
  season?: string | null;
  /** Where the race view lives, for the jump link. */
  raceHref?: string;
}

/**
 * What the page leads with once the last race is over (spec 013): the champion, the race winners, and the
 * model against the grid baseline. Counts are shown as "hits of places" rather than percentages, because the
 * model was only evaluated in a handful of races and a percentage would suggest more than that.
 */
export function SeasonReview({
  review,
  standings,
  season = null,
  raceHref = "/",
}: SeasonReviewProps): ReactNode {
  const champion = standings?.[0] ?? null;
  const second = standings?.[1] ?? null;
  const gap = champion && second ? Number(champion.points) - Number(second.points) : null;
  const mostWins = review.winners[0]?.wins ?? 1;

  return (
    <section className={`card ${styles.review}`} aria-labelledby="rueckblick">
      <header className={styles.head}>
        <StartLights className={styles.lights} />
        <h1 id="rueckblick" className={styles.title}>
          Saisonrückblick {review.season}
        </h1>
        <p className={styles.lead}>
          Die Saison ist nach {review.races.length} Rennen zu Ende. Hier steht, wer sie gewonnen hat
          und wie oft das Modell beim Podium richtig lag.
        </p>
        <nav className={styles.jump} aria-label="Auf dieser Seite">
          <a href={raceHref}>Zur Vorhersage des letzten Rennens</a>
          <a href="#alle-rennen">Alle Rennen</a>
          <a href="#leistung">Trefferquote je Rennen</a>
        </nav>
      </header>

      <div className={styles.columns}>
        {champion ? (
          <div className={styles.champion}>
            <h2 className={styles.blockTitle}>Weltmeister</h2>
            <p className={styles.championName}>
              <span
                className={styles.teamBar}
                style={{ background: driverTeamColor(champion.code, standings).primary }}
                aria-hidden
              />
              {champion.name}
            </p>
            <p className={styles.championTeam}>{champion.constructor}</p>
            <dl className={styles.figures}>
              <Figure value={champion.points} label="Punkte" />
              <Figure value={champion.wins} label="Siege" />
              {gap !== null && second ? (
                <Figure value={String(gap)} label={`Punkte vor ${second.name}`} />
              ) : null}
            </dl>
          </div>
        ) : null}

        {review.winners.length > 0 ? (
          <div>
            <h2 className={styles.blockTitle}>Rennsieger</h2>
            <ul className={styles.winners}>
              {review.winners.map((w, i) => (
                <li key={w.code} className={styles.winner}>
                  <span className={styles.winnerCode}>{w.code}</span>
                  <span className={styles.winnerTrack}>
                    <GrowBar
                      className={styles.winnerBar}
                      delay={i * 0.06}
                      style={{
                        width: `${(w.wins / mostWins) * 100}%`,
                        background: driverTeamColor(w.code, standings).primary,
                      }}
                    />
                  </span>
                  <span className={`${styles.winnerCount} tnum`}>{w.wins}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <div className={styles.model}>
        <h2 className={styles.blockTitle}>Modell gegen Startaufstellung</h2>
        <p className={styles.verdict}>{verdict(review)}</p>
        <dl className={styles.tallies}>
          {review.model.races > 0 ? (
            <>
              <TallyItem label="Modell" tally={review.model} model />
              <TallyItem
                label="Startaufstellung, dieselben Rennen"
                tally={review.gridOnModelRaces}
              />
            </>
          ) : null}
          <TallyItem label="Startaufstellung, ganze Saison" tally={review.grid} />
        </dl>
        <p className={styles.note}>
          Gezählt werden Podiumsplätze: Wer drei Fahrer tippt und zwei davon stehen auf dem Podium,
          hat 2 von 3. Die Startaufstellung tippt schlicht die ersten drei der Qualifikation.
        </p>
        {review.backfilledRounds.length > 0 ? (
          <p className={styles.note}>
            Für Runde {formatRounds(review.backfilledRounds)} wurde die Vorhersage nachträglich
            berechnet, weil sie am Renntag ausgefallen war. Eingeflossen sind nur Daten von vor dem
            Rennen, das Ergebnis kannte das Modell nicht.
          </p>
        ) : null}
      </div>

      <div id="alle-rennen" className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Runde</th>
              <th scope="col">Rennen</th>
              <th scope="col">Podium</th>
              <th scope="col" className={styles.num}>
                Startaufstellung
              </th>
              <th scope="col" className={styles.num}>
                Modell
              </th>
            </tr>
          </thead>
          <tbody>
            {review.races.map((r) => (
              <tr key={r.round}>
                <td className="tnum">{r.round}</td>
                <th scope="row">
                  <a href={`?${season ? `season=${season}&` : ""}round=${r.round}`}>
                    {r.name.replace(" Grand Prix", "")}
                  </a>
                </th>
                <td className={styles.codes}>
                  {r.podium.length > 0 ? r.podium.join(" ") : "kein Ergebnis"}
                </td>
                <td className={`${styles.num} tnum`}>
                  {r.gridHits === null ? "–" : <Hits n={r.gridHits} />}
                </td>
                <td className={`${styles.num} tnum`}>
                  {r.modelHits === null ? (
                    <span className={styles.missing}>
                      <span aria-hidden>–</span>
                      <span className="srOnly">nicht ausgewertet</span>
                    </span>
                  ) : (
                    <span title={`Getippt: ${r.modelTop3?.join(", ") ?? ""}`}>
                      <Hits n={r.modelHits} model suffix={r.backfilled ? " (nachträglich)" : ""} />
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Hits of one race: three marks to compare down a column, and the words. */
function Hits({
  n,
  model = false,
  suffix = "",
}: {
  n: number;
  model?: boolean;
  suffix?: string;
}): ReactNode {
  return (
    <span className={styles.hits}>
      <span className={model ? `${styles.pips} ${styles.pipsModel}` : styles.pips} aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className={i < n ? styles.pipOn : styles.pip} />
        ))}
      </span>
      {`${n} von 3${suffix}`}
    </span>
  );
}

/** One sentence that says who was ahead, and over how many races that holds. */
function verdict(review: Review): string {
  const { model, gridOnModelRaces: grid, modelRounds, races } = review;
  if (model.races === 0) {
    return "Für diese Saison liegt keine Auswertung des Modells vor. Unten steht, wie weit man allein mit der Startaufstellung gekommen wäre.";
  }
  const scope =
    model.races === races.length
      ? "In allen Rennen"
      : `In den ${model.races} ausgewerteten Rennen (Runde ${formatRounds(modelRounds)})`;
  const rest =
    model.races === races.length
      ? ""
      : ` Für die übrigen ${races.length - model.races} Rennen gibt es keine Auswertung.`;
  if (grid.races !== model.races) {
    return `${scope} traf das Modell ${model.hits} von ${model.slots} Podiumsplätzen.${rest}`;
  }
  const compare =
    model.hits > grid.hits
      ? ` und lag damit vor der Startaufstellung (${grid.hits})`
      : model.hits < grid.hits
        ? ` und lag damit hinter der Startaufstellung (${grid.hits})`
        : `, genau so viele wie die Startaufstellung`;
  return `${scope} traf das Modell ${model.hits} von ${model.slots} Podiumsplätzen${compare}.${rest}`;
}

function Figure({ value, label }: { value: string; label: string }): ReactNode {
  return (
    <div className={styles.figure}>
      <dd className={`${styles.figureValue} tnum`}>
        {/^\d+$/.test(value) ? <CountUp value={Number(value)} /> : value}
      </dd>
      <dt className={styles.figureLabel}>{label}</dt>
    </div>
  );
}

function TallyItem({
  label,
  tally,
  model = false,
}: {
  label: string;
  tally: Tally;
  /** The model's own tally is set in the timing colour for "best". */
  model?: boolean;
}): ReactNode {
  return (
    <div className={model ? `${styles.tally} ${styles.tallyModel}` : styles.tally}>
      <dt className={styles.tallyLabel}>{label}</dt>
      <dd className={`${styles.tallyValue} tnum`}>
        <CountUp value={tally.hits} /> <span className={styles.tallyOf}>von {tally.slots}</span>
      </dd>
      <dd className={styles.tallyRaces}>{tally.races} Rennen</dd>
    </div>
  );
}
