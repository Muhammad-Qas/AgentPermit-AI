"""Validate the trusted release inputs and assemble the downloadable MV3 package."""

import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / "deploy/model"
EVIDENCE = ROOT / "docs/evidence/engineering"
GUARD = (
    "manifest.json", "guard.css", "inspect.js", "popup.html", "popup.js",
    "command.html", "command.js", "protect.js", "detect.js", "draft.js",
    "companion.js", "selection.js", "overview.js",
)


def verify():
    digests = json.loads((EVIDENCE / "integrity.json").read_text())["matching_entry_digests"]
    for filename in ("metadata.json", "risk_model.joblib"):
        if (
            hashlib.sha256((MODEL / filename).read_bytes()).hexdigest()
            != digests["artifacts/" + filename]
        ):
            raise ValueError("Frozen serving bundle failed integrity verification.")
    from app.risk import RiskModel

    if RiskModel(MODEL).model is None:
        raise ValueError("Serving runtime cannot load the frozen classifier.")


def package():
    with ZipFile(ROOT / "deploy/agentpermit-guard.zip", "w") as archive:
        for name in GUARD:
            item = ZipInfo(name, date_time=(2026, 12, 13, 0, 0, 0))
            archive.writestr(item, (ROOT / "extensions/guard" / name).read_bytes(), ZIP_DEFLATED)


def verify_exhibition():
    """Verify the full exhibition artifacts before loading model bytes."""
    digests = json.loads((EVIDENCE / "integrity.json").read_text())["matching_entry_digests"]
    for relative, expected in digests.items():
        if hashlib.sha256((ROOT / relative).read_bytes()).hexdigest() != expected:
            raise ValueError(f"Exhibition integrity check failed for {relative}.")
    from app.risk import RiskModel

    if RiskModel(ROOT / "artifacts").model is None:
        raise ValueError("Exhibition classifier unavailable.")


if __name__ == "__main__":
    verify()
    package()
    print("Verified serving model and packaged the Guard extension.")
