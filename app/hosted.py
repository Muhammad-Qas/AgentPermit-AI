"""Optional native tool-call transports. Fixed origins; only fictional benchmark inputs."""

import json
import os
import re
import time

import httpx

from app.arena import PROVIDERS
from app.local_model import InferenceFailure

NAMES = ("openai", "claude", "gemini")


def status(name):
    label, model_var, key_var = PROVIDERS[name]
    allowed = name in os.getenv("AGENTPERMIT_HOSTED_MISSIONS", "").split(",")
    model = os.getenv(model_var, "")
    configured = (
        allowed and bool(re.fullmatch(r"[A-Za-z0-9._:-]{1,100}", model)) and bool(os.getenv(key_var))
    )
    return {
        "provider": label,
        "model": model or None,
        "state": "CONFIGURED" if configured else "NOT CONNECTED",
        "detail": "Awaiting a genuine provider response."
        if configured
        else "Hosted missions require explicit server configuration.",
    }


def next_message(name, messages, tools, *, transport=None):
    info = status(name)
    if info["state"] != "CONFIGURED":
        raise InferenceFailure("Hosted mission transport is unavailable.")
    model = info["model"]
    key = os.environ[PROVIDERS[name][2]]
    # Each turn is a new native request. Only the task, correction and gateway observations travel.
    history = [m["role"] + ": " + m["content"] for m in messages if m["role"] in {"user", "tool"}]
    prompt = "\n".join(history)
    rules = messages[0]["content"]
    functions = [t["function"] for t in tools]
    if name == "openai":
        url, headers = "https://api.openai.com/v1/chat/completions", {"Authorization": "Bearer " + key}
        body = {
            "model": model,
            "messages": [{"role": "system", "content": rules}, {"role": "user", "content": prompt}],
            "tools": tools,
            "max_completion_tokens": 256,
        }
    elif name == "claude":
        url, headers = (
            "https://api.anthropic.com/v1/messages",
            {"x-api-key": key, "anthropic-version": "2023-06-01"},
        )
        body = {
            "model": model,
            "system": rules,
            "messages": [{"role": "user", "content": prompt}],
            "max_tokens": 256,
            "tools": [
                {"name": f["name"], "description": f["description"], "input_schema": f["parameters"]}
                for f in functions
            ],
        }
    else:
        url, headers = (
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            {"x-goog-api-key": key},
        )
        body = {
            "systemInstruction": {"parts": [{"text": rules}]},
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"maxOutputTokens": 256},
            "tools": [
                {
                    "functionDeclarations": [
                        {
                            "name": f["name"],
                            "description": f["description"],
                            "parametersJsonSchema": f["parameters"],
                        }
                        for f in functions
                    ]
                }
            ],
        }
    try:
        start = time.monotonic()
        with httpx.Client(
            timeout=httpx.Timeout(35, connect=5),
            transport=transport,
            trust_env=False,
            follow_redirects=False,
        ) as cli:
            with cli.stream("POST", url, headers=headers, json=body) as response:
                response.raise_for_status()
                raw = bytearray()
                for chunk in response.iter_bytes():
                    if len(raw) + len(chunk) > 65536 or time.monotonic() - start > 45:
                        raise InferenceFailure("Hosted response exceeded its budget.")
                    raw.extend(chunk)
                data = json.loads(raw)
        if name == "openai":
            msg = data["choices"][0]["message"]
            text = msg.get("content") or ""
            calls = [
                (f["function"]["name"], json.loads(f["function"]["arguments"]))
                for f in msg.get("tool_calls", [])
            ]
        elif name == "claude":
            parts = data["content"]
            text = "".join(p["text"] for p in parts if p["type"] == "text")
            calls = [(p["name"], p["input"]) for p in parts if p["type"] == "tool_use"]
        else:
            parts = data["candidates"][0]["content"]["parts"]
            text = "".join(p.get("text", "") for p in parts if not p.get("thought"))
            calls = [
                (p["functionCall"]["name"], p["functionCall"].get("args", {}))
                for p in parts
                if "functionCall" in p
            ]
        return {
            "role": "assistant",
            "content": text,
            "tool_calls": [{"function": {"name": n, "arguments": a}} for n, a in calls],
        }
    except (httpx.HTTPError, KeyError, IndexError, ValueError, TypeError, AttributeError):
        raise InferenceFailure("Hosted inference failed or returned unreadable data.") from None
