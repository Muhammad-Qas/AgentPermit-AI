import io
from concurrent.futures import ThreadPoolExecutor
from zipfile import ZipFile

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from scripts.public_release import GUARD, MODEL, verify
from test_gateway import login


def test_cloud_requires_assigned_host(monkeypatch):
    monkeypatch.setenv("RENDER", "true")
    monkeypatch.delenv("RENDER_EXTERNAL_HOSTNAME", raising=False)
    with pytest.raises(ValueError):
        create_app()
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "demo.example")
    with TestClient(create_app(artifact_path=MODEL), base_url="https://demo.example") as c:
        assert c.get("/ready").json() == {"ready": True}
        assert c.get("/api/health").json()["mode"] == "restricted public demonstration"
        assert c.get("/ready", headers={"Host": "unassigned.example"}).status_code == 400
        assert c.get("/api/governance").status_code == 403
        assert c.get("/openapi.json").status_code == 404


def test_railway_public_mode(monkeypatch):
    domain = "agentpermit-test.up.railway.app"
    monkeypatch.setenv("RAILWAY_SERVICE_ID", "fixture")
    monkeypatch.delenv("RAILWAY_PUBLIC_DOMAIN", raising=False)
    with pytest.raises(ValueError):
        create_app()
    monkeypatch.setenv("RAILWAY_PUBLIC_DOMAIN", "*.up.railway.app")
    with pytest.raises(ValueError):
        create_app()
    monkeypatch.setenv("RAILWAY_PUBLIC_DOMAIN", domain)
    with TestClient(create_app(artifact_path=MODEL), base_url="https://" + domain) as c:
        for host in (domain, "healthcheck.railway.app"):
            assert c.get("/ready", headers={"Host": host}).json() == {"ready": True}
        assert c.get("/ready", headers={"Host": "other.up.railway.app"}).status_code == 400
        assert c.get("/api/governance", headers=login(c)).status_code == 403
        session = login(c)
        assert c.post("/api/explore/normal", headers=session).is_success
        assert c.post("/api/logout", headers=session).is_success
        assert c.post("/api/explore/normal", headers=session).status_code == 401


def test_railway_listener(monkeypatch):
    from unittest.mock import MagicMock
    from scripts import serve_public

    monkeypatch.setenv("RAILWAY_SERVICE_ID", "fixture")
    monkeypatch.setenv("PORT", "7241")
    listener, server = MagicMock(), MagicMock()
    monkeypatch.setattr(serve_public.socket, "create_server", listener)
    monkeypatch.setattr(serve_public.uvicorn, "Server", server)
    serve_public.main()
    listener.assert_called_once_with(("::", 7241), family=serve_public.socket.AF_INET6, dualstack_ipv6=True)
    config = server.call_args.args[0]
    assert config.app == "app.public_demo:app" and not config.proxy_headers
    server.return_value.run.assert_called_once_with(sockets=[listener.return_value.__enter__.return_value])


def test_cloud_visitors_and_public_evidence():
    verify()
    with TestClient(create_app(public_demo=True, artifact_path=MODEL), base_url="http://localhost") as c:
        first, second = login(c), login(c)
        assert first != second

        def run(headers):
            return c.post("/api/explore/normal", headers=headers).json()

        with ThreadPoolExecutor(max_workers=2) as pool:
            a, b = pool.map(run, (first, second))
        assert a["receipt"]["request_id"] != b["receipt"]["request_id"]
        assert a["receipt"]["decision"] == b["receipt"]["decision"] == "ALLOW"
        assert a["audit_id"] == b["audit_id"] == 1
        assert c.post("/api/logout", headers=first).is_success
        assert c.post("/api/explore/normal", headers=first).status_code == 401
        for case, expected in (("suspicious", "REVIEW"), ("scope", "BLOCK"), ("forbidden", "BLOCK")):
            assert (
                c.post("/api/explore/" + case, headers=second).json()["receipt"]["decision"] == expected
            )
        for path in ("audit/export", "reviews", "arena", "comparisons", "governance", "guard/activity"):
            assert c.get("/api/" + path, headers=second).status_code == 403
        assert c.post("/api/login", content=b"x" * 4100).status_code == 413
        assert c.get("/console").status_code == 200
        assert "recorded local inference" in c.get("/console").text
        assert set(ZipFile(io.BytesIO(c.get("/guard.zip").content)).namelist()) == set(GUARD)


def test_public_model_failure_holds(tmp_path):
    with TestClient(
        create_app(public_demo=True, artifact_path=tmp_path), base_url="http://localhost"
    ) as c:
        assert c.get("/ready").status_code == 503
        result = c.post("/api/explore/normal", headers=login(c)).json()["receipt"]
        assert result["decision"] == "REVIEW" and result["result"] is None


def test_public_login_budget():
    with TestClient(create_app(public_demo=True, artifact_path=MODEL), base_url="http://localhost") as c:
        for _ in range(12):
            assert (
                c.post("/api/login", json={"username": "reviewer", "password": "demo"}).status_code
                == 403
            )
        assert c.post("/api/login", json={"username": "reviewer", "password": "demo"}).status_code == 429
