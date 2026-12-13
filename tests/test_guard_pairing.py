import time
from contextlib import closing

from app.db import connect
from test_gateway import act, login

pytest_plugins = ["test_gateway"]


def test_guard_capability_scope_and_lifetime(env):
    client, path, model = env
    owner, guest = login(client), login(client, "guest")
    def pair():
        response = client.post("/api/guard/pair", headers=owner)
        assert response.status_code == 200
        code = {"Authorization": "Bearer " + response.json()["code"]}
        assert client.get("/api/guard/activity", headers=code).status_code == 401
        connected = client.post("/api/guard/connect", headers=code)
        connected.raise_for_status()
        assert client.post("/api/guard/connect", headers=code).status_code == 401
        return {"Authorization": "Bearer " + connected.json()["token"]}

    first = pair()
    view = pair()
    feed = "/api/guard/activity"
    assert client.get(feed, headers=first).status_code == 401
    assert act(client, view).status_code == 401
    act(client, guest)
    act(client, owner)
    act(client, owner, destination="external")
    model.p = 0.99
    act(client, owner)
    events = client.get(feed, headers=view).json()["events"]
    assert client.get(feed, headers=view).json()["pending_reviews"] == 1
    assert [e["decision"] for e in events] == ["REVIEW", "BLOCK", "ALLOW"]
    assert all(e["agent"] == "atlas" and "content" not in e for e in events)
    with closing(connect(path)) as db:
        db.execute("UPDATE guard_sessions SET expires=?", (time.time()-1,))
    assert client.get(feed, headers=view).status_code == 410
    view = pair()
    client.post("/api/guard/disconnect", headers=owner)
    assert client.get(feed, headers=view).status_code == 401
    view = pair()
    client.post("/api/logout", headers=owner)
    assert client.get(feed, headers=view).status_code == 401


def test_pairing_exposes_only_authorized_grant_metadata(env):
    from test_governance import setup_agent

    client, _, _ = env
    creds, _, reviewer, base, grant = setup_agent(client)
    client.post(base + "/grants", headers=reviewer, json=grant).raise_for_status()

    def access(headers):
        code = client.post("/api/guard/pair", headers=headers).json()["code"]
        connected = client.post("/api/guard/connect", headers={"Authorization": "Bearer " + code})
        view = {"Authorization": "Bearer " + connected.json()["token"]}
        assert client.post(base + "/status", headers=view, json={"status": "SUSPENDED"}).status_code == 401
        return client.get("/api/guard/activity", headers=view).json()["access"]

    visible = access(login(client))
    assert any(agent["agent"] == creds["agent"] for agent in visible["agents"])
    assert visible["grants"][0]["task_id"] == grant["task_id"]
    assert creds["password"] not in str(visible)
    guest = access(login(client, "guest"))
    assert all(agent["agent"] != creds["agent"] for agent in guest["agents"])
    assert not guest["grants"]
