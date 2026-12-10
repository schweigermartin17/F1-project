"""Race results and qualifying from Jolpica, the successor of the Ergast API (spec 025).

Replaces FastF1 as the way to historical data: FastF1 fetched exactly this and added about fifty
requests per race to a timing archive that no longer answers. Frames come back with the column
names the feature helpers in `data.py` already use.

Every function takes an injectable `fetch`, so the tests run without network access.
"""

import logging
import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

import pandas as pd

logger = logging.getLogger(__name__)

JOLPICA_BASE = "https://api.jolpi.ca/ergast/f1"
#: Jolpica's bot filter rejects the default Python user agent.
USER_AGENT = "f1-portfolio/1.0 (+https://github.com/schweigermartin17/F1-project)"
#: Jolpica allows four requests a second and 500 an hour; stay well below the burst limit.
MIN_REQUEST_INTERVAL_S = 0.35
RETRY_WAITS_S = (2.0, 10.0, 30.0)

FetchJson = Callable[[str], Any]

_last_request_at = 0.0


def fetch_json(url: str) -> Any:
    """GET a JSON document from Jolpica (stdlib only), throttled, retried on HTTP 429."""
    import json  # noqa: PLC0415
    from urllib.error import HTTPError  # noqa: PLC0415
    from urllib.request import Request, urlopen  # noqa: PLC0415

    global _last_request_at  # noqa: PLW0603 — one process-wide throttle is the point
    req = Request(url, headers={"Accept": "application/json", "User-Agent": USER_AGENT})  # noqa: S310
    for retry_wait in (*RETRY_WAITS_S, None):
        wait = MIN_REQUEST_INTERVAL_S - (time.monotonic() - _last_request_at)
        if wait > 0:
            time.sleep(wait)
        _last_request_at = time.monotonic()
        try:
            with urlopen(req, timeout=15) as res:  # noqa: S310 — fixed https host
                return json.loads(res.read().decode("utf-8"))
        except HTTPError as exc:
            if exc.code != 429 or retry_wait is None:
                raise
            logger.warning("Jolpica rate limit hit, retrying in %.0f s", retry_wait)
            time.sleep(retry_wait)
    return None  # pragma: no cover — the loop returns or raises


@dataclass(frozen=True)
class RaceMeta:
    """What a race is called and when it is, as Jolpica has it."""

    name: str
    date: str  # YYYY-MM-DD


def lap_seconds(value: Any) -> float | None:
    """`"1:24.544"` → 84.544. None for a missing or unparsable time."""
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        parts = value.strip().split(":")
        seconds = float(parts[-1])
        for i, part in enumerate(reversed(parts[:-1]), start=1):
            seconds += int(part) * 60**i
        return seconds
    except ValueError:
        return None


def _first_race(document: Any) -> dict[str, Any] | None:
    try:
        races = document["MRData"]["RaceTable"]["Races"]
    except (KeyError, TypeError):
        return None
    return races[0] if isinstance(races, list) and races and isinstance(races[0], dict) else None


def _meta(race: dict[str, Any]) -> RaceMeta:
    return RaceMeta(name=str(race.get("raceName", "")), date=str(race.get("date", "")))


def _int(value: Any) -> int | None:
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def qualifying(
    year: int, rnd: int, fetch: FetchJson = fetch_json
) -> tuple[pd.DataFrame, RaceMeta] | None:
    """The qualifying classification of a race: one row per driver with `Abbreviation`,
    `TeamName`, `DriverNumber`, `Position` and `Q1`–`Q3` as timedeltas (NaT without a time).
    None when Jolpica has no qualifying for the round."""
    race = _first_race(fetch(f"{JOLPICA_BASE}/{year}/{rnd}/qualifying.json?limit=100"))
    results = race.get("QualifyingResults") if race else None
    if not race or not isinstance(results, list) or not results:
        return None
    rows = []
    for r in results:
        driver = r.get("Driver", {})
        rows.append(
            {
                "Abbreviation": str(driver.get("code") or driver.get("familyName", "")[:3].upper()),
                "TeamName": str(r.get("Constructor", {}).get("name", "")),
                "DriverNumber": str(r.get("number", "")),
                "Position": _int(r.get("position")),
                **{q: lap_seconds(r.get(q)) for q in ("Q1", "Q2", "Q3")},
            }
        )
    frame = pd.DataFrame(rows)
    for q in ("Q1", "Q2", "Q3"):
        frame[q] = pd.to_timedelta(frame[q].astype(float), unit="s")
    return frame, _meta(race)


def race_results(
    year: int, rnd: int, fetch: FetchJson = fetch_json
) -> tuple[pd.DataFrame, RaceMeta] | None:
    """The classification of a race: one row per driver with `Abbreviation`, `TeamName`,
    `GridPosition`, `Position` and `Points`, in finishing order. None before the race is run."""
    race = _first_race(fetch(f"{JOLPICA_BASE}/{year}/{rnd}/results.json?limit=100"))
    results = race.get("Results") if race else None
    if not race or not isinstance(results, list) or not results:
        return None
    rows = []
    for r in results:
        driver = r.get("Driver", {})
        try:
            points = float(r.get("points", 0.0))
        except (TypeError, ValueError):
            points = 0.0
        rows.append(
            {
                "Abbreviation": str(driver.get("code") or driver.get("familyName", "")[:3].upper()),
                "TeamName": str(r.get("Constructor", {}).get("name", "")),
                "GridPosition": _int(r.get("grid")),
                "Position": _int(r.get("position")),
                "Points": points,
            }
        )
    return pd.DataFrame(rows), _meta(race)


def rounds_for_year(year: int, fetch: FetchJson = fetch_json) -> list[int]:
    """The round numbers on a season's calendar."""
    document = fetch(f"{JOLPICA_BASE}/{year}.json?limit=100")
    try:
        races = document["MRData"]["RaceTable"]["Races"]
    except (KeyError, TypeError):
        return []
    return sorted(n for r in races if (n := _int(r.get("round"))) is not None and n >= 1)
