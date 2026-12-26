"""Retrain from a published history: backtest, gate, final fit (spec 018).

The published model is fitted on every row, so it has no untouched test fold of its own. Its
evidence is the backtest: the same recipe, cut off earlier, scored on races it has not seen.
"""

from dataclasses import dataclass
from typing import Any

import pandas as pd

from f1pred.data import RACE_COLUMNS
from f1pred.evaluate import GateResult, Metrics, evaluate, rollout_gate
from f1pred.features import build_features
from f1pred.schema import FEATURE_NAMES
from f1pred.target import podium_label

TARGET = "podium"
_COLS = list(FEATURE_NAMES)


@dataclass(frozen=True)
class Folds:
    train: pd.DataFrame
    val: pd.DataFrame
    test: pd.DataFrame


@dataclass(frozen=True)
class Hits:
    """Podium places hit by the three most likely drivers, and by the first three on the grid."""

    model: int
    grid: int
    slots: int


@dataclass(frozen=True)
class Backtest:
    candidate: Metrics
    candidate_hits: Hits
    incumbent: Metrics | None
    incumbent_hits: Hits | None
    gate: GateResult | None
    best_iteration: int
    n_train: int
    n_test: int
    test_rounds: list[int]
    season: int


def labelled_features(races: pd.DataFrame) -> pd.DataFrame:
    """Features plus the podium label, for every row with a complete feature set."""
    feats = build_features(races)
    target = podium_label(races, position_col="finish_position").reindex(feats.index)
    return feats.assign(**{TARGET: target})


def served_features(races: pd.DataFrame, season: int, rounds: list[int]) -> pd.DataFrame:
    """Features of the given races built the way inference builds them: only earlier races as
    history, the race itself with placeholder results. Labels come from the real results."""
    frames = []
    for rnd in rounds:
        target = races[(races["year"] == season) & (races["round"] == rnd)].copy()
        past = races[
            (races["year"] < season) | ((races["year"] == season) & (races["round"] < rnd))
        ]
        target["points"] = 0.0
        target["finish_position"] = 0.0
        feats = build_features(pd.concat([past.loc[:, RACE_COLUMNS], target.loc[:, RACE_COLUMNS]]))
        frames.append(feats[(feats["year"] == season) & (feats["round"] == rnd)])
    served = pd.concat(frames)
    label = podium_label(races, position_col="finish_position").reindex(served.index)
    return served.assign(**{TARGET: label})


def backtest_folds(
    data: pd.DataFrame, *, train_through_round: int, val_through_round: int
) -> tuple[Folds, int]:
    """Cut the last season in three: early rounds join the training data, the next ones are the
    early-stopping fold, the rest is the test fold. Returns the folds and that season."""
    if not train_through_round < val_through_round:
        raise ValueError("train_through_round must be smaller than val_through_round")
    season = int(data["year"].max())
    last = data["year"] == season
    folds = Folds(
        train=data[~last | (data["round"] <= train_through_round)],
        val=data[last & data["round"].between(train_through_round + 1, val_through_round)],
        test=data[last & (data["round"] > val_through_round)],
    )
    for name in ("train", "val", "test"):
        if getattr(folds, name).empty:
            raise ValueError(f"the {name} fold is empty: season {season} has too few rounds")
    return folds, season


def podium_hits(scored: pd.DataFrame, proba: Any) -> Hits:
    """Count podium places hit per race. `scored` needs year, round, grid_position and the label."""
    frame = scored.assign(_p=proba)
    model = grid = slots = 0
    for _, race in frame.groupby(["year", "round"]):
        on_podium = set(race.index[race[TARGET] == 1])
        model += len(set(race.nlargest(3, "_p").index) & on_podium)
        grid += len(set(race.nsmallest(3, "grid_position").index) & on_podium)
        slots += 3
    return Hits(model=model, grid=grid, slots=slots)


def _proba(model: Any, frame: pd.DataFrame) -> Any:
    return model.predict_proba(frame.loc[:, _COLS].astype(float))[:, 1]


def run_backtest(
    races: pd.DataFrame,
    *,
    incumbent: Any | None = None,
    train_through_round: int = 8,
    val_through_round: int = 12,
) -> Backtest:
    """Train a candidate on the early part of the data and score it, and the incumbent if given,
    on the last season's remaining races."""
    from f1pred.train import train_podium  # noqa: PLC0415 — keeps xgboost out of light imports

    data = labelled_features(races)
    folds, season = backtest_folds(
        data, train_through_round=train_through_round, val_through_round=val_through_round
    )
    model = train_podium(
        folds.train[_COLS], folds.train[TARGET], folds.val[_COLS], folds.val[TARGET]
    )
    test_rounds = sorted(int(r) for r in folds.test["round"].unique())
    served = served_features(races, season, test_rounds)

    candidate = evaluate(model, served[_COLS], served[TARGET])
    candidate_hits = podium_hits(served, _proba(model, served))
    incumbent_metrics = incumbent_hits = gate = None
    if incumbent is not None:
        incumbent_metrics = evaluate(incumbent, served[_COLS], served[TARGET])
        incumbent_hits = podium_hits(served, _proba(incumbent, served))
        gate = rollout_gate(candidate, incumbent_metrics)
    return Backtest(
        candidate=candidate,
        candidate_hits=candidate_hits,
        incumbent=incumbent_metrics,
        incumbent_hits=incumbent_hits,
        gate=gate,
        best_iteration=int(model.best_iteration),
        n_train=len(folds.train),
        n_test=len(served),
        test_rounds=test_rounds,
        season=season,
    )


def fit_final(races: pd.DataFrame, *, n_estimators: int) -> tuple[Any, int]:
    """Fit on every labelled row with a fixed number of trees (no early stopping: there is no
    later data to stop on). Returns the model and the number of rows."""
    from xgboost.sklearn import XGBClassifier  # noqa: PLC0415

    from f1pred.train import DEFAULT_PARAMS, scale_pos_weight  # noqa: PLC0415

    data = labelled_features(races)
    params = {**DEFAULT_PARAMS, "n_estimators": n_estimators}
    model = XGBClassifier(**params, scale_pos_weight=scale_pos_weight(data[TARGET]))
    model.fit(data[_COLS].astype(float), data[TARGET], verbose=False)
    return model, len(data)


def _row(label: str, metrics: Metrics, hits: Hits) -> str:
    return (
        f"| {label} | {metrics['log_loss']:.3f} | {metrics['roc_auc']:.3f} "
        f"| {hits.model} of {hits.slots} |"
    )


def render_card(
    version: str, bt: Backtest, *, n_rows: int, n_estimators: int, seasons: str, incumbent: str
) -> str:
    """Model card for a model fitted on all rows; the backtest is its evidence."""
    rounds = f"{bt.test_rounds[0]}–{bt.test_rounds[-1]}"
    lines = [_row(f"candidate ({version} recipe)", bt.candidate, bt.candidate_hits)]
    if bt.incumbent is not None and bt.incumbent_hits is not None:
        lines.append(_row(f"incumbent ({incumbent})", bt.incumbent, bt.incumbent_hits))
    gate = bt.gate["reason"] if bt.gate is not None else "no incumbent given"
    return f"""# Model Card — Podium Predictor `{version}`

Binary XGBoost classifier: probability a driver finishes on the podium (P≤3).

## Data

- Source: the published race history (results and qualifying from Jolpica, practice laps and
  rain from OpenF1; rows before 2026 round 12 were built with FastF1).
- Seasons: {seasons}. Rows with a complete feature set: {n_rows}.
- Features (pre-race only): {", ".join(f"`{c}`" for c in FEATURE_NAMES)}.
- `constructor_form` is aggregated per race since this version, so a driver no longer sees the
  team-mate's result of the race being predicted.

## How this model was fitted

On every row, with {n_estimators} trees and no early stopping. It therefore has no untouched test
fold of its own. The evidence is a backtest of the same recipe with an earlier cut-off.

## Backtest

Season {bt.season}: rounds ≤ 8 joined the training data, rounds 9–12 were the early-stopping fold,
rounds {rounds} ({len(bt.test_rounds)} races, {bt.n_test} driver rows) were scored. Features were
built the way they are served: only earlier races as history.

| model | log_loss | roc_auc | podium places hit |
| ----- | -------- | ------- | ----------------- |
{chr(10).join(lines)}

Grid baseline (the first three on the grid): {bt.candidate_hits.grid} of {bt.candidate_hits.slots}.

Roll-out gate: {gate}.

{len(bt.test_rounds)} races are a small sample: a difference of one or two podium places is noise.
The measurable gain of a retrain is in the probabilities (log-loss), not in the podium tips.

## What the probability means

Each driver is scored as an independent yes/no problem, so the raw outputs of a race do not sum to
three. The Read-API shifts them by one additive offset in log-odds space so that they do
(`@f1/shared/podium-normalize`). That is a normalisation onto a known constraint, not a learned
calibration.

## Limitations

Imbalanced target (~15 % podium). Qualifying without lap times (2026 round 22) is dropped. Practice
long-run pace from OpenF1 follows FastF1's definition closely but not exactly (correlation
0.96–0.99). No hyper-parameter search.

## Cost

Training is local and takes seconds; the bundle is under 1 MB in S3.
"""
