"""Retrain the podium model from a published history (spec 018).

    cd ml
    .venv/bin/python scripts/retrain.py --from-version 0.2.2 --target-version 0.3.0
    .venv/bin/python scripts/retrain.py --from-version 0.2.2 --target-version 0.3.0 --publish

Reads `models/<from-version>/{history.csv,model.json}` from S3 (or local files via
`--history-file` / `--incumbent-file`), runs the backtest, applies the roll-out gate against the
incumbent and fits the final model on every row. The bundle is always written to
`artifacts/<target-version>/`; it is uploaded only with `--publish` and a passed gate.

After publishing, set `ACTIVE_MODEL_VERSION` in `infra/lib/pipeline-stack.ts`, add the version to
`MODEL_PROVENANCE` in `@f1/shared`, and deploy `F1-Pipeline`.

Not part of CI: it needs xgboost and, without the file options, AWS credentials. The logic it
wraps (`f1pred.retrain`) is covered by the test suite.
"""

import argparse
import io
import logging
import os
import sys
import tempfile
from pathlib import Path
from typing import Any

import pandas as pd

from f1pred.artifact import publish
from f1pred.layout import model_artifact_key, model_history_key
from f1pred.retrain import fit_final, render_card, run_backtest

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("retrain")


def _load_incumbent(path: str) -> Any:
    from xgboost import XGBClassifier

    model = XGBClassifier()
    model.load_model(path)
    return model


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--from-version", help="published version to read history and model from")
    parser.add_argument("--history-file", help="local history.csv instead of S3")
    parser.add_argument("--incumbent-file", help="local model.json of the incumbent instead of S3")
    parser.add_argument("--target-version", required=True, help="version to write, e.g. 0.3.0")
    parser.add_argument("--bucket", help="S3 bucket (default: $F1_DATA_BUCKET)")
    parser.add_argument("--local-dir", default="artifacts", help="where to write the bundle")
    parser.add_argument("--publish", action="store_true", help="upload if the gate passes")
    args = parser.parse_args(argv)

    if args.target_version == args.from_version:
        parser.error("--target-version must differ from --from-version")
    bucket = args.bucket or os.environ.get("F1_DATA_BUCKET")
    needs_s3 = args.publish or not (args.history_file and args.incumbent_file)
    s3 = None
    if needs_s3:
        if not bucket or not args.from_version and not args.publish:
            parser.error("reading from S3 needs --from-version and a bucket")
        import boto3

        s3 = boto3.client("s3")

    if args.history_file:
        history = pd.read_csv(args.history_file)
    else:
        obj = s3.get_object(Bucket=bucket, Key=model_history_key(args.from_version))
        history = pd.read_csv(io.BytesIO(obj["Body"].read()))
    logger.info("history: %d rows, seasons %s", len(history), sorted(history["year"].unique()))

    if args.incumbent_file:
        incumbent = _load_incumbent(args.incumbent_file)
    else:
        with tempfile.NamedTemporaryFile(suffix=".json") as tmp:
            s3.download_file(bucket, model_artifact_key(args.from_version), tmp.name)
            incumbent = _load_incumbent(tmp.name)

    bt = run_backtest(history, incumbent=incumbent)
    logger.info(
        "backtest on %d rounds %s of %d: candidate log-loss %.3f, AUC %.3f, podium %d/%d",
        len(bt.test_rounds),
        bt.test_rounds,
        bt.season,
        bt.candidate["log_loss"],
        bt.candidate["roc_auc"],
        bt.candidate_hits.model,
        bt.candidate_hits.slots,
    )
    if bt.incumbent is not None and bt.incumbent_hits is not None and bt.gate is not None:
        logger.info(
            "incumbent: log-loss %.3f, AUC %.3f, podium %d/%d; grid baseline %d/%d",
            bt.incumbent["log_loss"],
            bt.incumbent["roc_auc"],
            bt.incumbent_hits.model,
            bt.incumbent_hits.slots,
            bt.incumbent_hits.grid,
            bt.incumbent_hits.slots,
        )
        logger.info("gate: %s", bt.gate["reason"])

    n_estimators = bt.best_iteration + 1
    model, n_rows = fit_final(history, n_estimators=n_estimators)
    seasons = f"{int(history['year'].min())}–{int(history['year'].max())}"
    card = render_card(
        args.target_version,
        bt,
        n_rows=n_rows,
        n_estimators=n_estimators,
        seasons=seasons,
        incumbent=args.from_version or Path(args.incumbent_file).name,
    )

    passed = bt.gate is not None and bt.gate["passes"]
    upload = args.publish and passed
    if args.publish and not passed:
        logger.warning("gate not passed: writing locally only, nothing is uploaded")
    out = publish(
        model,
        card,
        version=args.target_version,
        base_dir=args.local_dir,
        s3_client=s3 if upload else None,
        bucket=bucket if upload else None,
        history=history,
    )
    logger.info("bundle in %s (%d rows, %d trees)", out, n_rows, n_estimators)
    return 0 if passed or not args.publish else 1


if __name__ == "__main__":
    sys.exit(main())
