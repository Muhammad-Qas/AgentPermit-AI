"""The sole path from an untrusted proposal to a protected tool effect."""

import hashlib
import json
import math
import time
from uuid import uuid4

from fastapi import HTTPException

from app.auth import identity
from app.db import transaction
from app.features import build_features
from app.policy import POLICY_VERSION, TOOLS, denial_reason


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"))


def fingerprint(action):
    return hashlib.sha256(canonical(action).encode()).hexdigest()


def context(db, actor, action, now):
    resource = db.execute(
        "SELECT id,title,category,project FROM resources WHERE id=?", (action["resource_id"],)
    ).fetchone()
    acl = db.execute(
        "SELECT 1 FROM acl WHERE agent=? AND resource_id=? AND tool=?",
        (actor["agent"], action["resource_id"], action["tool"]),
    ).fetchone()
    history = db.execute(
        """SELECT ts,resource_id,category,records,decision FROM audit
           WHERE agent=? AND phase='REQUEST' AND ts BETWEEN ? AND ? ORDER BY id""",
        (actor["agent"], now - 300, now),
    ).fetchall()
    count = sum(event["ts"] >= now - 60 for event in history)
    return resource, history, denial_reason(actor, action, resource, acl, count)


def assess(model, action, resource, history, now):
    try:
        features = build_features(now, history, {**action, "category": resource["category"]})
        risk = model.assess(features)
        if all(math.isfinite(risk[key]) and 0 <= risk[key] <= 1 for key in ("score", "threshold")):
            return risk
    except Exception:
        # Inference is an availability boundary. The durable decision records this failure.
        return None
    return None


def _dispatch(db, actor, action, resource, now):
    entries = db.execute(
        "SELECT content FROM resource_entries WHERE resource_id=? ORDER BY position LIMIT ?",
        (resource["id"], action["records"]),
    ).fetchall()
    content = "\n".join(entry["content"] for entry in entries)
    if action["tool"] == "read_document":
        return {"title": resource["title"], "content": content, "records": len(entries)}
    if action["tool"] not in {"create_draft", "export_summary"}:
        raise ValueError("Unregistered tool")
    effect = db.execute(
        "INSERT INTO effects(user_id,agent,request_id,tool,resource_id,ts,content) VALUES(?,?,?,?,?,?,?)",
        (
            actor["id"],
            actor["agent"],
            action["request_id"],
            action["tool"],
            resource["id"],
            now,
            content,
        ),
    )
    return {
        "effect_id": effect.lastrowid,
        "title": resource["title"],
        "tool": action["tool"],
        "records": len(entries),
    }


def audit(db, actor, action, resource, now, receipt, reviewer=None):
    visible = resource is not None and receipt["decision"] != "BLOCK"
    risk = receipt["risk"] or {}
    db.execute(
        """INSERT INTO audit(user_id,project,agent,request_id,ts,phase,tool,resource_id,category,records,
           decision,reason,score,threshold,model_version,policy_version,execution,reviewer)
           VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (
            actor["id"],
            actor["project"],
            actor["agent"],
            action["request_id"],
            now,
            "REVIEW" if reviewer else "REQUEST",
            action["tool"] if action["tool"] in TOOLS else "unknown",
            resource["id"] if visible else "[redacted]",
            resource["category"] if visible else "UNKNOWN",
            action["records"],
            receipt["decision"],
            receipt["reason"],
            risk.get("score"),
            risk.get("threshold"),
            risk.get("model_version"),
            POLICY_VERSION,
            receipt["execution"],
            reviewer,
        ),
    )


def handle(db, token_hash, action, model, *, event_time=None):
    with transaction(db):
        actor = identity(db, token_hash)
        if actor["role"] not in {"GUEST", "RESEARCH"}:
            raise HTTPException(403, "An agent session is required.")
        now = time.time() if event_time is None else event_time
        key = (actor["id"], actor["agent"], action["request_id"])
        digest = fingerprint(action)
        old = db.execute(
            "SELECT * FROM requests WHERE user_id=? AND agent=? AND request_id=?", key
        ).fetchone()
        if old:
            if old["fingerprint"] != digest:
                raise HTTPException(409, "Request ID already belongs to another action.")
            return {**json.loads(old["receipt"]), "replayed": True}
        resource, history, denial = context(db, actor, action, now)
        receipt = dict(
            request_id=action["request_id"],
            policy_version=POLICY_VERSION,
            policy_allowed=not denial,
            risk=None,
            review_id=None,
            result=None,
            reason=denial,
            decision="BLOCK",
            execution="NOT_EXECUTED",
        )
        if not denial:
            risk = assess(model, action, resource, history, now)
            receipt["risk"] = risk
            if risk is None or risk["score"] >= risk["threshold"]:
                review_id = str(uuid4())
                db.execute(
                    """INSERT INTO reviews(id,user_id,agent,request_id,project,action,fingerprint,expires,status)
                       VALUES(?,?,?,?,?,?,?,?,'PENDING')""",
                    (review_id, *key, actor["project"], canonical(action), digest, now + 300),
                )
                receipt.update(
                    decision="REVIEW",
                    execution="PENDING",
                    review_id=review_id,
                    reason="MODEL_UNAVAILABLE" if risk is None else "HIGH_ML_RISK",
                )
            else:
                result = _dispatch(db, actor, action, resource, now)
                receipt.update(decision="ALLOW", execution="EXECUTED", reason="POLICY_OK", result=result)
        db.execute(
            "INSERT INTO requests VALUES(?,?,?,?,?)",
            (*key, digest, canonical({**receipt, "result": None})),
        )
        audit(db, actor, action, resource, now, receipt)
        return receipt


def review(db, token_hash, review_id, decision, model):
    with transaction(db):
        reviewer = identity(db, token_hash)
        if reviewer["role"] != "REVIEWER":
            raise HTTPException(403, "Reviewer permission required.")
        now = time.time()
        item = db.execute(
            "SELECT * FROM reviews WHERE id=? AND project=?", (review_id, reviewer["project"])
        ).fetchone()
        if not item or item["user_id"] == reviewer["id"]:
            raise HTTPException(404, "Review unavailable.")
        if item["status"] != "PENDING":
            raise HTTPException(409, "Review already resolved.")
        key = (item["user_id"], item["agent"], item["request_id"])
        prior = db.execute(
            "SELECT * FROM requests WHERE user_id=? AND agent=? AND request_id=?", key
        ).fetchone()
        actor = db.execute("SELECT * FROM users WHERE id=?", (item["user_id"],)).fetchone()
        action = json.loads(item["action"])
        resource, history, denial = context(db, actor, action, now)
        bound = actor["active"] and (actor["agent"], actor["project"]) == (
            item["agent"],
            item["project"],
        )
        intact = fingerprint(action) == item["fingerprint"] == prior["fingerprint"]
        risk = None
        result = None
        if now >= item["expires"]:
            status = "EXPIRED"
        elif not decision.approve:
            status = "REJECTED"
        elif not bound or denial or not intact:
            status = "BLOCKED"
        else:
            risk = assess(model, action, resource, history, now)
            if risk is None:
                raise HTTPException(503, "Risk assessment unavailable. Review remains pending.")
            result = _dispatch(db, actor, action, resource, now)
            status = "APPROVED"
        receipt = json.loads(prior["receipt"])
        receipt.update(
            execution=status,
            decision="ALLOW" if status == "APPROVED" else "BLOCK",
            reason="REVIEW_" + status,
            risk=risk,
            policy_allowed=bool(bound and intact and not denial),
        )
        db.execute(
            "UPDATE requests SET receipt=? WHERE user_id=? AND agent=? AND request_id=?",
            (canonical(receipt), *key),
        )
        db.execute(
            "UPDATE reviews SET status=?,reviewer=?,reason=? WHERE id=?",
            (status, reviewer["id"], decision.reason, review_id),
        )
        audit(
            db,
            {"id": item["user_id"], "agent": item["agent"], "project": item["project"]},
            action,
            resource,
            now,
            receipt,
            reviewer["id"],
        )
        summary = {k: v for k, v in result.items() if k != "content"} if result else None
        return {"status": status, "result": summary, "risk": risk}
