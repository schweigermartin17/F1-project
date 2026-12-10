"""Podium probabilities of one race, normalised to the three podium places.

Python mirror of `@f1/shared/podium-normalize.ts` (same pattern as `layout.py` ↔ `s3-layout.ts`):
one additive offset in log-odds space so the field sums to three. The Read-API serves these
values, so the explanation text has to name them too, not the raw model output (spec 018).
"""

import math
from collections.abc import Sequence

PODIUM_SLOTS = 3
_EPS = 1e-12
_TOLERANCE = 1e-9
_MAX_ITERATIONS = 200


def _logit(p: float) -> float:
    c = 0.5 if not math.isfinite(p) else min(1 - _EPS, max(_EPS, p))
    return math.log(c / (1 - c))


def _sigmoid(z: float) -> float:
    if z >= 0:
        return 1 / (1 + math.exp(-z))
    e = math.exp(z)
    return e / (1 + e)


def normalize_podium_probabilities(
    probabilities: Sequence[float], slots: int = PODIUM_SLOTS
) -> list[float]:
    """Shift every probability by the same log-odds offset so they sum to `slots`.
    The ranking is preserved. A field no larger than `slots` gets 1.0 each."""
    n = len(probabilities)
    if n == 0:
        return []
    if n <= slots:
        return [1.0] * n
    logits = [_logit(p) for p in probabilities]
    lo, hi, mid = -100.0, 100.0, 0.0
    for _ in range(_MAX_ITERATIONS):
        mid = (lo + hi) / 2
        total = sum(_sigmoid(z + mid) for z in logits)
        if abs(total - slots) < _TOLERANCE:
            break
        if total < slots:
            lo = mid
        else:
            hi = mid
    return [min(1.0, max(0.0, _sigmoid(z + mid))) for z in logits]
