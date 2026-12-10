"""The watchdog's pure part (spec 019). The script lives outside the ml package, so it is loaded
by path."""

import importlib.util
from datetime import date
from pathlib import Path

_SPEC = importlib.util.spec_from_file_location(
    "waechter", Path(__file__).resolve().parents[2] / "ops" / "waechter.py"
)
assert _SPEC is not None and _SPEC.loader is not None
waechter = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(waechter)

SCHEDULE = [
    (21, "2026-11-22", "Las Vegas Grand Prix"),
    (22, "2026-11-29", "Qatar Grand Prix"),
    (23, "2026-12-06", "Abu Dhabi Grand Prix"),
]
SITES_OK = {"Vorhersage-Seite": 200, "Saison-Seite": 200}


def test_nothing_to_report_when_everything_is_there() -> None:
    problems = waechter.find_problems(
        date(2026, 12, 7), SCHEDULE, lambda _r, _d: True, {21, 22, 23}, SITES_OK
    )
    assert problems == []


def test_a_missing_prediction_and_evaluation_are_named_per_race() -> None:
    problems = waechter.find_problems(
        date(2026, 12, 7), SCHEDULE, lambda rnd, _d: rnd != 23, {21, 22}, SITES_OK
    )
    assert problems == [
        ("prediction-2026-23", "Abu Dhabi Grand Prix (Runde 23): Die Vorhersage fehlt."),
        ("evaluation-2026-23", "Abu Dhabi Grand Prix (Runde 23): Die Auswertung fehlt."),
    ]


def test_only_races_of_the_last_three_weeks_are_checked() -> None:
    nothing = lambda _r, _d: False  # noqa: E731
    # On race day itself the race is not expected yet; after three weeks it is no longer checked.
    assert waechter.find_problems(date(2026, 12, 6), SCHEDULE[2:], nothing, set(), {}) == []
    assert waechter.find_problems(date(2026, 12, 28), SCHEDULE[2:], nothing, set(), {}) == []
    assert len(waechter.find_problems(date(2026, 12, 27), SCHEDULE[2:], nothing, set(), {})) == 2


def test_a_site_that_does_not_answer_is_a_problem() -> None:
    problems = waechter.find_problems(
        date(2026, 7, 1),
        [],
        lambda _r, _d: True,
        set(),
        {"Saison-Seite": 500, "Vorhersage-Seite": None},
    )
    assert problems == [
        ("site-Saison-Seite", "Saison-Seite antwortet nicht (Status 500)."),
        ("site-Vorhersage-Seite", "Vorhersage-Seite antwortet nicht (keine Antwort)."),
    ]


def test_a_problem_is_reported_once_and_again_after_it_came_back() -> None:
    problem = ("prediction-2026-23", "Abu Dhabi Grand Prix (Runde 23): Die Vorhersage fehlt.")
    fresh, state = waechter.new_problems([problem], set())
    assert fresh == [problem]
    fresh, state = waechter.new_problems([problem], state)
    assert fresh == []
    fresh, state = waechter.new_problems([], state)
    assert state == set()
    fresh, state = waechter.new_problems([problem], state)
    assert fresh == [problem]


def test_reminder_text_for_one_and_for_several_problems() -> None:
    one = [("a", "Qatar Grand Prix (Runde 22): Die Vorhersage fehlt.")]
    assert waechter.reminder_text(one) == (
        "F1: Qatar Grand Prix (Runde 22): Die Vorhersage fehlt.",
        "Qatar Grand Prix (Runde 22): Die Vorhersage fehlt.",
    )
    title, body = waechter.reminder_text(
        one + [("b", "Saison-Seite antwortet nicht (Status 500).")]
    )
    assert title == "F1: 2 Dinge fehlen"
    assert body.count("\n") == 1
