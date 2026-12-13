"""Local project governance. All state transitions serialize with gateway dispatch."""

import secrets
import time
from uuid import uuid4

from fastapi import HTTPException

from app.auth import identity
from app.db import PH, transaction
from app.policy import TOOLS


def require_operator(db, token, reviewer=False):
    actor = identity(db, token)
    if reviewer and actor["role"] != "REVIEWER":
        raise HTTPException(403, "Project reviewer required.")
    if (
        actor["role"] not in {"RESEARCH", "REVIEWER"}
        or db.execute(
            "SELECT 1 FROM agent_registry WHERE user_id=? AND managed=1", (actor["id"],)
        ).fetchone()
    ):
        raise HTTPException(403, "Workspace operator required.")
    return actor


def register(db, token, label):
    with transaction(db):
        owner = require_operator(db, token)
        if owner["role"] != "RESEARCH":
            raise HTTPException(403, "Register an agent from its operator account.")
        count = db.execute(
            "SELECT count(*) FROM agent_registry WHERE owner=?", (owner["id"],)
        ).fetchone()[0]
        if count >= 32:
            raise HTTPException(409, "Operator identity limit reached.")
        agent = "svc-" + uuid4().hex
        secret = secrets.token_urlsafe(32)
        db.execute(
            "INSERT INTO users VALUES(?,?,?,?,?,?,1)",
            (agent, agent, PH.hash(secret), "RESEARCH", agent, owner["project"]),
        )
        db.execute(
            "INSERT INTO agent_registry VALUES(?,?,?,?,?)", (agent, owner["id"], label, "ACTIVE", 1)
        )
        record(db, owner, agent, "REGISTER")
        return {"agent": agent, "username": agent, "password": secret}


def record(db, actor, agent, change, grant=None):
    db.execute(
        "INSERT INTO governance_events(project,operator,agent,change,grant_id,ts) VALUES(?,?,?,?,?,?)",
        (actor["project"], actor["id"], agent, change, grant, time.time()),
    )


def inventory_scope(actor):
    condition = (
        "u.project=?" if actor["role"] == "REVIEWER" else "u.project=? AND (r.owner=? OR r.user_id=?)"
    )
    params = (
        (actor["project"],)
        if actor["role"] == "REVIEWER"
        else (actor["project"], actor["id"], actor["id"])
    )
    return condition, params


def guard_inventory(db, actor):
    condition, params = inventory_scope(actor)
    scope = " JOIN agent_registry r ON r.user_id=u.id WHERE " + condition
    agents = db.execute(
        "SELECT u.agent,r.label,r.status FROM users u" + scope + " ORDER BY r.rowid LIMIT 40", params
    )
    grants = db.execute(
        "SELECT g.agent,g.task_id,g.tool,g.resource_id,g.expires,g.revoked FROM grants g "
        "JOIN users u ON u.agent=g.agent" + scope + " ORDER BY g.rowid DESC LIMIT 40", params
    )
    return {"agents": [dict(row) for row in agents], "grants": [dict(row) for row in grants]}


def inventory(db, token):
    actor = require_operator(db, token)
    condition, params = inventory_scope(actor)
    agents = [
        dict(r)
        for r in db.execute(
            "SELECT u.agent,u.project,r.label,r.owner,r.status,r.managed FROM users u JOIN agent_registry r ON r.user_id=u.id WHERE "
            + condition
            + " ORDER BY r.rowid",
            params,
        )
    ]
    grants = []
    for item in agents:
        grants.extend(
            dict(g)
            for g in db.execute(
                "SELECT * FROM grants WHERE agent=? ORDER BY rowid DESC", (item["agent"],)
            )
        )
    events = [
        dict(e)
        for e in db.execute(
            "SELECT e.* FROM governance_events e JOIN users u ON e.agent=u.agent JOIN agent_registry r ON r.user_id=u.id WHERE "
            + condition
            + " ORDER BY e.id DESC LIMIT 100",
            params,
        )
    ]
    return {"agents": agents, "grants": grants, "events": events, "observed": time.time()}


def target(db, reviewer, agent):
    row = db.execute(
        "SELECT u.id,r.status,r.managed FROM users u JOIN agent_registry r ON r.user_id=u.id "
        "WHERE u.agent=? AND u.project=?",
        (agent, reviewer["project"]),
    ).fetchone()
    if not row:
        raise HTTPException(404, "Agent unavailable.")
    return row


def change_status(db, token, agent, state):
    with transaction(db):
        reviewer = require_operator(db, token, reviewer=True)
        row = target(db, reviewer, agent)
        if row["status"] == "REVOKED" or row["status"] == state:
            raise HTTPException(409, "Identity transition unavailable.")
        db.execute("UPDATE agent_registry SET status=? WHERE user_id=?", (state, row["id"]))
        db.execute("UPDATE users SET active=? WHERE id=?", (int(state == "ACTIVE"), row["id"]))
        if state != "ACTIVE":
            db.execute("DELETE FROM sessions WHERE user_id=?", (row["id"],))
            db.execute(
                "UPDATE reviews SET expires=min(expires,?) WHERE user_id=? AND status='PENDING'",
                (time.time(), row["id"]),
            )
        record(db, reviewer, agent, state)
        return {"status": state}


def grant(db, token, agent, body):
    with transaction(db):
        reviewer = require_operator(db, token, reviewer=True)
        row = target(db, reviewer, agent)
        if not row["managed"] or row["status"] != "ACTIVE":
            raise HTTPException(409, "Select an active registered service identity.")
        resource = db.execute(
            "SELECT * FROM resources WHERE id=? AND project=? AND category='INTERNAL'",
            (body.resource_id, reviewer["project"]),
        ).fetchone()
        if not resource or body.tool not in TOOLS:
            raise HTTPException(
                422, "Grants require an internal project resource and a registered tool."
            )
        gid = str(uuid4())
        expires = time.time() + body.minutes * 60
        db.execute(
            "INSERT INTO grants VALUES(?,?,?,?,?,?,0)",
            (gid, agent, body.task_id, body.resource_id, body.tool, expires),
        )
        record(db, reviewer, agent, "GRANT", gid)
        return {"id": gid, "expires": expires}


def revoke_grant(db, token, agent, gid):
    with transaction(db):
        reviewer = require_operator(db, token, reviewer=True)
        target(db, reviewer, agent)
        changed = db.execute(
            "UPDATE grants SET revoked=1 WHERE id=? AND agent=? AND revoked=0", (gid, agent)
        )
        if not changed.rowcount:
            raise HTTPException(404, "Active grant unavailable.")
        record(db, reviewer, agent, "REVOKE_GRANT", gid)
        return {"revoked": True}


def authority(db, actor, action):
    managed = db.execute("SELECT managed FROM agent_registry WHERE user_id=?", (actor["id"],)).fetchone()
    if not managed or not managed["managed"]:
        return False, None
    match = db.execute(
        "SELECT id FROM grants WHERE agent=? AND task_id=? AND resource_id=? AND tool=? "
        "AND revoked=0 AND expires>? ORDER BY expires,id LIMIT 1",
        (actor["agent"], action.get("task_id"), action["resource_id"], action["tool"], time.time()),
    ).fetchone()
    return True, match["id"] if match else None
