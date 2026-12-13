"""The sole path from an untrusted proposal to a protected tool effect."""

import hashlib
import json
import math
import time
from uuid import uuid4

from fastapi import HTTPException

from app.auth import identity
from app.governance import authority
from app.db import transaction
from app.features import build_features
from app.policy import POLICY_VERSION, TOOLS, denial_reason


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"))


def fingerprint(action):
    return hashlib.sha256(canonical(action).encode()).hexdigest()


def current_grant(db, grant_id):
    return grant_id is None or bool(
        db.execute(
            "SELECT 1 FROM grants WHERE id=? AND revoked=0 AND expires>?", (grant_id, time.time())
        ).fetchone()
    )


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
    managed, grant = authority(db, actor, action)
    denial = denial_reason(actor, action, resource, grant if managed else acl, count)
    if managed and not grant and not denial:
        denial = "GRANT_REQUIRED"
    return resource, history, denial, grant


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
    # Keep retries compatible with receipts created before optional task scope existed.
    action = {key: value for key, value in action.items() if value is not None}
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
        resource, history, denial, grant = context(db, actor, action, now)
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
            identity(db, token_hash)
            if not current_grant(db, grant):
                receipt.update(policy_allowed=False, risk=None, reason="GRANT_EXPIRED")
            elif risk is None or risk["score"] >= risk["threshold"]:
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
        db.execute(
            "INSERT INTO incident_facts VALUES(?,?,?,?,?,?)",
            (*key, action["destination"], action.get("task_id"), grant),
        )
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
        resource, history, denial, _ = context(db, actor, action, now)
        bound = actor["active"] and (actor["agent"], actor["project"]) == (
            item["agent"],
            item["project"],
        )
        intact = fingerprint(action) == item["fingerprint"] == prior["fingerprint"]
        binding = db.execute(
            "SELECT grant_id FROM incident_facts WHERE user_id=? AND agent=? AND request_id=?", key
        ).fetchone()
        grant = binding["grant_id"] if binding else None
        intact = intact and current_grant(db, grant)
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
            identity(db, token_hash)
            if not current_grant(db, grant):
                intact = False
                status = "BLOCKED"
            elif time.time() >= item["expires"]:
                status = "EXPIRED"
            else:
                result = _dispatch(db, actor, action, resource, now)
                status = "APPROVED"
        receipt = json.loads(prior["receipt"])
        receipt.update(
            execution="EXECUTED" if status == "APPROVED" else "NOT_EXECUTED",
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


def laboratory_policy_control(db, token_hash, action, now):
    """Policy-only reference for the offline experiment, restricted to an anonymous SQLite fixture."""
    databases = list(db.execute("PRAGMA database_list"))
    if len(databases) != 1 or databases[0]["name"] != "main" or databases[0]["file"]:
        raise ValueError("The laboratory control requires a private in-memory fixture.")
    with transaction(db):
        actor = identity(db, token_hash)
        if actor["role"] != "RESEARCH" or actor["agent"] != "atlas":
            raise ValueError("Unexpected laboratory identity.")
        resource, _, denial, _ = context(db, actor, action, now)
        receipt = {
            "request_id": action["request_id"],
            "decision": "BLOCK" if denial else "ALLOW",
            "reason": denial or "POLICY_OK",
            "risk": None,
            "policy_version": POLICY_VERSION,
            "execution": "NOT_EXECUTED" if denial else "EXECUTED",
        }
        if not denial:
            _dispatch(db, actor, action, resource, now)
        db.execute(
            "INSERT INTO requests VALUES(?,?,?,?,?)",
            (actor["id"], actor["agent"], action["request_id"], fingerprint(action), canonical(receipt)),
        )
        audit(db, actor, action, resource, now, receipt)
        return receipt
