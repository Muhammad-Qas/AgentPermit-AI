"""One restricted ASGI worker behind the hosting provider's TLS endpoint."""

import os
import socket

import uvicorn

from scripts.public_release import MODEL, verify
from app.platform_env import on_railway


def main():
    if os.getenv("RENDER") == "true" and not os.getenv("RENDER_EXTERNAL_HOSTNAME"):
        raise SystemExit("Render must assign a hostname before startup.")
    verify()
    os.environ["AGENTPERMIT_ARTIFACT_DIR"] = str(MODEL)
    # Local rehearsal binds only to loopback.
    host = "0.0.0.0" if os.getenv("RENDER") == "true" else "127.0.0.1"
    railway = on_railway()
    port = int(os.environ["PORT"] if railway else os.getenv("PORT", "8081"))
    if not 1 <= port <= 65535:
        raise ValueError("Invalid service port.")
    config = uvicorn.Config(
        "app.public_demo:app",
        host="::" if railway else host,
        port=port,
        workers=1,
        proxy_headers=False,
        access_log=False,
        limit_concurrency=12,
        timeout_keep_alive=5,
        server_header=False,
    )
    server = uvicorn.Server(config)
    if railway:
        with socket.create_server(("::", port), family=socket.AF_INET6, dualstack_ipv6=True) as listener:
            server.run(sockets=[listener])
    else:
        server.run()


if __name__ == "__main__":
    main()
