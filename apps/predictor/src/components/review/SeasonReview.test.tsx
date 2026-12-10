import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { SeasonReview as Review } from "../../lib/season-review";
import { SeasonReview } from "./SeasonReview";

afterEach(cleanup);

const review: Review = {
  season: 2026,
  races: [
    {
      round: 1,
      name: "Australian Grand Prix",
      date: "2026-03-08",
      podium: ["NOR", "VER", "RUS"],
      gridHits: 2,
      modelTop3: null,
      modelHits: null,
      backfilled: false,
    },
    {
      round: 2,
      name: "Chinese Grand Prix",
      date: "2026-03-15",
      podium: ["VER", "NOR", "LEC"],
      gridHits: 1,
      modelTop3: ["VER", "NOR", "HAM"],
      modelHits: 2,
      backfilled: false,
    },
  ],
  winners: [
    { code: "NOR", wins: 1 },
    { code: "VER", wins: 1 },
  ],
  model: { hits: 2, slots: 3, races: 1 },
  gridOnModelRaces: { hits: 1, slots: 3, races: 1 },
  grid: { hits: 3, slots: 6, races: 2 },
  modelRounds: [2],
  backfilledRounds: [],
};

const standings = [
  {
    position: 1,
    points: "400",
    wins: "9",
    name: "Lando Norris",
    code: "NOR",
    constructor: "McLaren",
  },
  {
    position: 2,
    points: "380",
    wins: "7",
    name: "Max Verstappen",
    code: "VER",
    constructor: "Red Bull",
  },
];

describe("SeasonReview", () => {
  it("names the champion with the gap to second place", () => {
    render(<SeasonReview review={review} standings={standings} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Saisonrückblick 2026");
    expect(screen.getByText("Lando Norris")).toBeDefined();
    expect(screen.getByText("Punkte vor Max Verstappen").previousSibling?.textContent).toBe("20");
  });

  it("says over how many races the comparison holds", () => {
    render(<SeasonReview review={review} standings={standings} />);
    expect(
      screen.getByText(/In den 1 ausgewerteten Rennen \(Runde 2\) traf das Modell 2 von 3/),
    ).toBeDefined();
    expect(screen.getByText(/vor der Startaufstellung \(1\)/)).toBeDefined();
    expect(screen.getByText(/Für die übrigen 1 Rennen gibt es keine Auswertung/)).toBeDefined();
  });

  it("links every race and marks rounds without an evaluation", () => {
    render(<SeasonReview review={review} standings={standings} />);
    expect(screen.getByRole("link", { name: "Australian" }).getAttribute("href")).toBe("?round=1");
    expect(screen.getAllByText("nicht ausgewertet")).toHaveLength(1);
  });

  it("keeps a pinned season in the race links", () => {
    render(<SeasonReview review={review} standings={standings} seasonParam={2026} />);
    expect(screen.getByRole("link", { name: "Australian" }).getAttribute("href")).toBe(
      "?season=2026&round=1",
    );
  });

  it("says which predictions were computed after the race", () => {
    const races = review.races.map((r) => (r.round === 2 ? { ...r, backfilled: true } : r));
    render(
      <SeasonReview review={{ ...review, races, backfilledRounds: [2] }} standings={standings} />,
    );
    expect(screen.getByText(/Für Runde 2 wurde die Vorhersage nachträglich/)).toBeDefined();
    expect(screen.getByText("2 von 3 (nachträglich)")).toBeDefined();
  });

  it("leaves the champion out without standings and says so when the model was never evaluated", () => {
    const none = { hits: 0, slots: 0, races: 0 };
    render(
      <SeasonReview
        review={{ ...review, model: none, gridOnModelRaces: none, modelRounds: [] }}
        standings={null}
      />,
    );
    expect(screen.queryByText("Weltmeister")).toBeNull();
    expect(screen.getByText(/keine Auswertung des Modells/)).toBeDefined();
  });
});
