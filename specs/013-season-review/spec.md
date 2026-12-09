# 013 – A season review once the last race is over

## Why

After the final round the predictor still opens on the last race weekend, as if another session were coming. A
visitor in the winter break learns nothing about how the season went or how well the model did over the year.

## Acceptance criteria

1. Once every race of the schedule lies in the past and no round is pinned with `?round=`, the page opens with a
   season review above the weekend hub. With a pinned round, or while races are outstanding, nothing changes.
2. The review names the champion with points, wins and the gap to second place, and lists every race winner with
   the number of wins.
3. The review compares the model with the "first three on the grid" baseline, counted in podium places hit: the
   model over the races it was evaluated in, the baseline over the same races and over the whole season. It says
   how many races the model was evaluated in and makes no claim beyond those.
4. A table lists every round with podium, baseline hits and model hits. Rounds without an evaluation say so. Each
   race name links to that round.
5. Missing data degrades: without standings the champion block is left out, without evaluations the model column
   says "nicht ausgewertet", without results for a round the row shows the race only.
