import json
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app import arena, auth
from app.contracts import Action, ArenaRun, Login, Review
from app.db import connect, initialize
from app.gateway import handle, review
from app.policy import POLICY_VERSION, REQUEST_LIMIT, ROLE_TOOLS
from app.risk import RiskModel

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "web" / "public"


def create_app(db_path=None, artifact_path=None, risk_model=None):
    db_path = db_path or ROOT / "instance" / "atlas.sqlite"
    artifact_path = Path(artifact_path or ROOT / "artifacts")

    @asynccontextmanager
    async def lifespan(app):
        initialize(db_path)
        app.state.risk = risk_model if risk_model is not None else RiskModel(artifact_path)
        yield

    app = FastAPI(
        title="AgentPermit AI", version="0.1.0", lifespan=lifespan, docs_url=None, redoc_url=None
    )
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])
    login_limit = auth.RateWindow(12)
    arena_limit = auth.RateWindow(6)

    @app.middleware("http")
    async def headers(request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; "
            "connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
        )
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.exception_handler(RequestValidationError)
    async def invalid_request(request, exc):
        return JSONResponse({"detail": "Invalid request fields."}, status_code=422)

    def db():
        connection = connect(db_path)
        try:
            yield connection
        finally:
            connection.close()

    def session(authorization: Annotated[str | None, Header()] = None):
        if not authorization or not authorization.startswith("Bearer ") or len(authorization) > 256:
            raise HTTPException(401, "Sign in to continue.")
        return auth.token_digest(authorization[7:])

    def current(token=Depends(session), connection=Depends(db)):
        return auth.identity(connection, token)

    @app.get("/api/health")
    def health():
        return {
            "status": "online",
            "model_ready": app.state.risk.model is not None,
            "mode": "fictional localhost sandbox",
        }

    @app.post("/api/login")
    def login(body: Login, request: Request, connection=Depends(db)):
        login_limit.consume(request.client.host if request.client else "local")
        return auth.sign_in(connection, body)

    @app.post("/api/logout")
    def logout(token=Depends(session), connection=Depends(db)):
        connection.execute("DELETE FROM sessions WHERE token_hash=?", (token,))
        return {"ok": True}

    @app.get("/api/me")
    def me(user=Depends(current)):
        return auth.public_identity(user)

    @app.post("/api/actions")
    def action(body: Action, token=Depends(session), connection=Depends(db)):
        return handle(connection, token, body.model_dump(), app.state.risk)

    @app.get("/api/audit")
    def audit(user=Depends(current), connection=Depends(db)):
        if user["role"] == "REVIEWER":
            rows = connection.execute(
                "SELECT * FROM audit WHERE project=? ORDER BY id DESC LIMIT 150", (user["project"],)
            )
        else:
            rows = connection.execute(
                "SELECT * FROM audit WHERE user_id=? AND agent=? AND project=? ORDER BY id DESC LIMIT 150",
                (user["id"], user["agent"], user["project"]),
            )
        return [dict(row) for row in rows]

    @app.get("/api/reviews")
    def reviews(user=Depends(current), connection=Depends(db)):
        if user["role"] != "REVIEWER":
            raise HTTPException(403, "Reviewer permission required.")
        rows = connection.execute(
            """SELECT r.id,r.request_id,r.action,r.expires,r.status,r.agent,q.receipt FROM reviews r
               JOIN requests q USING(user_id,agent,request_id) WHERE r.project=?
               ORDER BY (r.status='PENDING' AND r.expires>?) DESC, r.rowid DESC LIMIT 100""",
            (user["project"], time.time()),
        )
        items = [dict(row) for row in rows]
        for item in items:
            item["action"] = json.loads(item["action"])
            receipt = json.loads(item.pop("receipt"))
            item.update(reason=receipt["reason"], risk=receipt["risk"])
            if item["status"] == "PENDING" and item["expires"] <= time.time():
                item["status"] = "EXPIRED"
        return items

    @app.post("/api/reviews/{review_id}")
    def decide(review_id: str, body: Review, token=Depends(session), connection=Depends(db)):
        return review(connection, token, review_id, body, app.state.risk)

    @app.get("/api/policies")
    def policies(user=Depends(current)):
        permissions = []
        for role in ("GUEST", "RESEARCH", "REVIEWER"):
            allowed = ROLE_TOOLS.get(role, set())
            scopes = []
            for tool in ("read_document", "create_draft", "export_summary"):
                scope = "Denied"
                if tool in allowed:
                    scope = "Assigned internal + ACL"
                    if tool == "read_document":
                        scope = "Public" if role == "GUEST" else "Public or assigned internal + ACL"
                scopes.append(scope)
            permissions.append([role.title(), *scopes])
        return {"version": POLICY_VERSION, "quota": REQUEST_LIMIT, "permissions": permissions}

    @app.get("/api/metrics")
    def metrics(user=Depends(current)):
        try:
            return json.loads((artifact_path / "metrics.json").read_text(encoding="utf-8"))
        except (OSError, ValueError):
            raise HTTPException(503, "Training report unavailable.") from None

    @app.get("/api/arena")
    def arena_catalog(user=Depends(current)):
        return arena.catalog()

    @app.post("/api/arena")
    def evaluate(body: ArenaRun, user=Depends(current)):
        arena_limit.consume(user["id"])
        return arena.run(body.case, body.provider)

    app.mount("/assets", StaticFiles(directory=PUBLIC), name="assets")

    @app.get("/")
    def landing():
        return FileResponse(PUBLIC / "index.html")

    @app.get("/console")
    def console():
        return FileResponse(PUBLIC / "console.html")

    return app


app = create_app()
