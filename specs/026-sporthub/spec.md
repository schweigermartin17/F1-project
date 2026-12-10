# 026 – Sporthub, stage 1

## Why

The project is to grow from two Formula 1 sites into a small sports hub: current results and statistics for
several sports in one place. Martin named the sports on 2026-12-10: football (soccer), American football and
winter sports. Before more sports arrive, there has to be one common site they can live in, and a second sport
has to prove that the structure carries more than Formula 1.

## What

A new site, the hub, next to the two existing ones.

- **Overview.** One page that says, for every sport, what happened last and what comes next, and a single list
  of the next events across all sports.
- **Formula 1.** A page with the championship tables, the season's race winners and the next race. It links to
  the prediction, the season explorer and the live page, which stay where they are.
- **Football.** The Bundesliga: the table with its zones, the current matchday with results and kick-off times,
  any other matchday on request, and the top scorers.
- **Coming sports.** American football and winter sports are named on the overview as planned, without a page
  that pretends to have content.
- The two Formula 1 sites get a way back to the hub.

## Acceptance

1. The overview shows a tile per sport with real data, and the next events of all sports in date order.
2. The Formula 1 page shows driver and constructor standings, the winners of the season and the next race or,
   in the winter, the date of the next season's first race.
3. The football page shows 18 teams with points, goal difference and zone, the current matchday, and lets the
   visitor step to any other matchday by URL.
4. A source that does not answer leaves its section with a plain note; the rest of the page still renders.
5. Adding a sport means adding one folder and one entry in a list; no page of another sport changes.
6. The look follows the confirmed direction (spec 024): light page, white rounded panels, the Singapore palette,
   movement that ends in the server-rendered state.
7. Club crests and league logos are not shown (trademarks, hotlinked images); the sources are credited.

## Not in this stage

- American football and winter sports (own specs; sources to be agreed).
- Moving the prediction or the season explorer into the hub.
- An own domain; the hub starts on a Vercel address.
- Live scores during a match.
