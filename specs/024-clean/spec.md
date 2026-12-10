# 024 – Tidier and more modern

## Why

The owner finds the sites better but still crowded and not modern enough. Two causes:

1. **Too much at once.** The predictor's landing page stacks the season review, a 23-row table, the race weekend with
   nine panels and a chart. The dashboard stacks a hero with four link blocks, results, three charts, two standings.
   Several panels say the same thing in different words (three of them compare model, grid and result).
2. **A heavy, ruled look.** Every block starts with a thick black line and controls have thick black borders. It
   reads like a printed table, not like a current interface.

## What

- **US-1** As a visitor I see one thing per screen: the race weekend, or the season review, chosen by two tabs.
- **US-2** As a visitor I read the outcome of a race in one panel: who finished where, whether the model and the grid
  had tipped them, and both totals.
- **US-3** As a visitor of the season site I switch between result, position chart, pace and strategy instead of
  scrolling past all of them, and see the top ten of the standings first.
- **US-4** As a visitor I find a calm, current surface: soft panels on the ice-blue page, no thick rules, rounded
  controls, a header that stays in reach.

## Acceptance

1. Predictor: `/` shows the race weekend; "Saisonrückblick" is a tab (`?view=saison`) holding review, race table and
   the chart per race. Out of season the page opens on the review.
2. One result panel replaces three; the start position moves into the tower rows.
3. Dashboard: the hero has no link blocks; the race content is tabbed; standings show ten rows and the rest on demand.
4. Panels, controls and header follow one set of radius, border and shadow tokens. No 3 px rules remain.
5. Nothing that was visible becomes unreachable; all tests pass; contrast stays at or above 4.5:1.
