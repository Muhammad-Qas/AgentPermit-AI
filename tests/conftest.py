import pytest
from fastapi.testclient import TestClient
from test_gateway import ART, Stub

from app import local_model
from app.main import create_app


@pytest.fixture
def arena_env(tmp_path, monkeypatch):
    folder = tmp_path / "arena.sqlite"
    info = dict(
        state="LIVE", model="test-double", version="test", digest="test", detail="Injected for test"
    )
    monkeypatch.setattr(local_model, "local_status", lambda: info)
    with TestClient(create_app(folder, ART, Stub()), base_url="http://localhost") as c:
        yield c, folder, info
