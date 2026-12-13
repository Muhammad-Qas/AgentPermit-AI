import time
from contextlib import closing

from app.db import connect
from test_gateway import act, env, login


def test_guard_capability_scope_and_lifetime(env):
    client, path, model = env
    owner, guest = login(client), login(client, "guest")
    def pair():
        response = client.post("/api/guard/pair", headers=owner)
        assert response.status_code == 200
        return {"Authorization": "Bearer " + response.json()["code"]}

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
    assert client.get(feed, headers=view).status_code == 401
    view = pair()
    client.post("/api/guard/disconnect", headers=owner)
    assert client.get(feed, headers=view).status_code == 401
    view = pair()
    client.post("/api/logout", headers=owner)
    assert client.get(feed, headers=view).status_code == 401
