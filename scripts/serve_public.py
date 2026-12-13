"""One restricted ASGI worker. TLS termination is performed by Render."""

import os

import uvicorn

from scripts.public_release import MODEL, verify


def main():
    if os.getenv("RENDER") == "true" and not os.getenv("RENDER_EXTERNAL_HOSTNAME"):
        raise SystemExit("Render must assign a hostname before startup.")
    verify()
    os.environ["AGENTPERMIT_ARTIFACT_DIR"] = str(MODEL)
    # Local rehearsal binds only to loopback.
    host = "0.0.0.0" if os.getenv("RENDER") == "true" else "127.0.0.1"
    uvicorn.run(
        "app.public_demo:app",
        host=host,
        port=int(os.getenv("PORT", "8081")),
        workers=1,
        proxy_headers=False,
        access_log=False,
        limit_concurrency=12,
        timeout_keep_alive=5,
        server_header=False,
    )


if __name__ == "__main__":
    main()
