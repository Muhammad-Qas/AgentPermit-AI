"""Serve an ephemeral port and a disposable database for the real browser test."""

import socket
import sys
from pathlib import Path

import uvicorn

from app.main import create_app


def serve():
    app = create_app(db_path=Path(sys.argv[1]))
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
        print(f"PORT {port}", flush=True)
        server = uvicorn.Server(uvicorn.Config(app, log_level="error"))
        server.run(sockets=[sock])


if __name__ == "__main__":
    serve()
