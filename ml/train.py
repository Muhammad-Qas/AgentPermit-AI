"""Reproducible synthetic sessions; group split, validation-only threshold selection."""

import argparse
import csv
import hashlib
import json
import platform
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import sklearn
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from app.features import FEATURES, build_features

ROOT = Path(__file__).resolve().parents[1]


def generate(seed):
    rng = np.random.default_rng(seed)
    rows = []
    families = ["routine", "legitimate_burst", "rapid_scan", "unusual_volume", "after_denials"]
    probabilities = [0.49, 0.16, 0.16, 0.12, 0.07]
    for group in range(240):
        family = rng.choice(families, p=probabilities)
        history = []
        t = 1700000000.0 + group * 10000
        onset = int(rng.integers(4, 11))
        for step in range(int(rng.integers(23, 49))):
            risky = family not in ("routine", "legitimate_burst") and step >= onset
            fast = (family == "legitimate_burst" and onset <= step <= onset + int(7)) or (
                family == "rapid_scan" and risky
            )
            gap = rng.lognormal(0.7 if fast else 3.5, 0.85)
            t += max(0.05, gap)
            # A latent episode label, not a deterministic rule on a feature.
            records = int(
                np.clip(
                    rng.poisson(1.4 if not (risky and family == "unusual_volume") else 5.2) + 1, 1, 10
                )
            )
            category = str(rng.choice(["PUBLIC", "INTERNAL"], p=[0.45, 0.55]))
            variety = 10 if (risky and family == "rapid_scan") else 4
            resource = category + str(rng.integers(variety))
            tool = str(
                rng.choice(["read_document", "create_draft", "export_summary"], p=[0.8, 0.14, 0.06])
            )
            denied = bool(rng.random() < (0.30 if family == "after_denials" and risky else 0.025))
            event = dict(
                ts=t,
                tool=tool,
                resource_id=resource,
                category=category,
                records=records,
                decision="BLOCK" if denied else "ALLOW",
            )
            x = build_features(t, history, event)
            if not denied:
                rows.append([group, family, step, *x, int(risky)])
            history.append(
                {**event, "resource_id": "[redacted]", "category": "UNKNOWN"} if denied else event
            )
    return rows


def scores(model, X):
    return model.predict_proba(X)[:, list(model.classes_).index(1)]


def metrics(y, p, threshold):
    pred = p >= threshold
    return {
        "accuracy": float(accuracy_score(y, pred)),
        "precision": float(precision_score(y, pred, zero_division=0)),
        "recall": float(recall_score(y, pred, zero_division=0)),
        "f1": float(f1_score(y, pred, zero_division=0)),
        "average_precision": float(average_precision_score(y, p)),
        "roc_auc": float(roc_auc_score(y, p)),
        "confusion_matrix": confusion_matrix(y, pred, labels=[0, 1]).tolist(),
        "review_rate": float(pred.mean()),
    }


def train(output, seed=42):
    output = Path(output)
    output.mkdir(parents=True, exist_ok=True)
    rows = generate(seed)
    dataset = output / "synthetic_features.csv"
    with dataset.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["group", "scenario_family", "step", *FEATURES, "risk_label"])
        w.writerows(rows)
    rng = np.random.default_rng(seed + 1)
    groups = rng.permutation(240)
    split = {"train": set(groups[:168]), "validation": set(groups[168:204]), "test": set(groups[204:])}
    parts = {k: ([r for r in rows if r[0] in g]) for k, g in split.items()}
    X = {k: np.array([r[3:-1] for r in v], dtype=float) for k, v in parts.items()}
    y = {k: np.array([r[-1] for r in v]) for k, v in parts.items()}
    models = {
        "Dummy baseline": DummyClassifier(strategy="prior"),
        "Logistic regression": make_pipeline(
            StandardScaler(),
            LogisticRegression(max_iter=500, random_state=seed, class_weight="balanced"),
        ),
        "Random forest": RandomForestClassifier(
            n_estimators=100,
            max_depth=8,
            min_samples_leaf=8,
            random_state=seed,
            n_jobs=1,
            class_weight="balanced",
        ),
    }
    comparisons = {}
    thresholds = {}
    for name, model in models.items():
        model.fit(X["train"], y["train"])
        p = scores(model, X["validation"])
        threshold = max(
            np.linspace(0.1, 0.9, 81), key=lambda t: f1_score(y["validation"], p >= t, zero_division=0)
        )
        thresholds[name] = float(threshold)
        comparisons[name] = metrics(y["validation"], p, threshold)
    selected = max(
        (k for k in models if k != "Dummy baseline"), key=lambda k: comparisons[k]["average_precision"]
    )
    chosen = models[selected]
    threshold = thresholds[selected]
    modelpath = output / "risk_model.joblib"
    joblib.dump(chosen, modelpath)
    report = {
        "selected_model": selected,
        "threshold": threshold,
        "seed": seed,
        "dataset_rows": len(rows),
        "group_count": 240,
        "features": FEATURES,
        "splits": {
            k: {"groups": len(split[k]), "rows": len(y[k]), "positive": int(y[k].sum())} for k in split
        },
        "validation": comparisons,
        "test": metrics(y["test"], scores(chosen, X["test"]), threshold),
        "synthetic_only": True,
        "selection": "Validation average precision; F1 threshold on validation; test only for selected model.",
        "limitation": "Synthetic episode labels; not validated on real-world agent behavior.",
    }
    meta = {
        "model_version": "synthetic-v0.1",
        "features": FEATURES,
        "threshold": threshold,
        "selected_model": selected,
        "sklearn_version": sklearn.__version__,
        "python": platform.python_version(),
        "model_sha256": hashlib.sha256(modelpath.read_bytes()).hexdigest(),
        "dataset_sha256": hashlib.sha256(dataset.read_bytes()).hexdigest(),
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "training_medians": np.median(X["train"], axis=0).tolist(),
    }
    for name, data in [("metrics.json", report), ("metadata.json", meta)]:
        (output / name).write_text(json.dumps(data, indent=2), encoding="utf-8")
    print(
        json.dumps(
            {"selected": selected, "threshold": threshold, "rows": len(rows), "test": report["test"]},
            indent=2,
        )
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default=ROOT / "artifacts")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    train(args.output, args.seed)
