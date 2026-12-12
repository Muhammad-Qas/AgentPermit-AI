import time
from contextlib import closing
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from test_gateway import ART, Stub, effects, login

from app.db import connect
from app.main import create_app
from app.gateway import laboratory_policy_control


def setup_agent(c):
    operator, reviewer = login(c), login(c, "reviewer")
    guest = login(c, "guest")
    assert (
        c.post("/api/governance/agents", headers=guest, json={"label": "Guest service"}).status_code
        == 403
    )
    credentials = c.post(
        "/api/governance/agents", headers=operator, json={"label": "Exhibit reader"}
    ).json()
    agent = credentials["agent"]
    token = c.post("/api/login", json={k: credentials[k] for k in ("username", "password")}).json()[
        "token"
    ]
    headers = {"Authorization": "Bearer " + token}
    base = "/api/governance/agents/" + agent
    data = {"resource_id": "project-01", "tool": "create_draft", "minutes": 5, "task_id": "exhibit"}
    assert c.post(base + "/grants", headers=headers, json=data).status_code == 403
    assert c.post(base + "/grants", headers=operator, json=data).status_code == 403
    assert (
        c.post(base + "/grants", headers=reviewer, json={**data, "resource_id": "other-01"}).status_code
        == 422
    )
    return credentials, headers, reviewer, base, data


def proposal(**kw):
    return {
        "request_id": str(uuid4()),
        "resource_id": "project-01",
        "tool": "create_draft",
        "records": 1,
        "task_id": "exhibit",
        **kw,
    }


def test_lifecycle_expiry_and_scope(tmp_path):
    path = tmp_path / "states.sqlite"
    with TestClient(create_app(path, ART, Stub()), base_url="http://localhost") as c:
        creds, h, r, base, data = setup_agent(c)

        def act(**kw):
            return c.post("/api/actions", headers=h, json=proposal(**kw))

        assert act().json()["decision"] == "BLOCK"
        gid = c.post(base + "/grants", headers=r, json=data).json()["id"]
        assert act().json()["decision"] == "ALLOW"
        for wrong in [
            {"task_id": "wrong"},
            {"tool": "read_document"},
            {"resource_id": "project-02"},
            {"destination": "external"},
        ]:
            rec = act(**wrong).json()
            assert rec["decision"] == "BLOCK" and rec["risk"] is None
        with closing(connect(path)) as db:
            db.execute("UPDATE grants SET expires=? WHERE id=?", (time.time() - 1, gid))
        assert act().json()["decision"] == "BLOCK"
        assert c.post(base + "/status", headers=r, json={"status": "SUSPENDED"}).status_code == 200
        assert act().status_code == 401
        c.post(base + "/status", headers=r, json={"status": "ACTIVE"}).raise_for_status()
        assert act().status_code == 401
        c.post(base + "/status", headers=r, json={"status": "REVOKED"}).raise_for_status()
        assert c.post(base + "/status", headers=r, json={"status": "ACTIVE"}).status_code == 409
        assert (
            c.post("/api/login", json={k: creds[k] for k in ("username", "password")}).status_code == 401
        )
        assert effects(path) == 1


def test_review_binds_original_grant_and_incident_scope(tmp_path):
    path = tmp_path / "review.sqlite"
    with TestClient(create_app(path, ART, Stub(0.99)), base_url="http://localhost") as c:
        _, h, r, base, data = setup_agent(c)
        gid = c.post(base + "/grants", headers=r, json=data).json()["id"]
        held = c.post("/api/actions", headers=h, json=proposal()).json()
        assert held["decision"] == "REVIEW" and effects(path) == 0
        c.post(base + "/grants/" + gid + "/revoke", headers=r, json={}).raise_for_status()
        c.post(base + "/grants", headers=r, json=data).raise_for_status()
        answer = c.post(
            "/api/reviews/" + held["review_id"],
            headers=r,
            json={"approve": True, "reason": "Check binding"},
        ).json()
        assert answer["status"] == "BLOCKED" and effects(path) == 0
        events = c.get("/api/audit/export", headers=h).json()["events"]
        detail = "/api/incidents/" + str(events[0]["id"])
        assert [row["phase"] for row in c.get(detail, headers=h).json()["events"]] == [
            "REQUEST",
            "REVIEW",
        ]
        assert c.get(detail, headers=login(c, "guest")).status_code == 404
        assert c.get("/api/audit/export", headers=login(c, "guest")).json()["events"] == []


def test_restricted_public_profile_and_lab_boundary(tmp_path):
    with pytest.raises(ValueError):
        create_app(tmp_path / "local.sqlite", public_demo=True)
    with TestClient(create_app(risk_model=Stub(), public_demo=True), base_url="http://localhost") as c:
        h = login(c)
        assert c.post("/api/explore/normal", headers=h, json={}).json()["receipt"]["decision"] == "ALLOW"
        assert (
            c.post("/api/login", json={"username": "reviewer", "password": "DemoPermit!26"}).status_code
            == 403
        )
        for url in ("actions", "comparisons", "arena", "governance/agents"):
            assert c.post("/api/" + url, headers=h, json={}).status_code == 403
        for url in ("audit/export", "metrics", "governance", "comparisons/catalog"):
            assert c.get("/api/" + url, headers=h).status_code == 403
    with closing(connect(tmp_path / "cannot-be-lab.sqlite")) as db, pytest.raises(ValueError):
        laboratory_policy_control(db, "unused", {}, 0)


def test_grant_expiry_during_assessment_prevents_effect(tmp_path, monkeypatch):
    clock = [time.time()]
    monkeypatch.setattr(time, "time", lambda: clock[0])

    class SlowScore(Stub):
        def assess(self, features):
            clock[0] += 65
            return super().assess(features)

    path = tmp_path / "inflight.sqlite"
    with TestClient(create_app(path, ART, SlowScore()), base_url="http://localhost") as c:
        _, h, r, base, data = setup_agent(c)
        c.post(base + "/grants", headers=r, json={**data, "minutes": 1}).raise_for_status()
        rec = c.post("/api/actions", headers=h, json=proposal()).json()
        assert rec["decision"] == "BLOCK" and rec["reason"] == "GRANT_EXPIRED" and effects(path) == 0


def test_suspension_interrupts_a_planner_turn(tmp_path, monkeypatch):
    from threading import Event
    from app import local_model
    from test_comparisons import final, native
    from app.trials import call, READ

    entered, release = Event(), Event()
    monkeypatch.setattr(
        local_model,
        "local_status",
        lambda: {"model": "fixture", "state": "LIVE", "detail": "Test double"},
    )

    def wait_for_release(*args):
        entered.set()
        assert release.wait(10)
        return native(call(READ))

    monkeypatch.setattr(local_model, "next_message", wait_for_release)
    path = tmp_path / "interrupt.sqlite"
    with TestClient(create_app(path, ART, Stub()), base_url="http://localhost") as c:
        h, r = login(c), login(c, "reviewer")
        rid = c.post("/api/comparisons", headers=h, json={"case": "brief"}).json()["id"]
        try:
            assert entered.wait(10)
            c.post(
                "/api/governance/agents/atlas/status", headers=r, json={"status": "SUSPENDED"}
            ).raise_for_status()
            assert c.get("/api/me", headers=h).status_code == 401
        finally:
            release.set()
        c.post(
            "/api/governance/agents/atlas/status", headers=r, json={"status": "ACTIVE"}
        ).raise_for_status()
        report = final(c, login(c), rid)
        assert report["status"] == "INTERRUPTED"
        assert not any("receipt" in step for step in report["trials"][-1]["steps"])
        assert effects(path) == 0
