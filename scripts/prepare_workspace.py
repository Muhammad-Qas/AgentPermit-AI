"""Materialize byte-verified exhibition inputs without changing existing data."""
import hashlib
import json

from scripts.public_release import EVIDENCE, MODEL, ROOT, verify_exhibition


def prepare():
    expected = json.loads((EVIDENCE / "integrity.json").read_text())["matching_entry_digests"]
    (ROOT / "artifacts").mkdir(exist_ok=True)
    (ROOT / "instance").mkdir(exist_ok=True)
    for name in ("metadata.json", "risk_model.joblib", "synthetic_features.csv"):
        relative = "artifacts/" + name
        target = ROOT / relative
        source = (MODEL / name).read_bytes()
        if hashlib.sha256(source).hexdigest() != expected[relative]:
            raise ValueError(f"Invalid release input: {name}")
        if not target.exists():
            with target.open("xb") as out:
                out.write(source)
    verify_exhibition()
    print("Workspace inputs verified. Start the local launcher when ready.")


if __name__ == "__main__":
    prepare()
