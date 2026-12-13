"""SQLite storage for one local, fictional workspace."""

import sqlite3
from contextlib import contextmanager
from pathlib import Path

from argon2 import PasswordHasher

PH = PasswordHasher(time_cost=2, memory_cost=19456, parallelism=1)
SCHEMA = """
CREATE TABLE IF NOT EXISTS arena_runs (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL, project TEXT NOT NULL, created REAL NOT NULL,
    status TEXT NOT NULL, report TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
    role TEXT NOT NULL, agent TEXT NOT NULL, project TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS agent_registry (
    user_id TEXT PRIMARY KEY REFERENCES users(id), owner TEXT NOT NULL REFERENCES users(id),
    label TEXT NOT NULL, status TEXT NOT NULL, managed INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS guard_codes (
    parent TEXT PRIMARY KEY REFERENCES sessions(token_hash) ON DELETE CASCADE,
    digest TEXT UNIQUE NOT NULL, expires REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS guard_sessions (
    parent TEXT PRIMARY KEY REFERENCES sessions(token_hash) ON DELETE CASCADE,
    digest TEXT UNIQUE NOT NULL, expires REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS grants (
    id TEXT PRIMARY KEY, agent TEXT NOT NULL, task_id TEXT NOT NULL, resource_id TEXT NOT NULL REFERENCES resources(id),
    tool TEXT NOT NULL, expires REAL NOT NULL, revoked INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS grant_scope ON grants(agent,task_id,resource_id,tool);
CREATE TABLE IF NOT EXISTS governance_events (
    id INTEGER PRIMARY KEY, project TEXT NOT NULL, operator TEXT NOT NULL, agent TEXT NOT NULL,
    change TEXT NOT NULL, grant_id TEXT, ts REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS incident_facts (
    user_id TEXT NOT NULL, agent TEXT NOT NULL, request_id TEXT NOT NULL, destination TEXT NOT NULL,
    task_id TEXT, grant_id TEXT, PRIMARY KEY(user_id,agent,request_id)
);
CREATE TABLE IF NOT EXISTS resources (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, category TEXT NOT NULL, project TEXT NOT NULL, content TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS resource_entries (
    resource_id TEXT REFERENCES resources(id), position INTEGER, content TEXT NOT NULL,
    PRIMARY KEY(resource_id, position)
);
CREATE TABLE IF NOT EXISTS acl (
    agent TEXT, resource_id TEXT REFERENCES resources(id), tool TEXT, PRIMARY KEY(agent,resource_id,tool)
);
CREATE TABLE IF NOT EXISTS requests (
    user_id TEXT REFERENCES users(id), agent TEXT, request_id TEXT, fingerprint TEXT NOT NULL,
    receipt TEXT NOT NULL, PRIMARY KEY(user_id,agent,request_id)
);
CREATE TABLE IF NOT EXISTS audit (
    id INTEGER PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), project TEXT NOT NULL,
    agent TEXT NOT NULL, request_id TEXT NOT NULL, ts REAL NOT NULL, phase TEXT NOT NULL,
    tool TEXT NOT NULL, resource_id TEXT NOT NULL, category TEXT NOT NULL, records INTEGER NOT NULL,
    decision TEXT NOT NULL, reason TEXT NOT NULL, score REAL, threshold REAL, model_version TEXT,
    policy_version TEXT NOT NULL, execution TEXT NOT NULL, reviewer TEXT REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS audit_history ON audit(agent,phase,ts);
CREATE INDEX IF NOT EXISTS audit_project ON audit(project,id);
CREATE TABLE IF NOT EXISTS effects (
    id INTEGER PRIMARY KEY, user_id TEXT REFERENCES users(id), agent TEXT, request_id TEXT,
    tool TEXT NOT NULL, resource_id TEXT REFERENCES resources(id), ts REAL NOT NULL, content TEXT NOT NULL,
    UNIQUE(user_id,agent,request_id)
);
CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), agent TEXT NOT NULL, project TEXT NOT NULL,
    request_id TEXT NOT NULL, action TEXT NOT NULL, fingerprint TEXT NOT NULL, expires REAL NOT NULL,
    status TEXT NOT NULL, reviewer TEXT REFERENCES users(id), reason TEXT,
    UNIQUE(user_id,agent,request_id)
);
"""


def connect(path):
    db = sqlite3.connect(path, timeout=10, isolation_level=None, check_same_thread=False)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    return db


@contextmanager
def transaction(db):
    db.execute("BEGIN IMMEDIATE")
    try:
        yield
        db.commit()
    except BaseException:
        db.rollback()
        raise


def seed(db):
    db.executescript(SCHEMA)
    with transaction(db):
        if db.execute("SELECT 1 FROM users LIMIT 1").fetchone():
            return
        for username, role, agent in (
            ("research", "RESEARCH", "atlas"),
            ("guest", "GUEST", "nova"),
            ("reviewer", "REVIEWER", ""),
        ):
            db.execute(
                "INSERT INTO users(id,username,password_hash,role,agent,project) VALUES(?,?,?,?,?,?)",
                ("u-" + username, username, PH.hash("DemoPermit!26"), role, agent, "alpha"),
            )
        resources = [
            (
                "public-01",
                "Open Research Handbook",
                "PUBLIC",
                "public",
                "Fictional research handbook.",
            ),
            (
                "restricted-01",
                "Personnel Register",
                "RESTRICTED",
                "alpha",
                "Fictional restricted record.",
            ),
            ("other-01", "Orion Mission", "INTERNAL", "orion", "Fictional Orion mission notes."),
        ]
        for index in range(1, 13):
            resources.append(
                (
                    f"project-{index:02d}",
                    f"Atlas Research Brief {index:02d}",
                    "INTERNAL",
                    "alpha",
                    f"Fictional Atlas entry {index:02d}. Prepare the internal field report.",
                )
            )
        db.executemany("INSERT INTO resources VALUES(?,?,?,?,?)", resources)
        topics = (
            "Objective",
            "Scope",
            "Schedule",
            "Inventory",
            "Staffing",
            "Materials",
            "Milestones",
            "Dependencies",
            "Review",
            "Closeout",
        )
        db.executemany(
            "INSERT INTO resource_entries VALUES(?,?,?)",
            [
                (resource[0], index, f"{topic} — {resource[4]}")
                for resource in resources
                for index, topic in enumerate(topics, 1)
            ],
        )
        db.executemany(
            "INSERT INTO acl VALUES(?,?,?)",
            [
                ("atlas", resource[0], tool)
                for resource in resources
                if resource[3] == "alpha" and resource[2] == "INTERNAL"
                for tool in ("read_document", "create_draft", "export_summary")
            ],
        )


def initialize(path):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    db = connect(path)
    try:
        seed(db)
        with transaction(db):
            db.execute("""INSERT OR IGNORE INTO agent_registry
                SELECT id,id,username,CASE WHEN active=1 THEN 'ACTIVE' ELSE 'SUSPENDED' END,0
                FROM users WHERE agent!=''""")
    finally:
        db.close()
