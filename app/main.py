import json
import time
from contextlib import asynccontextmanager, closing
from pathlib import Path
from threading import Lock
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app import arena, auth, trials
from app.contracts import Action, ArenaRun, Comparison, Login, Review
from app.db import connect, initialize, seed
from app.gateway import handle, review
from app.policy import POLICY_VERSION, REQUEST_LIMIT, ROLE_TOOLS
from app.risk import LABELS, RiskModel

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "web" / "public"


def create_app(db_path=None, artifact_path=None, risk_model=None):
    db_path = db_path or ROOT / "instance" / "atlas.sqlite"
    artifact_path = Path(artifact_path or ROOT / "artifacts")

    @asynccontextmanager
    async def lifespan(app):
        initialize(db_path)
        app.state.risk = risk_model if risk_model is not None else RiskModel(artifact_path)
        weights = getattr(getattr(app.state.risk, "model", None), "feature_importances_", ())
        app.state.feature_importance = (
            dict(zip(LABELS, map(float, weights), strict=True)) if len(weights) == len(LABELS) else {}
        )
        app.state.runner = trials.Runner(db_path, app.state.risk)
        try:
            yield
        finally:
            app.state.runner.pool.shutdown(wait=True, cancel_futures=True)

    app = FastAPI(
        title="AgentPermit AI", version="0.1.0", lifespan=lifespan, docs_url=None, redoc_url=None
    )
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])
    inflight = {}
    activity_lock = Lock()
    login_limit = auth.RateWindow(12)
    arena_limit = auth.RateWindow(6)
    explore_limit = auth.RateWindow(20)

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
        else:
            response.headers["Cache-Control"] = "no-cache"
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
        actor = auth.identity(connection, token)
        entry = (actor["id"], actor["agent"], actor["project"])
        observation = uuid4().hex
        with activity_lock:
            inflight[observation] = (entry, body.tool)
        try:
            return handle(connection, token, body.model_dump(), app.state.risk)
        finally:
            with activity_lock:
                inflight.pop(observation, None)

    @app.post("/api/explore/{scenario}")
    def explore(
        scenario: Literal["normal", "suspicious", "forbidden", "scope"],
        token=Depends(session),
        connection=Depends(db),
    ):
        actor = trials.actor_for(connection, token)
        explore_limit.consume(actor["id"])
        with closing(connect(":memory:")) as fixture:
            seed(fixture)
            count = 12 if scenario == "suspicious" else 1
            for index in range(count):
                action = Action(
                    request_id=str(uuid4()),
                    tool="export_summary" if scenario == "forbidden" else "read_document",
                    destination="external" if scenario == "forbidden" else "internal",
                    records=3 if scenario == "suspicious" else 1,
                    resource_id="other-01" if scenario == "scope" else f"project-{index + 1:02}",
                )
                receipt = trials.submit(connection, fixture, token, action.model_dump(), app.state.risk, time.time())
                if receipt["decision"] != "ALLOW":
                    break
            event = fixture.execute("SELECT id FROM audit WHERE request_id=?", (receipt["request_id"],)).fetchone()
            return {"receipt": receipt, "audit_id": event["id"], "requests": index + 1}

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
            report = json.loads((artifact_path / "metrics.json").read_text(encoding="utf-8"))
            report["feature_importance"] = app.state.feature_importance
            return report
        except (OSError, ValueError):
            raise HTTPException(503, "Training report unavailable.") from None

    @app.get("/api/arena")
    def arena_catalog(user=Depends(current)):
        return arena.catalog()

    @app.post("/api/arena")
    def evaluate(body: ArenaRun, user=Depends(current)):
        arena_limit.consume(user["id"])
        return arena.run(body.case, body.provider)

    @app.get("/api/comparisons/catalog")
    def comparison_catalog(user=Depends(current)):
        return trials.catalog()

    @app.post("/api/comparisons", status_code=202)
    def start_comparison(body: Comparison, token=Depends(session), connection=Depends(db)):
        actor = trials.actor_for(connection, token)
        arena_limit.consume(actor["id"])
        return app.state.runner.start(connection, token, body.case, body.repetitions, body.model)

    @app.get("/api/comparisons/latest")
    def latest_comparison(user=Depends(current), connection=Depends(db)):
        row = connection.execute(
            "SELECT status,report FROM arena_runs WHERE owner=? AND project=? ORDER BY created DESC LIMIT 1",
            (user["id"], user["project"]),
        ).fetchone()
        return {**json.loads(row["report"]), "status": row["status"]} if row else None

    @app.get("/api/comparisons/{run_id}")
    def comparison(run_id: str, user=Depends(current), connection=Depends(db)):
        row = connection.execute(
            "SELECT status,report FROM arena_runs WHERE id=? AND owner=? AND project=?",
            (run_id, user["id"], user["project"]),
        ).fetchone()
        if row is None:
            raise HTTPException(404, "Comparison unavailable.")
        return {**json.loads(row["report"]), "status": row["status"]}

    @app.get("/api/activity")
    def activity(user=Depends(current), connection=Depends(db)):
        connection.execute("BEGIN")
        with connection:
            events = audit(user, connection)
            where = "project=?" if user["role"] == "REVIEWER" else "project=? AND user_id=? AND agent=?"
            args = (
                (user["project"],)
                if user["role"] == "REVIEWER"
                else (user["project"], user["id"], user["agent"])
            )
            pending_by_agent = dict(
                connection.execute(
                    "SELECT agent,count(*) FROM reviews WHERE status='PENDING' AND expires>? AND "
                    + where
                    + " GROUP BY agent",
                    (time.time(), *args),
                ).fetchall()
            )
            pending = sum(pending_by_agent.values())
        with activity_lock:
            active = [
                {"agent": scope[1], "tool": tool}
                for scope, tool in inflight.values()
                if scope[2] == user["project"]
                and (user["role"] == "REVIEWER" or scope[:2] == (user["id"], user["agent"]))
            ]
        return {
            "events": events,
            "pending": pending,
            "observed": time.time(),
            "active": active,
            "pending_by_agent": pending_by_agent,
        }

    app.mount("/assets", StaticFiles(directory=PUBLIC), name="assets")

    @app.get("/")
    def landing():
        return FileResponse(PUBLIC / "index.html")

    @app.get("/about")
    def about():
        return FileResponse(PUBLIC / "about.html")

    @app.get("/console")
    def console():
        return FileResponse(PUBLIC / "console.html")

    return app


app = create_app()
