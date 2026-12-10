# 023 – Plan

- `@f1/ui/RaceStrip`: a horizontally scrolling list of links with scroll-snap, previous/next buttons and edge fades.
  The app passes its link component (Next's `Link`) and a slot for the pending marker (`useLinkStatus`).
- Predictor: the strip replaces the round dropdown under the weekend title; the tower gets "Alle N Fahrer zeigen";
  the review gets jump links and hit marks; the schedule panel words past races correctly; standings and track
  history fill the row.
- Dashboard: the strip replaces the race dropdown above the explorer bar and the calendar list at the bottom.
- Both: a skip link in the site header, `id="inhalt"` on `main`.

## Cost

None.
