"""Backtest, gate and final fit of a retrain (spec 018). Synthetic races, no network."""

import numpy as np
import pandas as pd
import pytest

from f1pred.data import RACE_COLUMNS
from f1pred.retrain import (
    TARGET,
    backtest_folds,
    fit_final,
    labelled_features,
    podium_hits,
    render_card,
    run_backtest,
    served_features,
)


def _races(seasons: tuple[int, ...] = (2024, 2025, 2026), rounds: int = 16) -> pd.DataFrame:
    """Ten drivers in five teams; the grid mostly decides the result."""
    rng = np.random.default_rng(7)
    rows = []
    for year in seasons:
        for rnd in range(1, rounds + 1):
            order = np.argsort(np.arange(10) + rng.normal(0, 1.5, 10))
            grid = np.empty(10, dtype=int)
            grid[order] = np.arange(1, 11)
            finish_order = np.argsort(grid + rng.normal(0, 1.2, 10))
            finish = np.empty(10, dtype=int)
            finish[finish_order] = np.arange(1, 11)
            points = {1: 25, 2: 18, 3: 15, 4: 12, 5: 10, 6: 8, 7: 6, 8: 4, 9: 2, 10: 1}
            for d in range(10):
                rows.append(
                    {
                        "year": year,
                        "round": rnd,
                        "driver": f"D{d:02d}",
                        "constructor": f"T{d // 2}",
                        "circuit": f"C{rnd % 6}",
                        "grid_position": int(grid[d]),
                        "quali_gap_to_pole_s": float((grid[d] - 1) * 0.1),
                        "is_wet": False,
                        "quali_segment_reached": 3 if grid[d] <= 6 else 2,
                        "quali_grid_delta": 0,
                        "quali_teammate_gap_s": 0.0,
                        "practice_best_pace_gap_s": float(grid[d] * 0.1),
                        "practice_long_run_pace_s": 0.0,
                        "practice_laps_count": 60,
                        "points": float(points[int(finish[d])]),
                        "finish_position": float(finish[d]),
                    }
                )
    return pd.DataFrame(rows, columns=RACE_COLUMNS)


RACES = _races()


def test_backtest_folds_cut_the_last_season_in_three() -> None:
    folds, season = backtest_folds(
        labelled_features(RACES), train_through_round=8, val_through_round=12
    )
    assert season == 2026
    assert folds.train["year"].min() == 2024
    assert folds.train[folds.train["year"] == 2026]["round"].max() == 8
    assert sorted(folds.val["round"].unique()) == [9, 10, 11, 12]
    assert folds.test["round"].min() == 13
    assert set(folds.test["year"]) == {2026}


def test_backtest_folds_reject_a_season_that_is_too_short() -> None:
    short = labelled_features(_races(rounds=10))
    with pytest.raises(ValueError, match="test fold is empty"):
        backtest_folds(short, train_through_round=8, val_through_round=12)
    with pytest.raises(ValueError, match="smaller"):
        backtest_folds(short, train_through_round=8, val_through_round=8)


def test_served_features_do_not_depend_on_the_result_of_the_scored_race() -> None:
    served = served_features(RACES, 2026, [13])
    tampered = RACES.copy()
    mask = (tampered["year"] == 2026) & (tampered["round"] == 13)
    tampered.loc[mask, "points"] = tampered.loc[mask, "points"].to_numpy()[::-1]
    again = served_features(tampered, 2026, [13])
    pd.testing.assert_frame_equal(served.drop(columns=TARGET), again.drop(columns=TARGET))
    # The label still comes from the real result.
    assert served[TARGET].sum() == 3


def test_podium_hits_counts_model_and_grid_per_race() -> None:
    scored = pd.DataFrame(
        {
            "year": [2026] * 4,
            "round": [1] * 4,
            "grid_position": [1, 2, 3, 4],
            TARGET: [1, 1, 0, 1],
        }
    )
    hits = podium_hits(scored, [0.9, 0.1, 0.8, 0.7])
    assert (hits.model, hits.grid, hits.slots) == (2, 2, 3)


def test_run_backtest_scores_candidate_and_incumbent_and_applies_the_gate() -> None:
    incumbent, _ = fit_final(_races(seasons=(2024,)), n_estimators=5)
    bt = run_backtest(RACES, incumbent=incumbent)
    assert bt.season == 2026
    assert bt.test_rounds == [13, 14, 15, 16]
    assert bt.candidate_hits.slots == 12
    assert bt.incumbent is not None and bt.gate is not None
    assert 0.5 < bt.candidate["roc_auc"] <= 1.0
    assert bt.gate["passes"] == (
        bt.candidate["roc_auc"] > bt.incumbent["roc_auc"]
        and bt.candidate["log_loss"] < bt.incumbent["log_loss"]
    )

    alone = run_backtest(RACES)
    assert alone.incumbent is None and alone.gate is None


def test_fit_final_uses_every_row_and_the_given_number_of_trees() -> None:
    model, n_rows = fit_final(RACES, n_estimators=12)
    assert n_rows == len(labelled_features(RACES))
    assert model.get_booster().num_boosted_rounds() == 12


def test_render_card_states_the_backtest_and_how_the_model_was_fitted() -> None:
    incumbent, _ = fit_final(_races(seasons=(2024,)), n_estimators=5)
    bt = run_backtest(RACES, incumbent=incumbent)
    card = render_card(
        "0.3.0", bt, n_rows=480, n_estimators=40, seasons="2024–2026", incumbent="0.2.2"
    )
    assert "`0.3.0`" in card
    assert "no untouched test" in card
    assert "incumbent (0.2.2)" in card
    assert f"{bt.candidate_hits.model} of 12" in card
    assert "Roll-out gate:" in card
