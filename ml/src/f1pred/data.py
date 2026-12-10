"""Data layer — load historical races into the normalized frame features.py wants.

Results and qualifying come from Jolpica, practice laps and rain from OpenF1 (spec 025; FastF1
was the wrapper around both until its timing archive stopped answering). The per-race loader and
the round lister are injectable, so the orchestration (`load_seasons`) is unit-tested without any
network.

Normalized race columns (one row per race×driver): see `RACE_COLUMNS`.
"""

import logging
import math
from collections.abc import Callable, Iterable
from typing import Any

import pandas as pd

logger = logging.getLogger(__name__)


#: Team names as Jolpica/Ergast spells them → the names the history uses (those of the timing
#: feed, which was the source while it existed). Without this mapping a team splits in two and
#: its form is lost.
_ERGAST_CONSTRUCTORS = {
    "Red Bull": "Red Bull Racing",
    "Alpine F1 Team": "Alpine",
    "Cadillac F1 Team": "Cadillac",
    "Sauber": "Kick Sauber",
}


def canonical_constructor(name: str, year: int) -> str:
    """The history's name for a team, whichever source spelled it (spec 016)."""
    if name == "RB F1 Team":
        return "RB" if year <= 2024 else "Racing Bulls"
    return _ERGAST_CONSTRUCTORS.get(name, name)


#: Race names as Jolpica has them → the names the history uses. The circuit column keys the
#: track history, so one race under two names loses its past. Measured against 2022–2026: only
#: this one differs. ("Bahrain Grand Prix in Malaysia", 2026 round 16, is deliberately not
#: mapped: it was run on a different track than the Bahrain Grand Prix.)
_RACE_NAMES = {"Brazilian Grand Prix": "São Paulo Grand Prix"}


def canonical_circuit(race_name: str) -> str:
    """The history's name for a race (spec 025)."""
    return _RACE_NAMES.get(race_name, race_name)


RACE_COLUMNS = [
    "year",
    "round",
    "driver",
    "constructor",
    "circuit",
    "grid_position",
    "quali_gap_to_pole_s",
    "is_wet",
    # 0.2.0 passthrough features (Phase 006)
    "quali_segment_reached",
    "quali_grid_delta",
    "quali_teammate_gap_s",
    "practice_best_pace_gap_s",
    "practice_long_run_pace_s",
    "practice_laps_count",
    "points",
    "finish_position",
]

#: (year, round) -> normalized race frame, or None if the data isn't available.
LoadRace = Callable[[int, int], pd.DataFrame | None]
#: year -> the round numbers on that season's calendar.
RoundsForYear = Callable[[int], Iterable[int]]


def load_seasons(
    years: Iterable[int],
    *,
    rounds_for_year: RoundsForYear,
    load_race: LoadRace,
) -> pd.DataFrame:
    """Concatenate normalized race frames across seasons; skip + log gaps (R-4)."""
    frames: list[pd.DataFrame] = []
    for year in years:
        for rnd in rounds_for_year(year):
            race = load_race(year, rnd)
            if race is None or race.empty:
                logger.warning("skipping %s round %s: no data", year, rnd)
                continue
            frames.append(race)
    if not frames:
        return pd.DataFrame(columns=RACE_COLUMNS)
    return pd.concat(frames, ignore_index=True)


# ─── Default loaders: Jolpica for results and qualifying, OpenF1 for the rest ──


def rounds_for_year(year: int) -> list[int]:
    """Round numbers on a season's calendar."""
    from f1pred import jolpica  # noqa: PLC0415 — keeps the network client out of light imports

    return jolpica.rounds_for_year(year)


def load_race(year: int, rnd: int) -> pd.DataFrame | None:
    """Load + normalize one race (result, qualifying, practice, rain). None before it is run."""
    from f1pred import jolpica  # noqa: PLC0415

    loaded_race = jolpica.race_results(year, rnd)
    if loaded_race is None:
        return None
    results, meta = loaded_race
    loaded_quali = jolpica.qualifying(year, rnd)
    qres = loaded_quali[0] if loaded_quali is not None else None

    race_date = meta.date or None
    fill_quali_times(qres, race_date)
    pole_time = qres["Q3"].dropna().min() if qres is not None else None
    is_wet = race_was_wet(race_date)
    circuit = canonical_circuit(meta.name)

    # Quali classification position per driver (for the grid-delta) and the
    # FP1–FP3 pace features, computed once per race (Const. III: reuse helpers).
    quali_pos = (
        {str(a): _to_int(p) for a, p in zip(qres["Abbreviation"], qres["Position"], strict=False)}
        if qres is not None
        else {}
    )
    practice = practice_features_by_driver(race_date)

    rows = []
    for _, r in results.iterrows():
        abbr = str(r["Abbreviation"])
        team = str(r["TeamName"])
        pf = practice.get(abbr, {})
        rows.append(
            {
                "year": year,
                "round": rnd,
                "driver": abbr,
                "constructor": canonical_constructor(team, year),
                "circuit": circuit,
                "grid_position": _to_int(r.get("GridPosition")),
                "quali_gap_to_pole_s": _quali_gap_seconds(qres, abbr, pole_time),
                "is_wet": is_wet,
                "quali_segment_reached": (
                    _quali_segment_reached(qres, abbr) if qres is not None else None
                ),
                "quali_grid_delta": _quali_grid_delta(
                    _to_int(r.get("GridPosition")), quali_pos.get(abbr)
                ),
                "quali_teammate_gap_s": (
                    _quali_teammate_gap(qres, abbr, team) if qres is not None else None
                ),
                "practice_best_pace_gap_s": pf.get("practice_best_pace_gap_s"),
                "practice_long_run_pace_s": pf.get("practice_long_run_pace_s"),
                "practice_laps_count": pf.get("practice_laps_count", 0),
                "points": float(r.get("Points", 0.0)),
                "finish_position": _to_int(r.get("Position")),
            }
        )
    return pd.DataFrame(rows, columns=RACE_COLUMNS)


def practice_features_from_laps(
    fp1: pd.DataFrame, fp2: pd.DataFrame, fp3: pd.DataFrame
) -> dict[str, dict[str, float | None]]:
    """Per-driver practice features (D-4) from three `PRACTICE_LAP_COLUMNS` frames: pace from
    FP2+FP3, laps count from FP1–FP3. Works on any laps in `PRACTICE_LAP_COLUMNS`."""
    frames = [f for f in (fp1, fp2, fp3) if not f.empty]
    if not frames:
        return {}
    pace_frames = [f for f in (fp2, fp3) if not f.empty]
    all_laps = pd.concat(frames, ignore_index=True)
    pace_laps = pd.concat(pace_frames, ignore_index=True) if pace_frames else all_laps.iloc[0:0]
    return {
        code: {
            "practice_best_pace_gap_s": _practice_best_pace_gap(pace_laps, code),
            "practice_long_run_pace_s": _practice_long_run_pace(pace_laps, code),
            "practice_laps_count": _practice_laps_count(all_laps, code),
        }
        for code in (str(c) for c in all_laps["driver_code"].unique())
    }


def practice_features_by_driver(race_date: str | None) -> dict[str, dict[str, float | None]]:
    """Per-driver practice features of the weekend ending on `race_date`, from OpenF1. Empty when
    the date is unknown or OpenF1 cannot be read: the fill policy then supplies neutral values."""
    if race_date is None:
        return {}
    from f1pred import openf1  # noqa: PLC0415 — openf1 imports this module

    try:
        return openf1.practice_features(race_date)
    except Exception as exc:  # noqa: BLE001 — network or shape failure: no practice features
        logger.warning("OpenF1 practice lookup failed for %s: %s", race_date, exc)
        return {}


def race_was_wet(race_date: str | None) -> bool:
    """Rain during the race, from OpenF1. Dry, with a warning, when that cannot be found out."""
    if race_date is None:
        return False
    from f1pred import openf1  # noqa: PLC0415

    try:
        wet = openf1.session_was_wet(race_date, "Race")
    except Exception as exc:  # noqa: BLE001
        logger.warning("OpenF1 weather lookup failed for the %s race: %s", race_date, exc)
        wet = None
    if wet is None:
        logger.warning("no weather for the %s race, assuming a dry race", race_date)
        return False
    return wet


def fill_quali_times(qres: pd.DataFrame | None, race_date: str | None) -> None:
    """Fill missing Q1–Q3 lap times of a qualifying results frame from OpenF1, in place.

    Jolpica sometimes holds the classification without lap times (round 22 of 2026). Without
    them a race has no gap to pole and no segment, and every driver is dropped. Does nothing
    when any time is present, the date is unknown or OpenF1 has no result either.
    """
    if qres is None or len(qres) == 0 or race_date is None:
        return
    if any(col in qres and qres[col].notna().any() for col in ("Q1", "Q2", "Q3")):
        return
    from f1pred import openf1  # noqa: PLC0415 — openf1 imports this module

    try:
        times = openf1.qualifying_times(race_date)
    except Exception as exc:  # noqa: BLE001 — network or shape failure: leave the frame as it is
        logger.warning("OpenF1 qualifying lookup failed for %s: %s", race_date, exc)
        return
    if not times:
        return
    numbers = [_to_int(n) for n in qres["DriverNumber"]]
    for i, col in enumerate(("Q1", "Q2", "Q3")):
        seconds = [times.get(n, (None, None, None))[i] if n is not None else None for n in numbers]
        qres[col] = pd.to_timedelta(pd.Series(seconds, index=qres.index, dtype=float), unit="s")
    logger.info("qualifying lap times for %s taken from OpenF1", race_date)


def _quali_gap_seconds(
    qres: pd.DataFrame | None, abbreviation: str, pole_time: Any
) -> float | None:
    if qres is None or pole_time is None:
        return None
    row = qres[qres["Abbreviation"] == abbreviation]
    if row.empty:
        return None
    best = row[["Q1", "Q2", "Q3"]].min(axis=1).iloc[0]
    if pd.isna(best):
        return None
    # In changing conditions a driver's best lap can come from Q1 or Q2 and beat the pole lap set
    # in Q3 (São Paulo 2026: Q2 on a drying track, Q3 slower). The feature means "how far off pole
    # pace", so such a driver counts as on pole pace instead of failing the >= 0 schema check.
    return max(0.0, float((best - pole_time).total_seconds()))


def _best_quali_seconds(row: "pd.Series[Any]") -> float | None:
    """Best of a quali row's Q1/Q2/Q3 laps, in seconds. None if no time was set.

    Filters NaT explicitly rather than `Series.min()`: a row sliced across the
    mixed-dtype results frame is object-dtype, where `min()` over Timedelta+NaT
    raises instead of skipping the NaT."""
    secs = [
        t.total_seconds()
        for c in ("Q1", "Q2", "Q3")
        if (t := row.get(c)) is not None and not pd.isna(t)
    ]
    return min(secs) if secs else None


def _quali_segment_reached(qres: pd.DataFrame, abbreviation: str) -> int | None:
    """Highest qualifying segment the driver reached: 3 (Q3), 2 (Q2), 1 (Q1).

    A set time in a segment means the driver took part in it, so the highest
    segment with a lap time is the one reached. Robust to grid penalties — those
    move the *grid*, not the segment reached. None if the driver set no time.
    """
    row = qres[qres["Abbreviation"] == abbreviation]
    if row.empty:
        return None
    r = row.iloc[0]
    for segment, col in ((3, "Q3"), (2, "Q2"), (1, "Q1")):
        if col in r.index and not pd.isna(r[col]):
            return segment
    return None


def _quali_grid_delta(grid_position: int | None, quali_position: int | None) -> int | None:
    """`grid_position - quali_position` (>0 = started further back than qualified,
    i.e. a grid penalty/relegation). None if either position is unknown."""
    if grid_position is None or quali_position is None:
        return None
    return int(grid_position) - int(quali_position)


def _quali_teammate_gap(qres: pd.DataFrame, abbreviation: str, team: str) -> float | None:
    """Best-lap gap to the team-mate in seconds: `driver_best - teammate_best`
    (+ = the driver is slower). Isolates driver pace from car pace. None if no
    team-mate is classified or either driver set no time. With two cars per team
    the gap is symmetric (one driver's + is the other's −)."""
    driver_row = qres[qres["Abbreviation"] == abbreviation]
    if driver_row.empty:
        return None
    driver_best = _best_quali_seconds(driver_row.iloc[0])
    if driver_best is None:
        return None
    mates = qres[(qres["TeamName"] == team) & (qres["Abbreviation"] != abbreviation)]
    mate_bests = [s for _, r in mates.iterrows() if (s := _best_quali_seconds(r)) is not None]
    if not mate_bests:
        return None
    return driver_best - min(mate_bests)


# ── Practice (FP1–FP3) pace helpers ───────────────────────────────────────────
# All operate on a *normalized* practice-laps frame so they're net-free testable;
# the OpenF1 loader flattens raw practice laps into these columns first.

#: Columns a normalized practice-laps frame carries (one row per driver lap).
PRACTICE_LAP_COLUMNS = ["driver_code", "lap_time_s", "stint", "is_accurate"]

#: Minimum accurate laps in a stint to count as a long run (race simulation).
MIN_LONG_RUN_LAPS = 5


def _practice_laps_count(laps: pd.DataFrame, driver_code: str) -> int:
    """Total laps the driver completed (all laps, accurate or not) — a
    reliability/running proxy. 0 if the driver did not run."""
    return int((laps["driver_code"] == driver_code).sum())


def _practice_best_pace_gap(laps: pd.DataFrame, driver_code: str) -> float | None:
    """Driver's fastest accurate lap as a gap to the session best, seconds (>= 0).
    None if the driver set no accurate lap or the session has none (quali-sim proxy)."""
    acc = laps[laps["is_accurate"] & laps["lap_time_s"].notna()]
    if acc.empty:
        return None
    driver = acc[acc["driver_code"] == driver_code]
    if driver.empty:
        return None
    return float(driver["lap_time_s"].min()) - float(acc["lap_time_s"].min())


def _driver_long_run_seconds(laps: pd.DataFrame, driver_code: str) -> float | None:
    """Median of the driver's long-run laps (accurate laps in stints of at least
    MIN_LONG_RUN_LAPS), in seconds. None if the driver has no qualifying stint.
    No fuel/tyre correction (documented simplification, D-8)."""
    d = laps[
        (laps["driver_code"] == driver_code) & laps["is_accurate"] & laps["lap_time_s"].notna()
    ]
    run_laps: list[float] = []
    for _, stint_laps in d.groupby("stint"):
        if len(stint_laps) >= MIN_LONG_RUN_LAPS:
            run_laps.extend(float(t) for t in stint_laps["lap_time_s"])
    if not run_laps:
        return None
    return float(pd.Series(run_laps).median())


def _practice_long_run_pace(laps: pd.DataFrame, driver_code: str) -> float | None:
    """Driver's long-run median as a gap to the field's long-run median, seconds
    (signed; + = slower). None if the driver has no long run or the field has none."""
    own = _driver_long_run_seconds(laps, driver_code)
    if own is None:
        return None
    field = [
        v
        for code in laps["driver_code"].unique()
        if (v := _driver_long_run_seconds(laps, str(code))) is not None
    ]
    if not field:
        return None
    return own - float(pd.Series(field).median())


def _to_int(value: Any) -> int | None:
    """Coerce a pandas cell (numpy float/int, NaN, str) to int, or None."""
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return None
    try:
        return int(value)
    except (TypeError, ValueError):
        return None
