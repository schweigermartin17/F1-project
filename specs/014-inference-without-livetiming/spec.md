# 014 – Predictions that survive a missing timing feed

## Why

Since 25 October 2026 the F1 live-timing archive behind FastF1 answers "No data for this session" for every 2026
session. Qualifying results still arrive (FastF1 falls back to Ergast), but the inference lambda then read the
session's weather, which raised, and the run failed. Five races (rounds 18–20, 22, 23) got no prediction and
therefore no evaluation. Rounds 16 and 21 are missing as well, because the schedule sync failed on those weekends.

## Acceptance criteria

1. A qualifying session without timing data still yields a prediction. Whether the session was wet is then taken
   from the OpenF1 weather of that qualifying; if that is unavailable too, the session counts as dry and a warning
   is logged.
2. Missing practice data keeps working as before: the practice features fall back to their neutral fill values.
3. The missing rounds of 2026 (16, 18–23) are predicted and evaluated after the fact. The inputs are the same
   pre-race data the lambda would have used; nothing from the race itself enters a prediction.
4. A prediction that was computed after its race says so wherever it is shown or counted.
