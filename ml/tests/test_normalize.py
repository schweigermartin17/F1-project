"""Python mirror of the site's podium normalisation (spec 018)."""

import pytest

from f1pred.normalize import normalize_podium_probabilities


def test_normalised_field_sums_to_three_and_keeps_the_ranking() -> None:
    raw = [0.9, 0.88, 0.8, 0.75, 0.7, 0.5, 0.2, 0.05, 0.01, 0.01]
    out = normalize_podium_probabilities(raw)
    assert sum(out) == pytest.approx(3.0, abs=1e-6)
    assert out == sorted(out, reverse=True)
    assert out[0] < raw[0]  # an over-allocated field is scaled down


def test_small_and_empty_fields() -> None:
    assert normalize_podium_probabilities([]) == []
    assert normalize_podium_probabilities([0.2, 0.9, 0.4]) == [1.0, 1.0, 1.0]


def test_matches_the_typescript_implementation_on_a_fixed_field() -> None:
    # Reference values computed with @f1/shared/podium-normalize.ts for the same input.
    out = normalize_podium_probabilities([0.9, 0.88, 0.8, 0.75, 0.7, 0.5, 0.2, 0.05, 0.01, 0.01])
    expected = [
        0.705305,
        0.661032,
        0.515435,
        0.443759,
        0.382905,
        0.210065,
        0.062337,
        0.013803,
        0.002679,
        0.002679,
    ]
    assert out == pytest.approx(expected, abs=1e-6)
