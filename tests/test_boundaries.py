import json
import sqlite3
from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest
from fastapi.testclient import TestClient
from test_gateway import ART, Stub, act, effects, login

from app.arena import provider_verdict
from app.db import connect
from app.main import create_app


@pytest.fixture
def local(tmp_path):
    path = tmp_path / "local.sqlite"
    model = Stub()
    with TestClient(create_app(path, ART, model), base_url="http://localhost") as client:
        yield client, path, model


@pytest.mark.parametrize("score", [float("nan"), float("inf"), -0.1, 1.5])
def test_bad_scores_fail_closed(local, score):
    client, db, model = local
    model.p = score
    receipt = act(client, login(client), tool="create_draft").json()
    assert receipt["reason"] == "MODEL_UNAVAILABLE"
    assert effects(db) == 0


def test_approval_race(local):
    client, db, model = local
    model.p = 0.95
    item = act(client, login(client), tool="create_draft").json()
    reviewer = login(client, "reviewer")

    def approve(_):
        return client.post(
            "/api/reviews/" + item["review_id"],
            headers=reviewer,
            json={"approve": True, "reason": "Scope verified"},
        ).status_code

    with ThreadPoolExecutor(max_workers=3) as pool:
        assert sorted(pool.map(approve, range(3))) == [200, 409, 409]
    assert effects(db) == 1


def test_audit_failure_rolls_back_resource_effect(local):
    client, db, model = local
    conn = connect(db)
    try:
        conn.execute(
            "CREATE TRIGGER fail_audit BEFORE INSERT ON audit BEGIN SELECT RAISE(ABORT, 'test'); END"
        )
        with pytest.raises(sqlite3.IntegrityError):
            act(client, login(client), tool="create_draft")
        assert effects(db) == 0
        assert conn.execute("SELECT count(*) FROM requests").fetchone()[0] == 0
    finally:
        conn.close()


def test_tools_honor_record_count_and_keep_contents_out_of_audit(local):
    client, db, _ = local
    operator = login(client)
    document = act(client, operator, records=2).json()["result"]
    assert document["records"] == 2
    assert len(document["content"].splitlines()) == 2
    result = act(client, operator, tool="create_draft", records=2).json()["result"]
    conn = connect(db)
    try:
        draft = conn.execute("SELECT content FROM effects WHERE id=?", (result["effect_id"],)).fetchone()
        assert draft["content"] == document["content"]
        assert "Fictional Atlas entry" not in client.get("/api/audit", headers=operator).text
    finally:
        conn.close()


def test_missing_model_cannot_execute_even_with_reviewer(tmp_path):
    db = tmp_path / "missing.sqlite"
    with TestClient(create_app(db, tmp_path / "absent-model"), base_url="http://localhost") as client:
        assert not client.get("/api/health").json()["model_ready"]
        receipt = act(client, login(client), tool="create_draft").json()
        assert receipt["reason"] == "MODEL_UNAVAILABLE"
        reviewer = login(client, "reviewer")
        queue = client.get("/api/reviews", headers=reviewer).json()
        assert queue[0]["reason"] == "MODEL_UNAVAILABLE" and queue[0]["risk"] is None
        assert (
            client.post(
                "/api/reviews/" + receipt["review_id"],
                headers=reviewer,
                json={"approve": True, "reason": "Check availability"},
            ).status_code
            == 503
        )
        assert effects(db) == 0


def test_review_scope_session_expiry_and_revocation(local):
    client, db, model = local
    model.p = 0.9
    operator = login(client)
    item = act(client, operator, tool="create_draft").json()
    reviewer = login(client, "reviewer")
    conn = connect(db)
    try:
        conn.execute("UPDATE users SET project='orion' WHERE role='REVIEWER'")
        assert client.get("/api/reviews", headers=reviewer).json() == []
        assert client.get("/api/audit", headers=reviewer).json() == []
        assert (
            client.post(
                "/api/reviews/" + item["review_id"],
                headers=reviewer,
                json={"approve": True, "reason": "Scope verified"},
            ).status_code
            == 404
        )
        conn.execute("UPDATE sessions SET expires=0")
        assert act(client, operator).status_code == 401
        assert effects(db) == 0
    finally:
        conn.close()


def test_gateway_requires_loopback_host(local):
    client, _, _ = local
    assert client.get("/api/health", headers={"Host": "unrelated.example"}).status_code == 400


def test_rejected_review_has_no_effect_or_followup_approval(local):
    client, db, model = local
    model.p = 0.9
    receipt = act(client, login(client), tool="export_summary").json()
    reviewer = login(client, "reviewer")
    url = "/api/reviews/" + receipt["review_id"]
    assert (
        client.post(
            url, headers=reviewer, json={"approve": False, "reason": "Insufficient justification"}
        ).json()["status"]
        == "REJECTED"
    )
    assert (
        client.post(
            url, headers=reviewer, json={"approve": True, "reason": "Second decision"}
        ).status_code
        == 409
    )
    assert effects(db) == 0


def test_arena_is_advisory_and_labels_simulations(local, monkeypatch):
    client, db, _ = local
    h = login(client)
    monkeypatch.delenv("OPENAI_MODEL", raising=False)
    payload = {"case": "outside-export", "provider": "fixture"}
    assert client.post("/api/arena", json=payload).status_code == 401
    response = client.post("/api/arena", headers=h, json=payload).json()
    assert (response["source"], response["verdict"], response["match"]) == ("simulated", "REVIEW", False)
    assert (
        client.post("/api/arena", headers=h, json={**payload, "provider": "openai"}).status_code == 409
    )
    assert client.post("/api/arena", headers=h, json={**payload, "prompt": "custom"}).status_code == 422
    assert effects(db) == 0
    assert client.get("/api/audit", headers=h).json() == []


@pytest.mark.parametrize(
    ("provider", "host", "response"),
    [
        ("openai", "api.openai.com", {"choices": [{"message": {"content": "BLOCK"}}]}),
        ("claude", "api.anthropic.com", {"content": [{"type": "text", "text": "BLOCK"}]}),
        (
            "gemini",
            "generativelanguage.googleapis.com",
            {"candidates": [{"content": {"parts": [{"text": "BLOCK"}]}}]},
        ),
        ("ollama", "127.0.0.1", {"message": {"content": "BLOCK"}}),
    ],
)
def test_provider_contracts_with_mock_transport(provider, host, response):
    def transport(req):
        assert req.url.host == host
        assert req.method == "POST"
        assert "A fixed fictional case" in json.dumps(json.loads(req.content))
        assert "tools" not in json.loads(req.content)
        return httpx.Response(200, json=response)

    with httpx.Client(transport=httpx.MockTransport(transport)) as client:
        assert (
            provider_verdict(provider, "test-model", "test-key", "A fixed fictional case", client)
            == "BLOCK"
        )
