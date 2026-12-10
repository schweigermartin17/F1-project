#!/usr/bin/env python3
"""Watchdog (spec 019): is everything there that should be there after a race weekend?

    F1_PREDICTIONS_API=https://… python3 ops/waechter.py            # check, remind on new problems
    F1_PREDICTIONS_API=https://… python3 ops/waechter.py --dry-run  # check and print only

Compares the races of the last three weeks with what the public API serves and checks that both
sites answer. A new problem becomes one reminder in the Apple Reminders list "Zentrale"; a problem
already reported stays quiet. Standard library only, no AWS credentials, no private data.
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from collections.abc import Callable, Iterable
from datetime import date, datetime
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

SITES = {
    "Vorhersage-Seite": "https://f1-predictor-rho.vercel.app/",
    "Saison-Seite": "https://f1-project-zeta.vercel.app/",
    "Sporthub": "https://sport.schweiger.business/",
}
CALENDAR_URL = "https://api.jolpi.ca/ergast/f1/{year}.json"
#: A race is checked from the day after it until this many days later.
LOOKBACK_DAYS = 21
REMINDER_LIST = "Zentrale"
DEFAULT_STATE = "~/Library/Application Support/f1-waechter/state.json"
USER_AGENT = "f1-waechter/1.0"

Race = tuple[int, str, str]  # round, ISO date, name
Problem = tuple[str, str]  # stable key, one German sentence


def find_problems(
    today: date,
    schedule: Iterable[Race],
    has_prediction: Callable[[int, str], bool],
    evaluated_rounds: set[int],
    site_status: dict[str, int | None],
) -> list[Problem]:
    """What should exist but does not. Pure."""
    problems: list[Problem] = []
    for rnd, iso, name in sorted(schedule):
        age = (today - date.fromisoformat(iso)).days
        if not 1 <= age <= LOOKBACK_DAYS:
            continue
        season = iso[:4]
        if not has_prediction(rnd, iso):
            problems.append(
                (
                    f"prediction-{season}-{rnd}",
                    f"{name} (Runde {rnd}): Die Vorhersage fehlt.",
                )
            )
        if rnd not in evaluated_rounds:
            problems.append(
                (
                    f"evaluation-{season}-{rnd}",
                    f"{name} (Runde {rnd}): Die Auswertung fehlt.",
                )
            )
    for label, status in site_status.items():
        if status != 200:
            shown = "keine Antwort" if status is None else f"Status {status}"
            problems.append((f"site-{label}", f"{label} antwortet nicht ({shown})."))
    return problems


def new_problems(
    problems: list[Problem], reported: set[str]
) -> tuple[list[Problem], set[str]]:
    """The problems not reported yet, and the keys to remember. A problem that disappeared is
    forgotten, so it is reported again should it come back. Pure."""
    current = {key for key, _ in problems}
    return [p for p in problems if p[0] not in reported], current


def reminder_text(problems: list[Problem]) -> tuple[str, str]:
    """Title and body of the reminder for a non-empty list of problems. Pure."""
    title = (
        f"F1: {problems[0][1]}"
        if len(problems) == 1
        else f"F1: {len(problems)} Dinge fehlen"
    )
    body = "\n".join(sentence for _, sentence in problems)
    return title, body


# ── The shell around the pure part ───────────────────────────────────────────


def _get(url: str) -> tuple[int | None, bytes]:
    try:
        req = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*"})  # noqa: S310
        with urlopen(req, timeout=20) as res:  # noqa: S310 — fixed https hosts
            return res.status, res.read()
    except HTTPError as exc:
        return exc.code, b""
    except (URLError, TimeoutError, OSError):
        return None, b""


def load_schedule(year: int) -> list[Race] | None:
    status, body = _get(CALENDAR_URL.format(year=year))
    if status != 200:
        return None
    races = json.loads(body)["MRData"]["RaceTable"]["Races"]
    return [(int(r["round"]), str(r["date"]), str(r["raceName"])) for r in races]


def load_evaluated_rounds(api: str, year: int) -> set[int] | None:
    status, body = _get(f"{api}/evaluations?season={year}")
    if status == 404:
        return set()
    if status != 200:
        return None
    return {int(r["round"]) for r in json.loads(body).get("races", [])}


AS_REMINDER = """
on run argv
  set {t, n, lname} to argv
  tell application "Reminders"
    if not (exists list lname) then make new list with properties {name:lname}
    make new reminder at end of list lname with properties ¬
      {name:t, body:n, remind me date:(current date) + 60}
  end tell
end run
"""


def remind(title: str, body: str) -> None:
    subprocess.run(  # noqa: S603 — fixed program, values only as arguments
        ["/usr/bin/osascript", "-", title, body, REMINDER_LIST],
        input=AS_REMINDER,
        text=True,
        capture_output=True,
        timeout=60,
        check=True,
    )


def log(message: str) -> None:
    print(f"{datetime.now().isoformat(timespec='seconds')} {message}", flush=True)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--dry-run", action="store_true", help="print, write no reminder or state"
    )
    parser.add_argument("--today", help="pretend it is this ISO date (for testing)")
    args = parser.parse_args(argv)

    api = os.environ.get("F1_PREDICTIONS_API", "").rstrip("/")
    if not api:
        log("F1_PREDICTIONS_API is not set")
        return 2
    today = date.fromisoformat(args.today) if args.today else date.today()

    # Races of the last three weeks can belong to last year's season in early January.
    schedule: list[Race] = []
    evaluated: dict[str, set[int]] = {}
    for year in sorted(
        {today.year, (today.fromordinal(today.toordinal() - LOOKBACK_DAYS)).year}
    ):
        races = load_schedule(year)
        rounds = load_evaluated_rounds(api, year)
        if races is None or rounds is None:
            # Without the calendar or the API's answer nothing can be said; stay silent (AC-4).
            log(f"could not load calendar or evaluations for {year}, no check today")
            return 0
        schedule += races
        evaluated[str(year)] = rounds

    def has_prediction(rnd: int, iso: str) -> bool:
        status, _ = _get(f"{api}/predictions?race_date={iso}&round={rnd}")
        return status == 200

    problems: list[Problem] = []
    for year, rounds in evaluated.items():
        problems += find_problems(
            today,
            [r for r in schedule if r[1].startswith(year)],
            has_prediction,
            rounds,
            {},
        )
    problems += find_problems(
        today, [], has_prediction, set(), {k: _get(u)[0] for k, u in SITES.items()}
    )

    state_path = Path(os.environ.get("F1_WAECHTER_STATE", DEFAULT_STATE)).expanduser()
    reported: set[str] = set()
    if state_path.exists():
        reported = set(json.loads(state_path.read_text()).get("reported", []))
    fresh, current = new_problems(problems, reported)

    log(f"{len(problems)} problem(s), {len(fresh)} new")
    for _, sentence in problems:
        log(f"  {sentence}")
    if args.dry_run:
        return 0
    if fresh:
        remind(*reminder_text(fresh))
        log("reminder written")
    state_path.parent.mkdir(parents=True, exist_ok=True)
    state_path.write_text(json.dumps({"reported": sorted(current)}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
