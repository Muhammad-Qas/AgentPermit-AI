"""Read-only investigation of an event and its scoped request lifecycle."""

from fastapi import HTTPException


def incident(db, actor, event_id):
    row = db.execute(
        "SELECT * FROM audit WHERE id=? AND project=?", (event_id, actor["project"])
    ).fetchone()
    if not row or (
        actor["role"] != "REVIEWER" and (row["user_id"], row["agent"]) != (actor["id"], actor["agent"])
    ):
        raise HTTPException(404, "Incident unavailable.")
    common = (row["user_id"], row["agent"], row["request_id"])
    facts = db.execute(
        "SELECT destination,task_id,grant_id FROM incident_facts WHERE user_id=? AND agent=? AND request_id=?",
        common,
    ).fetchone()
    history = db.execute(
        "SELECT * FROM audit WHERE user_id=? AND agent=? AND request_id=? AND project=? ORDER BY id",
        (*common, actor["project"]),
    ).fetchall()
    review = db.execute(
        "SELECT status,reviewer,expires FROM reviews WHERE user_id=? AND agent=? AND request_id=? AND project=?",
        (*common, actor["project"]),
    ).fetchone()
    first = history[0]
    kind = {"BLOCK": "Policy denial", "ALLOW": "Authorized execution", "REVIEW": "Behavioral hold"}[
        first["decision"]
    ]
    if first["reason"] == "MODEL_UNAVAILABLE":
        kind = "Inference unavailable"
    return {
        "request_id": row["request_id"],
        "category": kind,
        "context": dict(facts) if facts else None,
        "events": [dict(r) for r in history],
        "review": dict(review) if review else None,
    }
