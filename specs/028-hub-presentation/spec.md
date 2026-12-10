# 028 – The hub, presented better

## Why

Martin on the first version (2026-12-10): good for a first throw, but it should look clearly more appealing and
prepare the information better. The pages listed what the sources returned; they did not yet say what matters.

## What

- **Overview.** The week ahead as a schedule board: seven days side by side, each day's events grouped by sport,
  long groups folded to a count. Every sport has a colour and a mark of its own, used wherever it appears. The
  tiles show the top three with bars, the last result and the next event.
- **Every sport page** opens with a strip of figures that answer the first questions (who leads, by how much,
  what stands out), and its tables carry bars so distances are visible, not only readable.
- **Football.** A playoff picture per conference (who would be in today, in seeding order, with the cut line),
  next to the division tables.
- **Ski jumping.** Upcoming competitions and results are separate lists; results show the podium in three
  columns; the season's wins per athlete are counted.
- **Formula 1.** Wins per driver as bars; points bars in the standings.
- **Bundesliga.** Points bars in the table; figures for best attack, best defence and goals per match.

## Acceptance

1. The overview shows today plus six days; a day without events says so; nothing overflows at 390 px.
2. A sport's colour and mark are the same on the overview, in the navigation target and on its page.
3. Every figure in a strip is derived from data already loaded; no new requests per page.
4. The pages stay complete without scripts; motion ends in the server-rendered state.
