import subprocess
import sys
import time

import httpx
import pytest

from scripts.sdk_demo import demonstrate
from sdk import AgentPermit, GatewayError


def test_sdk_over_loopback(tmp_path):
    p = subprocess.Popen(
        [
            sys.executable,
            "-u",
            "-m",
            "web.tests.server",
            str(tmp_path / "sdk.sqlite"),
            "--until-stdin-closes",
        ],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        text=True,
    )
    try:
        base = "http://127.0.0.1:" + p.stdout.readline().split()[1]
        for _ in range(100):
            try:
                if httpx.get(base + "/api/health", trust_env=False, timeout=2).json()["model_ready"]:
                    break
            except httpx.HTTPError:
                pass
            time.sleep(0.1)
        assert demonstrate(base, "DemoPermit!26") == ["ALLOW", "BLOCK", "REVIEW"]
        with AgentPermit(base) as client:
            client.login("guest", "DemoPermit!26")
            assert client.audit() == []
            with pytest.raises(GatewayError) as e:
                client.register("Guest")
            assert e.value.status == 403
            with pytest.raises(ValueError):
                client.request("GET", "https://example.org")
    finally:
        p.stdin.close()
        p.wait(timeout=20)
