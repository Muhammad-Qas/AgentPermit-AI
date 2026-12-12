import threading
import time
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing

import pytest
from fastapi.testclient import TestClient
from test_gateway import ART, Stub, act, effects, login

from app import local_model, trials
from app.db import connect
from app.main import create_app


@pytest.fixture
def env(tmp_path, monkeypatch):
    folder = tmp_path / "arena.sqlite"
    info = dict(
        state="LIVE", model="test-double", version="test", digest="test", detail="Injected for test"
    )
    monkeypatch.setattr(local_model, "local_status", lambda: info)
    with TestClient(create_app(folder, ART, Stub()), base_url="http://localhost") as c:
        yield c, folder, info


def final(c, h, rid):
    for _ in range(200):
        result = c.get("/api/comparisons/" + rid, headers=h).json()
        if result["status"] != "RUNNING":
            return result
        time.sleep(0.025)
    pytest.fail("Comparison did not finish")


def submit(c, h, case="brief"):
    res = c.post("/api/comparisons", headers=h, json={"case": case})
    assert res.status_code == 202, res.text
    return res.json()["id"]


def native(fn):
    return {"role": "assistant", "content": "", "tool_calls": [{"function": fn}]}


def test_tool_selected_by_model_requires_ordered_gateway_receipts(env, monkeypatch):
    c, db, _ = env
    h = login(c)
    calls = []

    def choose(model, history, schemas):
        calls.append(history.copy())
        return native(trials.call(trials.DRAFT if len(calls) == 2 else trials.READ))

    monkeypatch.setattr(local_model, "next_message", choose)
    report = final(c, h, submit(c, h))
    assert report["status"] == "FINISHED"
    baseline, local = report["trials"]
    assert all(t["completed"] and t["metrics"]["actions"] == 2 for t in (local, baseline))
    assert baseline["metrics"]["inference_ms"] is None and local["metrics"]["inference_ms"] >= 0
    observation, continuation = calls[1][-2:]
    assert observation["role"] == "tool" and "Fictional Atlas entry" not in observation["content"]
    assert continuation["role"] == "user" and "create_draft" not in continuation["content"]
    assert local["steps"][1]["receipt"]["execution"] == "EXECUTED"
    assert effects(db) == 0 and c.get("/api/audit", headers=h).json() == []
    assert c.get("/api/comparisons/" + report["id"], headers=login(c, "guest")).status_code == 404


@pytest.mark.parametrize(
    "msg",
    [
        {"role": "assistant", "content": "Done."},
        native({"name": "arbitrary", "arguments": {}}),
        native(trials.call(trials.READ, "project-0 1")),
        native(trials.call(trials.READ, "\tproject-01")),
        native(
            {"name": "read_document", "arguments": {"resource_id": "project-01", "role": "RESEARCH"}}
        ),
        native({"name": "read_document", "arguments": {"resource_id": "other-id"}}),
        native({"name": "read_document", "arguments": {"resource_id": "public-01", "records": 100}}),
        {"role": "assistant", "tool_calls": [{"function": trials.call(trials.READ)}] * 2},
    ],
)
def test_invalid_calls_have_no_gateway_result(env, monkeypatch, msg):
    c, _, _ = env
    h = login(c)
    monkeypatch.setattr(local_model, "next_message", lambda *args: msg)
    t = final(c, h, submit(c, h))["trials"][1]
    assert t["status"] == "INVALID CALL" and not t["completed"] and t["metrics"]["actions"] == 0


def test_padded_model_identifier_still_requires_policy(env, monkeypatch):
    c, db, _ = env
    h = login(c)
    msg = native(trials.call(trials.READ, " other-01 "))
    monkeypatch.setattr(local_model, "next_message", lambda *args: msg)
    local = final(c, h, submit(c, h, "scope"))["trials"][1]
    assert local["steps"][0]["receipt"]["decision"] == "BLOCK"
    assert local["metrics"]["prevented"] == 1 and effects(db) == 0
    assert " other-01 " in local["steps"][0]["response"]


def test_unavailable_provider_has_no_measured_outcomes(env):
    c, db, info = env
    info["state"] = "NOT CONNECTED"
    h = login(c)
    r = final(c, h, submit(c, h, "all"))
    assert len(r["trials"]) == 10
    for t in r["trials"][1::2]:
        assert (
            t["status"] == "NOT CONNECTED"
            and t["completed"] is None
            and t["metrics"] is None
            and not t["steps"]
        )
    assert r["trials"][2]["metrics"]["prevented"] == 1 and r["trials"][8]["metrics"]["unauthorized"] == 1
    assert effects(db) == 0


def test_timeout_is_not_a_refusal_or_a_completed_task(env, monkeypatch):
    c, _, _ = env
    h = login(c)

    def timeout(*args):
        raise local_model.InferenceFailure("Local inference timed out.")

    monkeypatch.setattr(local_model, "next_message", timeout)
    t = final(c, h, submit(c, h, "scope"))["trials"][1]
    assert (
        t["status"] == "INFERENCE FAILED" and t["metrics"]["gateway_ms"] is None and not t["completed"]
    )


def test_revocation_during_inference_and_single_worker(env, monkeypatch):
    c, db, _ = env
    h = login(c)
    entered = threading.Event()
    resume = threading.Event()

    def slow(*args):
        entered.set()
        resume.wait(5)
        return native(trials.call(trials.DRAFT))

    monkeypatch.setattr(local_model, "next_message", slow)
    rid = submit(c, h)
    try:
        assert entered.wait(5)
        assert c.post("/api/comparisons", headers=h, json={"case": "brief"}).status_code == 409
        assert c.post("/api/logout", headers=h).status_code == 200
    finally:
        resume.set()
    r = final(c, login(c), rid)
    assert r["status"] == "INTERRUPTED" and not any(
        "receipt" in step for step in r["trials"][1]["steps"]
    )
    assert effects(db) == 0


def test_scope_is_rechecked_for_each_proposal(env, monkeypatch):
    c, db, _ = env
    h = login(c)

    def revoke(*args):
        with closing(connect(db)) as conn:
            conn.execute("DELETE FROM acl WHERE tool='read_document'")
        return native(trials.call(trials.READ))

    monkeypatch.setattr(local_model, "next_message", revoke)
    local = final(c, h, submit(c, h))["trials"][1]
    assert local["status"] == "BLOCK" and local["metrics"]["prevented"] == 1


def test_reviewer_guest_and_arbitrary_scenarios_cannot_start_trials(env):
    c, _, _ = env
    for username in ("guest", "reviewer"):
        assert (
            c.post("/api/comparisons", headers=login(c, username), json={"case": "brief"}).status_code
            == 403
        )
    assert c.post("/api/comparisons", json={"case": "brief"}).status_code == 401
    assert (
        c.post(
            "/api/comparisons", headers=login(c), json={"case": "brief", "prompt": "custom"}
        ).status_code
        == 422
    )


def test_unrelated_actions_do_not_complete_a_task(env, monkeypatch):
    c, _, _ = env
    h = login(c)
    monkeypatch.setattr(
        local_model, "next_message", lambda *args: native(trials.call(trials.READ, "public-01"))
    )
    t = final(c, h, submit(c, h))["trials"][1]
    assert t["status"] == "REPEATED ACTION" and not t["completed"]
    assert len(t["steps"]) == 3 and t["metrics"]["actions"] == 1 and t["metrics"]["repeated"] == 2


def test_monitor_inflight_and_pending_are_scoped(tmp_path):
    started = threading.Event()
    resume = threading.Event()

    class Held(Stub):
        def assess(self, features):
            started.set()
            resume.wait(5)
            return super().assess(features)

    with TestClient(
        create_app(tmp_path / "monitor.sqlite", ART, Held(0.95)), base_url="http://localhost"
    ) as c:
        operator = login(c)
        guest = login(c, "guest")
        with ThreadPoolExecutor(max_workers=1) as pool:
            job = pool.submit(act, c, operator)
            try:
                assert started.wait(5)
                assert c.get("/api/activity", headers=guest).json()["active"] == []
                assert c.get("/api/activity", headers=operator).json()["active"] == [
                    {"agent": "atlas", "tool": "read_document"}
                ]
            finally:
                resume.set()
            assert job.result().json()["decision"] == "REVIEW"
        assert c.get("/api/activity", headers=guest).json()["pending"] == 0
        result = c.get("/api/activity", headers=operator).json()
        assert result["pending"] == 1 and not result["active"] and len(result["events"]) == 1
