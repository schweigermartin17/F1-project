import pandas as pd
import pytest

from f1pred.data import (
    PRACTICE_LAP_COLUMNS,
    RACE_COLUMNS,
    _practice_best_pace_gap,
    _practice_laps_count,
    _practice_long_run_pace,
    _quali_grid_delta,
    _quali_segment_reached,
    _quali_teammate_gap,
    load_seasons,
)


def _laps(rows: list[tuple[str, float | None, int, bool]]) -> pd.DataFrame:
    """Build a normalized practice-laps frame from (code, lap_time_s, stint, accurate)."""
    return pd.DataFrame(rows, columns=PRACTICE_LAP_COLUMNS)


def _qres() -> pd.DataFrame:
    """A small quali results frame mirroring FastF1's columns (Q1/Q2/Q3 as
    Timedelta/NaT). VER+PER are team-mates; HAM is knocked out in Q2; SAR in Q1."""
    td = pd.to_timedelta
    return pd.DataFrame(
        [
            {
                "Abbreviation": "VER",
                "TeamName": "RBR",
                "Position": 1,
                "Q1": td("0:01:10.1"),
                "Q2": td("0:01:09.5"),
                "Q3": td("0:01:09.0"),
            },
            {
                "Abbreviation": "PER",
                "TeamName": "RBR",
                "Position": 4,
                "Q1": td("0:01:10.4"),
                "Q2": td("0:01:09.9"),
                "Q3": td("0:01:09.4"),
            },
            {
                "Abbreviation": "HAM",
                "TeamName": "MER",
                "Position": 11,
                "Q1": td("0:01:10.6"),
                "Q2": td("0:01:10.2"),
                "Q3": pd.NaT,
            },
            {
                "Abbreviation": "SAR",
                "TeamName": "WIL",
                "Position": 18,
                "Q1": td("0:01:11.3"),
                "Q2": pd.NaT,
                "Q3": pd.NaT,
            },
        ]
    )


def _race(year: int, rnd: int) -> pd.DataFrame:
    return pd.DataFrame(
        [
            {
                "year": year,
                "round": rnd,
                "driver": "VER",
                "constructor": "RBR",
                "circuit": "BHR",
                "grid_position": 1,
                "quali_gap_to_pole_s": 0.0,
                "is_wet": False,
                "quali_segment_reached": 3,
                "quali_grid_delta": 0,
                "quali_teammate_gap_s": -0.1,
                "practice_best_pace_gap_s": 0.0,
                "practice_long_run_pace_s": -0.2,
                "practice_laps_count": 60,
                "points": 25.0,
                "finish_position": 1,
            }
        ],
        columns=RACE_COLUMNS,
    )


def test_concatenates_all_loaded_races() -> None:
    out = load_seasons(
        [2024],
        rounds_for_year=lambda _y: [1, 2],
        load_race=lambda y, r: _race(y, r),
    )
    assert out["round"].tolist() == [1, 2]
    assert list(out.columns) == RACE_COLUMNS


def test_skips_rounds_with_no_data() -> None:
    out = load_seasons(
        [2024],
        rounds_for_year=lambda _y: [1, 2, 3],
        load_race=lambda y, r: None if r == 2 else _race(y, r),
    )
    assert out["round"].tolist() == [1, 3]


def test_empty_when_nothing_loads() -> None:
    out = load_seasons(
        [2024],
        rounds_for_year=lambda _y: [1],
        load_race=lambda _y, _r: None,
    )
    assert out.empty
    assert list(out.columns) == RACE_COLUMNS


# ── T2: pure quali helpers ─────────────────────────────────────────────────


def test_segment_reached_uses_highest_segment_with_a_time() -> None:
    q = _qres()
    assert _quali_segment_reached(q, "VER") == 3  # set a Q3 time
    assert _quali_segment_reached(q, "HAM") == 2  # out in Q2
    assert _quali_segment_reached(q, "SAR") == 1  # out in Q1


def test_segment_reached_none_for_unknown_driver() -> None:
    assert _quali_segment_reached(_qres(), "XXX") is None


def test_grid_delta_is_grid_minus_quali() -> None:
    assert _quali_grid_delta(5, 2) == 3  # 3-place grid penalty
    assert _quali_grid_delta(1, 1) == 0
    assert _quali_grid_delta(2, 5) == -3  # gained places (others penalised)


def test_grid_delta_none_when_position_missing() -> None:
    assert _quali_grid_delta(None, 2) is None
    assert _quali_grid_delta(5, None) is None


def test_teammate_gap_is_symmetric_signed_seconds() -> None:
    q = _qres()
    # VER 1:09.0 best vs PER 1:09.4 best → VER 0.4s faster (negative).
    assert _quali_teammate_gap(q, "VER", "RBR") == pytest.approx(-0.4, abs=1e-6)
    assert _quali_teammate_gap(q, "PER", "RBR") == pytest.approx(0.4, abs=1e-6)


def test_teammate_gap_none_without_a_classified_teammate() -> None:
    q = _qres()
    assert _quali_teammate_gap(q, "HAM", "MER") is None  # solo MER entry here


# ── T3: pure practice helpers ──────────────────────────────────────────────


def test_laps_count_counts_all_driver_laps() -> None:
    laps = _laps([("VER", 90.0, 1, True), ("VER", 200.0, 1, False), ("PER", 91.0, 1, True)])
    assert _practice_laps_count(laps, "VER") == 2
    assert _practice_laps_count(laps, "PER") == 1
    assert _practice_laps_count(laps, "XXX") == 0  # did not run


def test_best_pace_gap_is_driver_best_minus_session_best() -> None:
    laps = _laps([("VER", 90.0, 1, True), ("PER", 90.4, 1, True), ("HAM", 90.9, 1, True)])
    assert _practice_best_pace_gap(laps, "VER") == pytest.approx(0.0)  # session-fastest
    assert _practice_best_pace_gap(laps, "PER") == pytest.approx(0.4)


def test_best_pace_gap_ignores_inaccurate_laps() -> None:
    # VER's only fast lap is an out-lap (inaccurate) → falls back to the slow one.
    laps = _laps([("VER", 80.0, 1, False), ("VER", 90.0, 1, True), ("PER", 89.0, 1, True)])
    assert _practice_best_pace_gap(laps, "VER") == pytest.approx(1.0)


def test_best_pace_gap_none_without_accurate_lap() -> None:
    laps = _laps([("VER", 90.0, 1, False), ("PER", 91.0, 1, True)])
    assert _practice_best_pace_gap(laps, "VER") is None


def test_long_run_pace_uses_only_stints_of_min_length() -> None:
    # VER runs a 5-lap stint @ ~91; PER a 5-lap stint @ ~92 → VER ~1s faster than field median.
    ver = [("VER", 91.0 + i * 0.0, 2, True) for i in range(5)]
    per = [("PER", 92.0, 2, True) for _ in range(5)]
    laps = _laps([*ver, *per])
    # field median of {91, 92} = 91.5 → VER 91-91.5 = -0.5, PER 92-91.5 = +0.5
    assert _practice_long_run_pace(laps, "VER") == pytest.approx(-0.5)
    assert _practice_long_run_pace(laps, "PER") == pytest.approx(0.5)


def test_long_run_pace_none_when_no_qualifying_stint() -> None:
    # Only short runs (< MIN_LONG_RUN_LAPS) → no long run for anyone.
    laps = _laps([("VER", 91.0, 1, True), ("VER", 91.1, 1, True), ("PER", 92.0, 1, True)])
    assert _practice_long_run_pace(laps, "VER") is None


def test_loaded_returns_none_when_fastf1_never_loaded_the_data() -> None:
    from f1pred.data import _normalize_practice_laps, loaded

    class NoTimingData:
        results = "ok"

        @property
        def laps(self) -> object:
            raise RuntimeError("The data you are trying to access has not been loaded yet.")

    session = NoTimingData()
    assert loaded(session, "results") == "ok"
    assert loaded(session, "laps") is None
    assert loaded(session, "missing") is None
    # The practice loader hands that None on; it must come back as an empty frame.
    assert _normalize_practice_laps(loaded(session, "laps"), 0).empty


def test_quali_gap_is_never_negative_when_an_earlier_segment_beat_the_pole_lap() -> None:
    import pandas as pd

    from f1pred.data import _quali_gap_seconds

    class Quali:
        results = pd.DataFrame(
            {
                "Abbreviation": ["NOR", "RUS"],
                "Q1": pd.to_timedelta(["90.939s", "91.206s"]),
                "Q2": pd.to_timedelta(["89.207s", "86.745s"]),
                "Q3": pd.to_timedelta(["87.470s", "87.674s"]),
            }
        )

    pole = Quali.results["Q3"].min()
    assert _quali_gap_seconds(Quali(), "NOR", pole) == 0.0
    assert _quali_gap_seconds(Quali(), "RUS", pole) == 0.0


# ─── OpenF1 fallbacks for practice and race weather (spec 016) ───────────────


def test_practice_features_fall_back_to_openf1_when_fastf1_has_no_laps(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from f1pred import data, openf1

    empty = pd.DataFrame(columns=data.PRACTICE_LAP_COLUMNS)
    monkeypatch.setattr(data, "_load_practice_session_laps", lambda *_a: empty)
    monkeypatch.setattr(openf1, "practice_features", lambda _date: {"VER": {}})

    assert data._practice_features_by_driver(2026, 23, "2026-12-06") == {"VER": {}}
    # Without a race date there is nothing to look up.
    assert data._practice_features_by_driver(2026, 23) == {}


def test_race_was_wet_falls_back_to_openf1_then_to_dry(monkeypatch: pytest.MonkeyPatch) -> None:
    from f1pred import data, openf1

    class NoWeather:
        weather_data = None

    class Wet:
        weather_data = pd.DataFrame({"Rainfall": [False, True]})

    assert data.race_was_wet(Wet(), None) is True
    monkeypatch.setattr(openf1, "session_was_wet", lambda _date, _name: True)
    assert data.race_was_wet(NoWeather(), "2026-12-06") is True
    monkeypatch.setattr(openf1, "session_was_wet", lambda _date, _name: None)
    assert data.race_was_wet(NoWeather(), "2026-12-06") is False
    assert data.race_was_wet(NoWeather(), None) is False


def test_canonical_constructor_maps_ergast_names_to_the_history_names() -> None:
    from f1pred.data import canonical_constructor

    assert canonical_constructor("Red Bull", 2026) == "Red Bull Racing"
    assert canonical_constructor("Alpine F1 Team", 2026) == "Alpine"
    assert canonical_constructor("Cadillac F1 Team", 2026) == "Cadillac"
    assert canonical_constructor("RB F1 Team", 2026) == "Racing Bulls"
    assert canonical_constructor("RB F1 Team", 2024) == "RB"
    # Names that already match, and names nobody mapped, pass through.
    assert canonical_constructor("Red Bull Racing", 2026) == "Red Bull Racing"
    assert canonical_constructor("Haas F1 Team", 2026) == "Haas F1 Team"


def test_fill_quali_times_takes_missing_lap_times_from_openf1(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from f1pred import data, openf1

    qres = pd.DataFrame(
        {
            "DriverNumber": ["63", "11"],
            "Abbreviation": ["RUS", "PER"],
            "Q1": pd.to_timedelta([None, None]),
            "Q2": pd.to_timedelta([None, None]),
            "Q3": pd.to_timedelta([None, None]),
        }
    )
    monkeypatch.setattr(
        openf1,
        "qualifying_times",
        lambda _date: {63: (82.557, 82.079, 81.695), 11: (85.799, None, None)},
    )
    data.fill_quali_times(qres, "2026-11-29")

    assert qres["Q3"].iloc[0].total_seconds() == pytest.approx(81.695)
    assert pd.isna(qres["Q2"].iloc[1])
    assert data._quali_segment_reached(qres, "RUS") == 3
    assert data._quali_segment_reached(qres, "PER") == 1


def test_fill_quali_times_leaves_a_frame_with_times_alone(monkeypatch: pytest.MonkeyPatch) -> None:
    from f1pred import data, openf1

    qres = pd.DataFrame(
        {
            "DriverNumber": ["63"],
            "Q1": pd.to_timedelta([83.0], unit="s"),
            "Q2": pd.to_timedelta([None]),
            "Q3": pd.to_timedelta([None]),
        }
    )

    def must_not_be_called(_date: str) -> dict[int, tuple[float, float, float]]:
        raise AssertionError("OpenF1 was asked although lap times exist")

    monkeypatch.setattr(openf1, "qualifying_times", must_not_be_called)
    data.fill_quali_times(qres, "2026-11-29")
    data.fill_quali_times(None, "2026-11-29")
    assert qres["Q1"].iloc[0].total_seconds() == pytest.approx(83.0)
