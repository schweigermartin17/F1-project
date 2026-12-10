"""Jolpica as the source of results and qualifying (spec 025). No network."""

from typing import Any

import pandas as pd
import pytest

from f1pred import jolpica


def _doc(race: dict[str, Any] | None) -> dict[str, Any]:
    return {"MRData": {"RaceTable": {"Races": [race] if race else []}}}


def _driver(code: str) -> dict[str, str]:
    return {"code": code, "familyName": code.title()}


QUALI = _doc(
    {
        "raceName": "Abu Dhabi Grand Prix",
        "date": "2026-12-06",
        "QualifyingResults": [
            {
                "number": "6",
                "position": "1",
                "Driver": _driver("HAD"),
                "Constructor": {"name": "Red Bull"},
                "Q1": "1:24.544",
                "Q2": "1:24.110",
                "Q3": "1:23.956",
            },
            {
                "number": "11",
                "position": "22",
                "Driver": _driver("PER"),
                "Constructor": {"name": "Cadillac F1 Team"},
                "Q1": "1:26.994",
            },
        ],
    }
)

RESULTS = _doc(
    {
        "raceName": "Abu Dhabi Grand Prix",
        "date": "2026-12-06",
        "Results": [
            {
                "position": "1",
                "grid": "4",
                "points": "25",
                "Driver": _driver("VER"),
                "Constructor": {"name": "Red Bull"},
            },
            {
                "position": "20",
                "grid": "0",
                "points": "0",
                "Driver": {"familyName": "Nocode"},
                "Constructor": {"name": "Audi"},
            },
        ],
    }
)


def test_lap_seconds_parses_minutes_and_rejects_noise() -> None:
    assert jolpica.lap_seconds("1:24.544") == pytest.approx(84.544)
    assert jolpica.lap_seconds("58.123") == pytest.approx(58.123)
    assert jolpica.lap_seconds("") is None
    assert jolpica.lap_seconds(None) is None
    assert jolpica.lap_seconds("n/a") is None


def test_qualifying_returns_the_frame_the_feature_helpers_expect() -> None:
    urls: list[str] = []

    def fetch(url: str) -> Any:
        urls.append(url)
        return QUALI

    loaded = jolpica.qualifying(2026, 23, fetch)
    assert loaded is not None
    frame, meta = loaded
    assert urls == ["https://api.jolpi.ca/ergast/f1/2026/23/qualifying.json?limit=100"]
    assert meta == jolpica.RaceMeta(name="Abu Dhabi Grand Prix", date="2026-12-06")
    assert list(frame["Abbreviation"]) == ["HAD", "PER"]
    assert list(frame["Position"]) == [1, 22]
    assert frame["Q3"].iloc[0].total_seconds() == pytest.approx(83.956)
    # A segment the driver did not reach is a missing time, not zero.
    assert pd.isna(frame["Q2"].iloc[1])


def test_qualifying_is_none_when_jolpica_has_none() -> None:
    assert jolpica.qualifying(2026, 23, lambda _url: _doc(None)) is None
    assert jolpica.qualifying(2026, 23, lambda _url: {"detail": "error"}) is None


def test_race_results_keep_the_classification_and_fall_back_for_a_missing_code() -> None:
    loaded = jolpica.race_results(2026, 23, lambda _url: RESULTS)
    assert loaded is not None
    frame, meta = loaded
    assert meta.date == "2026-12-06"
    assert list(frame["Abbreviation"]) == ["VER", "NOC"]
    assert list(frame["GridPosition"]) == [4, 0]
    assert list(frame["Points"]) == [25.0, 0.0]
    assert jolpica.race_results(2027, 1, lambda _url: _doc(None)) is None


def test_rounds_for_year_lists_the_calendar() -> None:
    doc = {"MRData": {"RaceTable": {"Races": [{"round": "2"}, {"round": "1"}, {"round": "x"}]}}}
    assert jolpica.rounds_for_year(2026, lambda _url: doc) == [1, 2]
    assert jolpica.rounds_for_year(2026, lambda _url: None) == []
