"""OpenF1 as the source for practice laps and session weather (spec 016). No network."""

from typing import Any

import pytest

from f1pred import openf1
from f1pred.data import PRACTICE_LAP_COLUMNS


def _lap(driver: int, number: int, duration: float | None, **extra: Any) -> dict[str, Any]:
    sectors = (
        {"duration_sector_1": None, "duration_sector_2": 30.0, "duration_sector_3": 30.0}
        if duration is None
        else {
            "duration_sector_1": round(duration - 60.0, 3),
            "duration_sector_2": 30.0,
            "duration_sector_3": 30.0,
        }
    )
    return {
        "driver_number": driver,
        "lap_number": number,
        "lap_duration": duration,
        "is_pit_out_lap": False,
        **sectors,
        **extra,
    }


def _stint(driver: int, number: int, start: int, end: int) -> dict[str, Any]:
    return {"driver_number": driver, "stint_number": number, "lap_start": start, "lap_end": end}


DRIVERS = [
    {"driver_number": 1, "name_acronym": "NOR"},
    {"driver_number": 3, "name_acronym": "VER"},
]


def test_normalize_marks_out_laps_in_laps_and_inconsistent_laps_inaccurate() -> None:
    laps = [
        _lap(1, 1, None, is_pit_out_lap=True),
        _lap(1, 2, 90.0),
        _lap(1, 3, 91.0),
        _lap(1, 4, 120.0),  # in-lap: last lap of the stint
        _lap(1, 5, 95.0, duration_sector_2=50.0),  # sectors do not add up
        _lap(3, 1, 89.5),  # no stint known for this driver
    ]
    frame = openf1.normalize_practice_laps(
        laps, [_stint(1, 1, 1, 4), _stint(1, 2, 5, 9)], DRIVERS, 1000
    )

    assert list(frame.columns) == PRACTICE_LAP_COLUMNS
    assert list(frame["driver_code"]) == ["NOR"] * 5 + ["VER"]
    assert list(frame["is_accurate"]) == [False, True, True, False, False, True]
    assert list(frame["stint"]) == [1001, 1001, 1001, 1001, 1002, 1000]
    assert frame["lap_time_s"].iloc[1] == pytest.approx(90.0)


def test_normalize_tolerates_missing_or_malformed_documents() -> None:
    assert openf1.normalize_practice_laps([], [], [], 0).empty
    assert openf1.normalize_practice_laps({"detail": "error"}, None, None, 0).empty
    # An unknown driver number keeps the number as its code rather than being dropped.
    frame = openf1.normalize_practice_laps([_lap(99, 1, 90.0)], None, None, 0)
    assert list(frame["driver_code"]) == ["99"]


def _weekend(sessions: list[dict[str, Any]], per_session: dict[int, list[dict[str, Any]]]):
    calls: list[str] = []

    def fetch(url: str) -> Any:
        calls.append(url)
        if "/sessions" in url:
            return sessions
        key = int(url.rsplit("=", 1)[1])
        if "/laps" in url:
            return per_session.get(key, [])
        if "/stints" in url:
            return [_stint(d, 1, 1, 99) for d in (1, 3)]
        return DRIVERS

    return fetch, calls


def test_practice_features_pool_pace_from_fp2_and_fp3_and_count_all_laps() -> None:
    sessions = [
        {"session_name": "Practice 1", "session_key": 11},
        {"session_name": "Practice 2", "session_key": 12},
        {"session_name": "Practice 3", "session_key": 13},
    ]
    fetch, calls = _weekend(
        sessions,
        {
            11: [_lap(1, 1, 80.0), _lap(3, 1, 85.0)],  # FP1 pace must not count
            12: [_lap(1, n, 92.0) for n in range(1, 7)] + [_lap(3, n, 93.0) for n in range(1, 7)],
            13: [_lap(1, 1, 90.5), _lap(3, 1, 90.0)],
        },
    )
    feats = openf1.practice_features("2026-12-06", fetch)

    assert "session_type=Practice" in calls[0]
    assert "date_start%3E=2026-12-03" in calls[0]
    assert feats["VER"]["practice_best_pace_gap_s"] == pytest.approx(0.0)
    assert feats["NOR"]["practice_best_pace_gap_s"] == pytest.approx(0.5)
    assert feats["NOR"]["practice_laps_count"] == 8
    # Long runs: the six-lap FP2 stints, NOR one second quicker, the field median in between.
    assert feats["NOR"]["practice_long_run_pace_s"] == pytest.approx(-0.5)
    assert feats["VER"]["practice_long_run_pace_s"] == pytest.approx(0.5)


def test_practice_features_on_a_sprint_weekend_count_laps_without_pace() -> None:
    fetch, _ = _weekend(
        [{"session_name": "Practice 1", "session_key": 11}], {11: [_lap(1, 1, 80.0)]}
    )
    feats = openf1.practice_features("2026-11-08", fetch)
    assert feats == {
        "NOR": {
            "practice_best_pace_gap_s": None,
            "practice_long_run_pace_s": None,
            "practice_laps_count": 1,
        }
    }


def test_practice_features_are_empty_without_sessions() -> None:
    fetch, _ = _weekend([], {})
    assert openf1.practice_features("2026-12-06", fetch) == {}
    assert openf1.practice_features("2026-12-06", lambda _url: {"detail": "No results"}) == {}


def test_session_was_wet_reads_the_named_session() -> None:
    calls: list[str] = []

    def fetch(url: str) -> Any:
        calls.append(url)
        return [{"session_key": 7}] if "/sessions" in url else [{"rainfall": 0}, {"rainfall": 1}]

    assert openf1.session_was_wet("2026-12-06", "Race", fetch) is True
    assert "session_name=Race" in calls[0]
    assert calls[1].endswith("session_key=7")
    assert openf1.session_was_wet("2026-12-06", "Race", lambda _url: []) is None


def test_qualifying_times_reads_the_three_segments_per_driver() -> None:
    def fetch(url: str) -> Any:
        if "/sessions" in url:
            return [{"session_key": 11424}]
        return [
            {"driver_number": 63, "duration": [82.557, 82.079, 81.695]},
            {"driver_number": 11, "duration": [85.799, None, None]},
            {"driver_number": 99, "duration": None},
        ]

    times = openf1.qualifying_times("2026-11-29", fetch)
    assert times == {63: (82.557, 82.079, 81.695), 11: (85.799, None, None)}
    assert openf1.qualifying_times("2026-11-29", lambda _url: []) == {}
