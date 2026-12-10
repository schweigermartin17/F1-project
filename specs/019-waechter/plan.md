# 019 – Plan

`ops/waechter.py`, standard library only.

- `find_problems(today, schedule, has_prediction, evaluated_rounds, site_status)` is pure: for every race that ended
  between 1 and 21 days ago it expects a prediction and an evaluation; every site must answer 200. Returns a list of
  `(key, sentence)`.
- `new_problems(problems, state)` filters by the keys stored in a small JSON state file and returns the new state.
- The shell around it fetches the calendar (Jolpica), `…/evaluations?season=`, `…/predictions?race_date=&round=` and
  the two sites, then writes one reminder per run through `osascript` (list "Zentrale", due now, so the phone
  notifies).
- Configuration by environment: `F1_PREDICTIONS_API` (the Function URL is not written into the repository),
  optional `F1_WAECHTER_STATE`.
- A LaunchAgent (`ops/de.zentrale.f1-waechter.plist.example`) runs it daily at 08:30. The installed copy with the
  real URL lives only on the Mac mini.

Rule check ("never all three"): no private data, foreign content only as status codes and JSON fields of the
project's own API, the only output is a local reminder.

## Cost

None.
