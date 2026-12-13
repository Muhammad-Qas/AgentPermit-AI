import time
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing

from app.db import connect
from test_gateway import act, effects, login
from test_governance import proposal, setup_agent

pytest_plugins = ["test_gateway"]


def test_concurrent_approval_commits_one_execution_and_reviewer(env):
    client, path, model = env
    model.p = 0.99
    operator, reviewer = login(client), login(client, "reviewer")
    held = act(client, operator, tool="create_draft").json()
    assert held["decision"] == "REVIEW" and effects(path) == 0
    url = "/api/reviews/" + held["review_id"]
    body = {"approve": True, "reason": "Fictional brief verified"}
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda _: client.post(url, headers=reviewer, json=body), range(2)))
    assert sorted(r.status_code for r in responses) == [200, 409]
    assert effects(path) == 1
    row = client.get("/api/reviews", headers=reviewer).json()[0]
    assert (row["status"], row["execution"]) == ("APPROVED", "EXECUTED")
    with closing(connect(path)) as db:
        logged = db.execute("SELECT reviewer,reason FROM reviews WHERE id=?", (held["review_id"],)).fetchone()
        assert logged["reviewer"] and logged["reason"] == body["reason"]
        assert db.execute("SELECT count(*) FROM audit WHERE phase='REVIEW' AND execution='EXECUTED'").fetchone()[0] == 1
    assert act(client, operator, tool="create_draft").json()["decision"] == "REVIEW"


def test_suspension_cancels_granted_pending_execution(env):
    client, path, model = env
    creds, service, reviewer, base, grant = setup_agent(client)
    operator = login(client)
    client.post(base + "/grants", headers=reviewer, json=grant).raise_for_status()
    model.p = 0.99
    held = client.post("/api/actions", headers=service, json=proposal()).json()
    for state in ("SUSPENDED", "ACTIVE"):
        assert client.post(base + "/status", headers=operator, json={"status": state}).status_code == 403
    client.post(base + "/status", headers=reviewer, json={"status": "SUSPENDED"}).raise_for_status()
    assert client.post("/api/actions", headers=service, json=proposal()).status_code == 401
    client.post(base + "/status", headers=reviewer, json={"status": "ACTIVE"}).raise_for_status()
    resolved = client.post("/api/reviews/" + held["review_id"], headers=reviewer,
                           json={"approve": True, "reason": "Recheck after suspension"})
    assert resolved.json()["status"] == "EXPIRED" and effects(path) == 0
    assert client.post("/api/actions", headers=service, json=proposal()).status_code == 401
    assert client.post("/api/login", json={k: creds[k] for k in ("username", "password")}).is_success


def test_pair_expiry_parent_cap_and_history_after_reconnect(env):
    c, path, _ = env
    owner = login(c)
    act(c, owner)
    def code():
        return {"Authorization": "Bearer " + c.post("/api/guard/pair", headers=owner).json()["code"]}
    old = code()
    with closing(connect(path)) as db:
        db.execute("UPDATE guard_codes SET expires=?", (time.time()-1,))
    assert c.post("/api/guard/connect", headers=old).status_code == 410
    for _ in range(2):
        live = c.post("/api/guard/connect", headers=code()).json()
        assert time.time() < live["expires"] <= time.time() + 1800
        view = {"Authorization": "Bearer " + live["token"]}
        assert len(c.get("/api/guard/activity", headers=view).json()["events"]) == 1
        c.post("/api/guard/disconnect", headers=owner).raise_for_status()
        assert c.get("/api/guard/activity", headers=view).status_code == 401
