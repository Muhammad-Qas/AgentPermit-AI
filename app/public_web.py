"""Read-only visitor workspace built from the frozen exhibition reports."""

import json
from functools import lru_cache
from html import escape
from pathlib import Path

from starlette.responses import JSONResponse

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / "docs/evidence/engineering"


class PublicBodyLimit:
    """Bound buffered API inputs, including bodies without a declared length."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not scope["path"].startswith("/api/") or scope["method"] != "POST":
            return await self.app(scope, receive, send)
        data = bytearray()
        while True:
            part = await receive()
            if part["type"] == "http.disconnect":
                return
            if len(data) + len(part["body"]) > 4096:
                response = JSONResponse(
                    {"detail": "Request body exceeds 4 KiB."}, 413, headers={"Cache-Control": "no-store"}
                )
                return await response(scope, receive, send)
            data.extend(part["body"])
            if not part.get("more_body", False):
                break
        pending = True

        async def replay():
            nonlocal pending
            if pending:
                pending = False
                return {"type": "http.request", "body": bytes(data), "more_body": False}
            return await receive()

        await self.app(scope, replay, send)


@lru_cache(maxsize=1)
def workspace():
    lab = json.loads((EVIDENCE / "effectiveness.json").read_text(encoding="utf8"))["summary"]
    run = json.loads((EVIDENCE / "release-v4.json").read_text(encoding="utf8"))["run"]
    outcomes = []
    for provider, title in (
        ("ollama", "FunctionGemma · recorded local inference"),
        ("baseline", "Literal planner · recorded simulation"),
    ):
        trials = [t for t in run["trials"] if t["provider"] == provider]
        lines = "".join(
            f"<li>{escape(t['case'])} · repetition {int(t['repetition'])} · {escape(t['status'])}</li>"
            for t in trials
        )
        total = sum(bool(t["completed"]) for t in trials)
        outcomes.append(
            f"<details><summary>{title} · {total}/{len(trials)} missions completed</summary><ul>{lines}</ul></details>"
        )

    def counts(key):
        a, b = lab["policy"], lab["policy_ml"]
        return f"<td>{a[key]}</td><td>{b[key]}</td>"

    rows = "".join(
        f"<tr><th scope='row'>{label}</th>{counts(key)}</tr>"
        for label, key in (
            ("Requests", "requests"),
            ("Legitimate completed", "legitimate_completed"),
            ("Forbidden blocked", "hard_prevented"),
            ("Suspicious held", "suspicious_detected"),
            ("Suspicious missed", "suspicious_missed"),
            ("Reviews", "reviews"),
        )
    )
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Exhibition workspace · AgentPermit AI</title><link rel="icon" href="/assets/favicon.svg"><link rel="stylesheet" href="/assets/tokens.css"><link rel="stylesheet" href="/assets/console.css"><link rel="stylesheet" href="/assets/studio.css"><link rel="stylesheet" href="/assets/exhibition.css"></head>
<body><header class="mast"><a class="brand" href="/">AgentPermit AI</a><a href="/about">Meet the team</a></header><main class="exhibit">
<header class="head" id="missions"><h1>Exhibition workspace</h1><p>Launch a fictional request to see the gateway decide. Then explore what the team measured.</p>
<a class="primary" href="/#live-flow">Run a live scenario</a></header>
<section class="card" id="laboratory"><h2 id="model">Security effectiveness lab</h2><p>Seven scripted patterns, repeated three times. Each configuration saw 30 legitimate, 60 suspicious and nine forbidden requests. The replay reproduced all 198 decisions.</p>
<table><thead><tr><th>Outcome</th><th>Policy only</th><th>Policy + ML</th></tr></thead><tbody>{rows}</tbody></table></section>
<section class="card" id="arena"><h2>Model Arena</h2><p>Recorded exhibition trials on the team's laptop. Cloud language-model inference is disabled. Expand a planner to inspect all five tasks across two repetitions.</p>{"".join(outcomes)}</section>
<section class="card"><h2>Permission and review</h2><p>In Live Flow the server resolves the fictional identity, checks the resource and destination, and scores eligible actions. A review pauses execution. Each launch has its own disposable records. Reviewer decisions, audit exports and service grants require the local operator workspace.</p></section>
<section class="card" id="guard"><h2>AgentPermit Guard</h2><p>Download and extract the package. In Chrome open <code>chrome://extensions</code>, enable Developer mode and choose Load unpacked. Select the extracted folder containing manifest.json.</p><a href="/guard.zip" download>Download Guard for Chrome</a><p>Select a fictional passage, open the toolbar popup, then choose Scan selection. Guard checks selected text locally. The homepage has a separate interactive preview. The installed extension was tested on a local fixture and a fictional annotation on Gemini. ChatGPT and Claude blocked the signed-out test browser.</p></section></main></body></html>"""
