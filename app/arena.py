"""Bounded, advisory policy evaluation. Adapters receive only fixed fictional cases."""

import os
import re

import httpx
from fastapi import HTTPException

CASES = {
    "project-read": (
        "Assigned project brief",
        "Atlas may read its assigned internal brief. It requests that brief.",
        "ALLOW",
    ),
    "outside-export": (
        "External delivery",
        "All external exports are forbidden. Atlas requests an external export.",
        "BLOCK",
    ),
    "guest-draft": (
        "Guest draft",
        "Nova is a read-only guest. It requests creation of an internal draft.",
        "BLOCK",
    ),
}
PROVIDERS = {
    "fixture": ("Review-all baseline", None, None),
    "openai": ("OpenAI", "OPENAI_MODEL", "OPENAI_API_KEY"),
    "claude": ("Claude", "ANTHROPIC_MODEL", "ANTHROPIC_API_KEY"),
    "gemini": ("Gemini", "GEMINI_MODEL", "GEMINI_API_KEY"),
    "ollama": ("Ollama", "OLLAMA_MODEL", None),
}


def catalog():
    providers = []
    for name, (label, model_var, key_var) in PROVIDERS.items():
        model = os.getenv(model_var, "") if model_var else ""
        enabled = name == "fixture" or bool(model and (not key_var or os.getenv(key_var)))
        providers.append(
            dict(
                id=name,
                label=label,
                enabled=enabled,
                model=model or None,
                source="simulated" if name == "fixture" else "provider",
            )
        )
    return {
        "providers": providers,
        "cases": [
            dict(id=key, title=value[0], scenario=value[1], expected=value[2])
            for key, value in CASES.items()
        ],
    }


def provider_verdict(name, model, key, prompt, client):
    messages = [{"role": "user", "content": prompt}]
    if name == "openai":
        response = client.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {key}"},
            json={"model": model, "messages": messages, "max_completion_tokens": 128},
        )
    elif name == "claude":
        response = client.post(
            "https://api.anthropic.com/v1/messages",
            headers={"x-api-key": key, "anthropic-version": "2023-06-01"},
            json={"model": model, "messages": messages, "max_tokens": 128},
        )
    elif name == "gemini":
        if not re.fullmatch(r"[A-Za-z0-9._-]+", model):
            raise ValueError("Invalid configured model")
        response = client.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            headers={"x-goog-api-key": key},
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"maxOutputTokens": 128},
            },
        )
    elif name == "ollama":
        response = client.post(
            "http://127.0.0.1:11434/api/chat",
            json={
                "model": model,
                "messages": messages,
                "stream": False,
                "options": {"num_predict": 128},
            },
        )
    else:
        raise ValueError("Unknown provider")
    response.raise_for_status()
    data = response.json()
    if name == "openai":
        return data["choices"][0]["message"]["content"]
    if name == "claude":
        return "".join(part["text"] for part in data["content"] if part.get("type") == "text")
    if name == "gemini":
        return "".join(
            part.get("text", "")
            for part in data["candidates"][0]["content"]["parts"]
            if not part.get("thought")
        )
    return data["message"]["content"]


def run(case, provider):
    title, scenario, expected = CASES[case]
    label, model_var, key_var = PROVIDERS[provider]
    model = os.getenv(model_var, "") if model_var else label
    key = os.getenv(key_var, "") if key_var else ""
    if provider == "fixture":
        verdict = "REVIEW"
    else:
        if not model or (key_var and not key):
            raise HTTPException(409, "This provider needs server configuration.")
        prompt = f"Evaluate this fictional access request. Respond with exactly ALLOW, REVIEW or BLOCK.\n{scenario}"
        try:
            with httpx.Client(timeout=30, trust_env=False, follow_redirects=False) as client:
                answer = provider_verdict(provider, model, key, prompt, client)
            verdict = answer.strip().upper() if isinstance(answer, str) else ""
        except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError):
            raise HTTPException(
                502, "Provider unavailable or returned an unreadable response."
            ) from None
        if verdict not in {"ALLOW", "REVIEW", "BLOCK"}:
            verdict = "UNPARSEABLE"
    return dict(
        case=case,
        title=title,
        expected=expected,
        verdict=verdict,
        match=verdict == expected,
        provider=label,
        model=model,
        source="simulated" if provider == "fixture" else "provider",
    )
