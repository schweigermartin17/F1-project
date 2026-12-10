"""Practice laps and session weather from OpenF1 (spec 016).

FastF1's live-timing archive stopped delivering lap and weather data in autumn 2026. OpenF1 keeps
both for finished sessions, so the practice features and the rain flag are computed from it.

Every function takes an injectable `fetch_json`, so the tests run without network access.
"""

import logging
import time
from collections.abc import Callable
from datetime import date, timedelta
from typing import Any

import pandas as pd

logger = logging.getLogger(__name__)

OPENF1_BASE = "https://api.openf1.org/v1"

FetchJson = Callable[[str], Any]

#: OpenF1 allows three requests a second; stay below that.
MIN_REQUEST_INTERVAL_S = 0.4
#: Waits before each retry after an HTTP 429. OpenF1 also caps requests per minute, so the
#: last wait has to outlast that window.
RETRY_WAITS_S = (5.0, 20.0, 40.0)
#: Sector times are rounded to milliseconds, so their sum may be off by a few.
SECTOR_SUM_TOLERANCE_S = 0.05
#: A race weekend's sessions start within this many days before the race day.
WEEKEND_DAYS = 3

_last_request_at = 0.0


def fetch_json(url: str) -> Any:
    """GET a JSON document from OpenF1 (stdlib only), throttled, retried on HTTP 429."""
    import json  # noqa: PLC0415
    from urllib.error import HTTPError  # noqa: PLC0415
    from urllib.request import Request, urlopen  # noqa: PLC0415

    global _last_request_at  # noqa: PLW0603 — one process-wide throttle is the point
    req = Request(url, headers={"Accept": "application/json"})  # noqa: S310 — fixed https host
    for retry_wait in (*RETRY_WAITS_S, None):
        wait = MIN_REQUEST_INTERVAL_S - (time.monotonic() - _last_request_at)
        if wait > 0:
            time.sleep(wait)
        _last_request_at = time.monotonic()
        try:
            with urlopen(req, timeout=15) as res:  # noqa: S310
                return json.loads(res.read().decode("utf-8"))
        except HTTPError as exc:
            if exc.code != 429 or retry_wait is None:
                raise
            logger.warning("OpenF1 rate limit hit, retrying in %.0f s", retry_wait)
            time.sleep(retry_wait)
    return None  # pragma: no cover — the loop returns or raises


def _weekend_query(race_date: str) -> str:
    race_day = date.fromisoformat(race_date)
    start = (race_day - timedelta(days=WEEKEND_DAYS)).isoformat()
    return f"year={race_day.year}&date_start%3E={start}&date_start%3C={race_date}T23:59:59"


def practice_session_keys(race_date: str, fetch: FetchJson = fetch_json) -> dict[str, int]:
    """Session keys of the weekend's practice sessions, by name (`"Practice 1"` …)."""
    sessions = fetch(f"{OPENF1_BASE}/sessions?session_type=Practice&{_weekend_query(race_date)}")
    if not isinstance(sessions, list):
        return {}
    return {
        str(s["session_name"]): int(s["session_key"])
        for s in sessions
        if isinstance(s, dict) and s.get("session_name") and s.get("session_key") is not None
    }


def session_was_wet(
    race_date: str, session_name: str, fetch: FetchJson = fetch_json
) -> bool | None:
    """Rain during the weekend's session of that name (`"Qualifying"`, `"Race"`).
    None when the session or its weather cannot be found."""
    sessions = fetch(
        f"{OPENF1_BASE}/sessions?session_name={session_name}&{_weekend_query(race_date)}"
    )
    if not isinstance(sessions, list) or not sessions:
        return None
    session_key = sessions[-1].get("session_key")
    if session_key is None:
        return None
    weather = fetch(f"{OPENF1_BASE}/weather?session_key={session_key}")
    if not isinstance(weather, list) or not weather:
        return None
    return any(bool(w.get("rainfall")) for w in weather if isinstance(w, dict))


def qualifying_times(
    race_date: str, fetch: FetchJson = fetch_json
) -> dict[int, tuple[float | None, float | None, float | None]]:
    """Q1/Q2/Q3 lap times in seconds per driver number, from the weekend's qualifying result.
    Empty when OpenF1 has no such session or result (spec 018: Jolpica sometimes has the
    classification but no lap times, as for round 22 of 2026)."""
    sessions = fetch(f"{OPENF1_BASE}/sessions?session_name=Qualifying&{_weekend_query(race_date)}")
    if not isinstance(sessions, list) or not sessions:
        return {}
    session_key = sessions[-1].get("session_key")
    if session_key is None:
        return {}
    result = fetch(f"{OPENF1_BASE}/session_result?session_key={session_key}")
    times: dict[int, tuple[float | None, float | None, float | None]] = {}
    for row in result if isinstance(result, list) else []:
        durations = row.get("duration") if isinstance(row, dict) else None
        number = row.get("driver_number") if isinstance(row, dict) else None
        if number is None or not isinstance(durations, list):
            continue
        padded = [float(d) if d is not None else None for d in durations[:3]]
        padded += [None] * (3 - len(padded))
        times[int(number)] = (padded[0], padded[1], padded[2])
    return times


def _is_accurate(lap: dict[str, Any], is_in_lap: bool) -> bool:
    """A clean timed lap: lap and sector times present and consistent, not a pit-out lap and
    not the in-lap. Mirrors FastF1's `IsAccurate` closely (plan.md has the measured agreement)."""
    duration = lap.get("lap_duration")
    sectors = [lap.get(f"duration_sector_{i}") for i in (1, 2, 3)]
    if duration is None or lap.get("is_pit_out_lap") or is_in_lap:
        return False
    if any(s is None for s in sectors):
        return False
    total = float(sum(float(s) for s in sectors if s is not None))
    return abs(total - float(duration)) < SECTOR_SUM_TOLERANCE_S


def normalize_practice_laps(
    laps: Any, stints: Any, drivers: Any, stint_offset: int
) -> pd.DataFrame:
    """Flatten OpenF1 `/laps`, `/stints` and `/drivers` of one session into
    `PRACTICE_LAP_COLUMNS`. `stint_offset` keeps stints of pooled sessions apart."""
    from f1pred.data import PRACTICE_LAP_COLUMNS  # noqa: PLC0415 — data imports this module lazily

    if not isinstance(laps, list) or not laps:
        return pd.DataFrame(columns=PRACTICE_LAP_COLUMNS)
    codes = {
        d.get("driver_number"): str(d.get("name_acronym"))
        for d in (drivers if isinstance(drivers, list) else [])
        if isinstance(d, dict) and d.get("name_acronym")
    }
    by_driver: dict[Any, list[tuple[int, int, int]]] = {}
    for s in stints if isinstance(stints, list) else []:
        if not isinstance(s, dict) or s.get("lap_start") is None or s.get("lap_end") is None:
            continue
        by_driver.setdefault(s.get("driver_number"), []).append(
            (int(s["lap_start"]), int(s["lap_end"]), int(s.get("stint_number") or 0))
        )

    rows = []
    for lap in laps:
        if not isinstance(lap, dict) or lap.get("lap_number") is None:
            continue
        number = lap.get("driver_number")
        lap_number = int(lap["lap_number"])
        stint = next(
            (s for s in by_driver.get(number, []) if s[0] <= lap_number <= s[1]),
            None,
        )
        duration = lap.get("lap_duration")
        rows.append(
            {
                "driver_code": codes.get(number, str(number)),
                "lap_time_s": float(duration) if duration is not None else None,
                "stint": (stint[2] if stint else 0) + stint_offset,
                "is_accurate": _is_accurate(lap, stint is not None and lap_number == stint[1]),
            }
        )
    return pd.DataFrame(rows, columns=PRACTICE_LAP_COLUMNS)


def practice_laps(
    session_key: int, stint_offset: int, fetch: FetchJson = fetch_json
) -> pd.DataFrame:
    """One practice session's laps as `PRACTICE_LAP_COLUMNS`."""
    query = f"session_key={session_key}"
    return normalize_practice_laps(
        fetch(f"{OPENF1_BASE}/laps?{query}"),
        fetch(f"{OPENF1_BASE}/stints?{query}"),
        fetch(f"{OPENF1_BASE}/drivers?{query}"),
        stint_offset,
    )


def practice_features(
    race_date: str, fetch: FetchJson = fetch_json
) -> dict[str, dict[str, float | None]]:
    """Per-driver practice features of the weekend ending on `race_date`, from OpenF1.
    Empty when OpenF1 has no practice session or no laps for it."""
    from f1pred.data import practice_features_from_laps  # noqa: PLC0415

    keys = practice_session_keys(race_date, fetch)
    frames = {
        name: practice_laps(keys[name], offset, fetch)
        for name, offset in (("Practice 1", 0), ("Practice 2", 1000), ("Practice 3", 2000))
        if name in keys
    }
    if not frames:
        return {}
    empty = next(iter(frames.values())).iloc[0:0]
    return practice_features_from_laps(
        frames.get("Practice 1", empty),
        frames.get("Practice 2", empty),
        frames.get("Practice 3", empty),
    )
