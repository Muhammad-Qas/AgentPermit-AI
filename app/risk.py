import hashlib
import io
import json
import math
from pathlib import Path

import joblib
import sklearn

from app.features import FEATURES

LABELS = [
    "Recent request frequency",
    "Recent policy denials",
    "Resource variety",
    "Recent access volume",
    "Requested record count",
    "Interval since previous request",
    "New resource category",
    "Export action",
    "Internal resource",
]


class RiskModel:
    """Load only a maintainer-generated local bundle. The digest checks consistency."""

    def __init__(self, folder):
        self.model = None
        self.error = None
        try:
            folder = Path(folder)
            meta = json.loads((folder / "metadata.json").read_text(encoding="utf-8"))
            if meta["features"] != FEATURES or meta["sklearn_version"] != sklearn.__version__:
                raise ValueError("Incompatible feature contract or runtime")
            if not 0 <= meta["threshold"] <= 1 or len(meta["training_medians"]) != len(FEATURES):
                raise ValueError("Incompatible model metadata")
            if not all(math.isfinite(value) for value in meta["training_medians"]):
                raise ValueError("Nonfinite training context")
            content = (folder / "risk_model.joblib").read_bytes()
            digest = hashlib.sha256(content).hexdigest()
            if digest != meta["model_sha256"]:
                raise ValueError("Artifact digest mismatch")
            model = joblib.load(io.BytesIO(content))
            self.positive = list(model.classes_).index(1)
            self.version = meta["model_version"] + "/" + digest[:12]
            self.meta = meta
            self.model = model
        except Exception as error:
            self.error = type(error).__name__

    def assess(self, features):
        if self.model is None:
            raise RuntimeError("Model unavailable")
        score = float(self.model.predict_proba([features])[0, self.positive])
        if not math.isfinite(score) or not 0 <= score <= 1:
            raise ValueError("Invalid risk score")
        context = [
            {
                "feature": name,
                "observed": round(float(value), 2),
                "training_median": round(float(median), 2),
            }
            for name, value, median in zip(LABELS, features, self.meta["training_medians"], strict=True)
        ]
        return {
            "score": score,
            "threshold": self.meta["threshold"],
            "model_version": self.version,
            "context": context,
        }
