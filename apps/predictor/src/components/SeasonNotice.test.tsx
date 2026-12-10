import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SeasonNotice } from "./SeasonNotice";

describe("SeasonNotice", () => {
  it("names the start of the next season during the winter", () => {
    render(
      <SeasonNotice
        choice={{
          season: 2026,
          defaultSeason: 2026,
          currentSeason: 2027,
          upcoming: { season: 2027, date: "2027-03-07", name: "Australian Grand Prix" },
        }}
      />,
    );
    expect(
      screen.getByText(/Die Saison 2027 beginnt am 7\. März 2027 mit dem Australian Grand Prix/),
    ).toBeDefined();
  });

  it("links back from an older season and to last season's review while one runs", () => {
    const { unmount } = render(
      <SeasonNotice
        choice={{ season: 2026, defaultSeason: 2027, currentSeason: 2027, upcoming: null }}
      />,
    );
    expect(screen.getByRole("link", { name: "Zur Saison 2027" }).getAttribute("href")).toBe("/");
    unmount();

    render(
      <SeasonNotice
        choice={{ season: 2027, defaultSeason: 2027, currentSeason: 2027, upcoming: null }}
      />,
    );
    expect(screen.getByRole("link", { name: "Zur Saison 2026" }).getAttribute("href")).toBe(
      "/?season=2026",
    );
  });

  it("says nothing in the first season", () => {
    const { container } = render(
      <SeasonNotice
        choice={{ season: 2026, defaultSeason: 2026, currentSeason: 2026, upcoming: null }}
      />,
    );
    expect(container.textContent).toBe("");
  });
});
