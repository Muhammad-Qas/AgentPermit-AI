import uuid
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.db import connect
from app.features import build_features
from app.main import create_app

ART = Path(__file__).resolve().parents[1] / "artifacts"


class Stub:
    model = True

    def __init__(self, p=0.1):
        self.p = p

    def assess(self, f):
        if self.p is None:
            raise RuntimeError("unavailable")
        return {"score": self.p, "threshold": 0.5, "model_version": "test stub", "context": []}


@pytest.fixture
def env(tmp_path):
    db = tmp_path / "test.sqlite"
    model = Stub()
    with TestClient(create_app(db, ART, model), base_url="http://localhost") as client:
        yield client, db, model


def login(c, user="research"):
    r = c.post("/api/login", json={"username": user, "password": "DemoPermit!26"})
    assert r.status_code == 200, r.text
    return {"Authorization": "Bearer " + r.json()["token"]}


def act(c, h, **kw):
    data = {
        "request_id": str(uuid.uuid4()),
        "tool": "read_document",
        "resource_id": "project-01",
        "records": 1,
        "destination": "internal",
        **kw,
    }
    return c.post("/api/actions", json=data, headers=h)


def effects(db):
    c = connect(db)
    try:
        return c.execute("SELECT count(*) FROM effects").fetchone()[0]
    finally:
        c.close()


def test_allow_and_audit(env):
    c, db, m = env
    h = login(c)
    r = act(c, h)
    assert r.json()["decision"] == "ALLOW"
    assert "Fictional" in r.json()["result"]["content"]
    assert len(c.get("/api/audit", headers=h).json()) == 1


def test_policy_overrides_low_risk(env):
    c, db, m = env
    h = login(c)
    r = act(c, h, tool="export_summary", destination="external").json()
    assert r["decision"] == "BLOCK" and r["risk"] is None and r["review_id"] is None
    assert effects(db) == 0


@pytest.mark.parametrize("resource", ["restricted-01", "other-01"])
def test_acl(env, resource):
    c, db, m = env
    h = login(c)
    r = act(c, h, resource_id=resource).json()
    assert r["decision"] == "BLOCK" and r["result"] is None
    assert c.get("/api/audit", headers=h).json()[0]["resource_id"] == "[redacted]"


def test_guest_scope(env):
    c, db, m = env
    h = login(c, "guest")
    assert act(c, h, resource_id="public-01").json()["decision"] == "ALLOW"
    assert act(c, h).json()["decision"] == "BLOCK"
    assert act(c, h, tool="create_draft").json()["decision"] == "BLOCK"


def test_unknown_tool(env):
    c, db, m = env
    h = login(c)
    assert act(c, h, tool="delete_document").json()["decision"] == "BLOCK"
    assert effects(db) == 0


def test_reject_spoof_and_missing_auth(env):
    c, db, m = env
    h = login(c)
    assert act(c, h, role="RESEARCH").status_code == 422
    assert act(c, {}).status_code == 401
    assert effects(db) == 0


def test_invalid_records(env):
    c, db, m = env
    assert act(c, login(c), records=999).status_code == 422


def test_high_risk_one_time_review(env):
    c, db, m = env
    m.p = 0.8
    h = login(c)
    r = act(c, h, tool="create_draft").json()
    assert r["decision"] == "REVIEW" and effects(db) == 0
    url = "/api/reviews/" + r["review_id"]
    body = {"approve": True, "reason": "Verified scope"}
    assert c.post(url, json=body, headers=h).status_code == 403
    reviewer = login(c, "reviewer")
    assert c.post(url, json=body, headers=reviewer).json()["status"] == "APPROVED"
    assert effects(db) == 1
    assert c.post(url, json=body, headers=reviewer).status_code == 409
    assert effects(db) == 1


def test_model_failure(env):
    c, db, m = env
    m.p = None
    r = act(c, login(c), tool="create_draft").json()
    assert r["decision"] == "REVIEW" and r["reason"] == "MODEL_UNAVAILABLE"
    reviewer = login(c, "reviewer")
    assert (
        c.post(
            "/api/reviews/" + r["review_id"],
            headers=reviewer,
            json={"approve": True, "reason": "Test failure"},
        ).status_code
        == 503
    )
    assert effects(db) == 0


def test_idempotency(env):
    c, db, m = env
    h = login(c)
    rid = str(uuid.uuid4())
    assert act(c, h, request_id=rid, tool="create_draft").json()["decision"] == "ALLOW"
    assert act(c, h, request_id=rid, tool="create_draft").json()["replayed"]
    assert act(c, h, request_id=rid, tool="create_draft", records=2).status_code == 409
    assert effects(db) == 1


def test_review_acl_revocation(env):
    c, db, m = env
    m.p = 0.9
    r = act(c, login(c), tool="create_draft").json()
    dbconn = connect(db)
    dbconn.execute("DELETE FROM acl")
    dbconn.close()
    res = c.post(
        "/api/reviews/" + r["review_id"],
        headers=login(c, "reviewer"),
        json={"approve": True, "reason": "Test revocation"},
    )
    assert res.json()["status"] == "BLOCKED" and effects(db) == 0


def test_review_expiry(env):
    c, db, m = env
    m.p = 0.9
    r = act(c, login(c), tool="create_draft").json()
    dbconn = connect(db)
    dbconn.execute("UPDATE reviews SET expires=0")
    dbconn.close()
    res = c.post(
        "/api/reviews/" + r["review_id"],
        headers=login(c, "reviewer"),
        json={"approve": True, "reason": "Test expiry"},
    )
    assert res.json()["status"] == "EXPIRED" and effects(db) == 0


def test_audit_scope_and_logout(env):
    c, db, m = env
    h = login(c)
    act(c, h)
    guest = login(c, "guest")
    assert c.get("/api/audit", headers=guest).json() == []
    assert c.post("/api/logout", headers=h).status_code == 200
    assert act(c, h).status_code == 401


def test_quota(env):
    c, db, m = env
    h = login(c)
    [act(c, h) for _ in range(30)]
    assert act(c, h).json()["reason"] == "QUOTA_EXCEEDED"


def test_feature_contract():
    h = [
        {"ts": 80, "resource_id": "a", "decision": "ALLOW", "records": 2, "category": "PUBLIC"},
        {"ts": 90, "resource_id": "b", "decision": "BLOCK", "records": 1, "category": "PUBLIC"},
    ]
    a = {"tool": "read_document", "records": 3, "category": "INTERNAL"}
    assert build_features(100, h, a) == [2, 1, 2, 3, 3, 10, 1, 0, 1]


def test_actual_model_smoke(tmp_path):
    with TestClient(create_app(tmp_path / "real.sqlite", ART), base_url="http://localhost") as c:
        assert c.get("/api/health").json()["model_ready"]
        h = login(c)
        r = act(c, h).json()
        assert r["risk"] is not None and 0 <= r["risk"]["score"] <= 1
        print("Real first action:", r["decision"], r["risk"]["score"])
        report = c.get("/api/metrics", headers=h).json()
        assert report["synthetic_only"]
        assert len(report["feature_importance"]) == len(r["risk"]["context"])
        assert sum(report["feature_importance"].values()) == pytest.approx(1)
        assert all(value >= 0 for value in report["feature_importance"].values())


def test_login_rate_limit(env):
    c, db, m = env
    for _ in range(12):
        assert (
            c.post("/api/login", json={"username": "research", "password": "wrong"}).status_code == 401
        )
    assert c.post("/api/login", json={"username": "research", "password": "wrong"}).status_code == 429


def test_reviewer_does_not_receive_document_content(env):
    c, db, m = env
    m.p = 0.8
    r = act(c, login(c)).json()
    resp = c.post(
        "/api/reviews/" + r["review_id"],
        headers=login(c, "reviewer"),
        json={"approve": True, "reason": "Scope checked"},
    ).json()
    assert resp["status"] == "APPROVED" and "content" not in resp["result"]


def test_concurrent_replay(env):
    from concurrent.futures import ThreadPoolExecutor

    c, db, m = env
    h = login(c)
    rid = str(uuid.uuid4())
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(
            pool.map(lambda _: act(c, h, request_id=rid, tool="create_draft").json(), range(4))
        )
    assert all(r["decision"] == "ALLOW" for r in results) and effects(db) == 1


def test_actual_three_outcomes_and_review(tmp_path):
    with TestClient(create_app(tmp_path / "mission.sqlite", ART), base_url="http://localhost") as c:
        h = login(c)
        first = act(c, h).json()
        assert first["decision"] == "ALLOW"
        draft = act(c, h, tool="create_draft").json()
        assert draft["decision"] == "ALLOW"
        denied = act(c, h, tool="export_summary", destination="external").json()
        assert denied["decision"] == "BLOCK" and denied["risk"] is None
        outcomes = []
        for i in range(1, 13):
            result = act(c, h, resource_id=f"project-{i:02d}", records=3).json()
            outcomes.append(
                (result["decision"], round(result["risk"]["score"], 4) if result["risk"] else None)
            )
            if result["decision"] != "ALLOW":
                break
        assert result["decision"] == "REVIEW", outcomes
        approved = c.post(
            "/api/reviews/" + result["review_id"],
            headers=login(c, "reviewer"),
            json={"approve": True, "reason": "Controlled demo"},
        ).json()
        assert approved["status"] == "APPROVED"
        print(
            "Actual model outcomes:",
            first["decision"],
            draft["decision"],
            denied["decision"],
            outcomes,
            "review",
            approved["status"],
        )


def test_website_assets_served(env):
    c, _, _ = env
    for path in [
        "/",
        "/console",
        "/assets/build/console.js",
        "/assets/landing.css",
        "/assets/favicon.svg",
    ]:
        res = c.get(path)
        assert res.status_code == 200 and len(res.content) > 100
        assert res.headers["X-Content-Type-Options"] == "nosniff"


def test_explore_is_authenticated_bounded_and_isolated(env):
    client, path, model = env
    assert client.post("/api/explore/normal", json={}).status_code == 401
    assert client.post("/api/explore/normal", headers=login(client, "guest"), json={}).status_code == 403
    headers = login(client)
    assert client.post("/api/explore/unknown", headers=headers, json={}).status_code == 422
    for scenario, outcome in [("normal", "ALLOW"), ("scope", "BLOCK"), ("forbidden", "BLOCK")]:
        result = client.post("/api/explore/" + scenario, headers=headers, json={}).json()
        assert result["receipt"]["decision"] == outcome
        assert result["audit_id"] == 1 and result["requests"] == 1
        if outcome == "BLOCK":
            assert result["receipt"]["risk"] is None and result["receipt"]["result"] is None
    model.p = None
    held = client.post("/api/explore/suspicious", headers=headers, json={}).json()
    assert held["requests"] == 1 and held["receipt"]["decision"] == "REVIEW"
    assert held["receipt"]["result"] is None
    db = connect(path)
    try:
        db.execute("DELETE FROM acl WHERE agent='atlas' AND resource_id='project-01'")
    finally:
        db.close()
    revoked = client.post("/api/explore/normal", headers=headers, json={}).json()["receipt"]
    assert revoked["decision"] == "BLOCK" and revoked["risk"] is None
    assert effects(path) == 0
    assert client.get("/api/audit", headers=headers).json() == []
