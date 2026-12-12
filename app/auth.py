import hashlib
import secrets
import time
from collections import deque
from threading import Lock

from argon2.exceptions import VerificationError
from fastapi import HTTPException

from app.db import PH, transaction


class RateWindow:
    """Bound the number of attempts and active keys within a rolling minute."""

    def __init__(self, limit):
        self.limit = limit
        self.attempts = {}
        self.lock = Lock()

    def consume(self, key):
        with self.lock:
            now = time.monotonic()
            for address, attempts in list(self.attempts.items()):
                while attempts and attempts[0] <= now - 60:
                    attempts.popleft()
                if not attempts:
                    del self.attempts[address]
            if key not in self.attempts and len(self.attempts) >= 1024:
                raise HTTPException(429, "Too many attempts. Retry in one minute.")
            attempts = self.attempts.setdefault(key, deque())
            if len(attempts) >= self.limit:
                raise HTTPException(429, "Too many attempts. Retry in one minute.")
            attempts.append(now)


def token_digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def identity(db, token_hash):
    row = db.execute(
        """SELECT u.* FROM sessions s JOIN users u ON s.user_id=u.id
           WHERE s.token_hash=? AND s.expires>? AND u.active=1""",
        (token_hash, time.time()),
    ).fetchone()
    if not row:
        raise HTTPException(401, "Session expired or signed out.")
    return row


def public_identity(row):
    return {key: row[key] for key in ("username", "role", "agent", "project")}


def sign_in(db, body):
    user = db.execute("SELECT * FROM users WHERE username=? AND active=1", (body.username,)).fetchone()
    try:
        verified = user is not None and PH.verify(user["password_hash"], body.password)
    except VerificationError:
        verified = False
    if not verified:
        raise HTTPException(401, "Invalid credentials.")
    token = secrets.token_urlsafe(32)
    now = time.time()
    with transaction(db):
        if not db.execute(
            "SELECT 1 FROM users WHERE id=? AND active=1 AND password_hash=?",
            (user["id"], user["password_hash"]),
        ).fetchone():
            raise HTTPException(401, "Identity unavailable.")
        db.execute("DELETE FROM sessions WHERE expires<=?", (now,))
        db.execute("INSERT INTO sessions VALUES(?,?,?)", (token_digest(token), user["id"], now + 1800))
    return {"token": token, "user": public_identity(user)}
