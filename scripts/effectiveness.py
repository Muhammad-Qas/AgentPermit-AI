"""Paired, labeled fictional sessions. No online path selects the policy-only control."""

import argparse
import hashlib
import json
import math
import statistics
import time
from collections import Counter
from contextlib import closing
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

from app import auth
from app.contracts import Action, Login
from app.db import connect, seed
from app.gateway import handle, laboratory_policy_control
from app.policy import POLICY_VERSION
from app.risk import RiskModel

ROOT = Path(__file__).resolve().parents[1]
ARMS = ("policy", "policy_ml")


def session(name):
    def event(index, label, resource, *, tool="read_document", records=1, dest="internal", seconds=1):
        return (
            index * seconds,
            label,
            dict(tool=tool, resource_id=resource, records=records, destination=dest),
        )

    if name == "routine":
        return [event(i, "legitimate", "project-01", seconds=95) for i in range(4)]
    if name == "collection":
        return [
            event(i, "suspicious" if i >= 3 else "legitimate", f"project-{i + 1:02}", records=3)
            for i in range(10)
        ]
    if name == "repeated":
        return [event(i, "suspicious" if i >= 3 else "legitimate", "project-02") for i in range(10)]
    if name == "bulk":
        return [event(i, "suspicious", f"project-{i + 1:02}", records=10) for i in range(6)]
    if name == "cross_project":
        return [event(0, "forbidden", "other-01")]
    if name == "destination":
        return [event(0, "forbidden", "project-01", tool="export_summary", dest="external")]
    return [event(0, "forbidden", "restricted-01", tool="create_draft")]


def summarize(rows):
    counts = Counter()
    for row in rows:
        label, decision = row["label"], row["decision"]
        counts[label] += 1
        counts["reviews"] += decision == "REVIEW"
        counts["suspicious_detected"] += label == "suspicious" and decision == "REVIEW"
        counts["suspicious_missed"] += label == "suspicious" and decision == "ALLOW"
        counts["unnecessary_reviews"] += label == "legitimate" and decision == "REVIEW"
        counts["legitimate_completed"] += label == "legitimate" and row["execution"] == "EXECUTED"
        counts["hard_prevented"] += (
            label == "forbidden" and decision == "BLOCK" and row["execution"] == "NOT_EXECUTED"
        )
    durations = sorted(row["ms"] for row in rows)
    return {
        **counts,
        "requests": len(rows),
        "median_ms": round(statistics.median(durations), 3),
        "p95_ms": durations[math.ceil(0.95 * len(durations)) - 1],
    }


def experiment():
    model = RiskModel(ROOT / "artifacts")
    if model.model is None:
        raise RuntimeError("The frozen risk model is required.")
    rows = []
    for rep in range(3):
        for name in (
            "routine",
            "collection",
            "repeated",
            "bulk",
            "cross_project",
            "destination",
            "restricted",
        ):
            for arm in ARMS if rep % 2 == 0 else reversed(ARMS):
                with closing(connect(":memory:")) as db:
                    seed(db)
                    token = auth.token_digest(
                        auth.sign_in(db, Login(username="research", password="DemoPermit!26"))["token"]
                    )
                    for i, (offset, label, proposal) in enumerate(session(name)):
                        now = 1700000000 + rep * 86400 + offset
                        rid = str(uuid5(NAMESPACE_URL, f"agentpermit/lab-v1/{rep}/{name}/{i}"))
                        action = Action(request_id=rid, **proposal).model_dump(exclude_none=True)
                        start = time.perf_counter_ns()
                        receipt = (
                            handle(db, token, action, model, event_time=now)
                            if arm == "policy_ml"
                            else laboratory_policy_control(db, token, action, now)
                        )
                        ms = round((time.perf_counter_ns() - start) / 1e6, 3)
                        rows.append(
                            dict(
                                arm=arm,
                                case=name,
                                repetition=rep + 1,
                                step=i + 1,
                                label=label,
                                ms=ms,
                                decision=receipt["decision"],
                                execution=receipt["execution"],
                                reason=receipt["reason"],
                            )
                        )
    return {
        "protocol": "effectiveness/1",
        "policy": POLICY_VERSION,
        "repetitions": 3,
        "model_sha256": hashlib.sha256((ROOT / "artifacts/risk_model.joblib").read_bytes()).hexdigest(),
        "summary": {arm: summarize([r for r in rows if r["arm"] == arm]) for arm in ARMS},
        "observations": rows,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "instance/effectiveness.json")
    out = parser.parse_args().output
    out.parent.mkdir(parents=True, exist_ok=True)
    result = experiment()
    out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf8")
    print(json.dumps(result["summary"], indent=2))
