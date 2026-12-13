"""Serve an ephemeral port and a disposable database for the real browser test."""

import socket
import sys
from pathlib import Path
from threading import Thread

import uvicorn

from app.main import create_app


def serve():
    if "--public" in sys.argv:
        from scripts.public_release import MODEL
        app = create_app(public_demo=True, artifact_path=MODEL)
    else:
        app = create_app(db_path=Path(sys.argv[1]))
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 8000 if "--guard-loopback" in sys.argv else 0))
        port = sock.getsockname()[1]
        print(f"PORT {port}", flush=True)
        server = uvicorn.Server(uvicorn.Config(app, log_level="error"))
        if "--until-stdin-closes" in sys.argv:
            # The owning test's pipe reaches the serving interpreter on Windows too.
            def wait_for_owner():
                sys.stdin.buffer.read()
                server.should_exit = True

            Thread(target=wait_for_owner, daemon=True).start()
        server.run(sockets=[sock])


if __name__ == "__main__":
    serve()
