"""Native tool calls over a fixed loopback connection. No model downloads or cloud fallback."""

import json
import os
import time

import httpx

BASE = "http://127.0.0.1:11434"
DEFAULT_MODEL = "functiongemma:270m"


class InferenceFailure(Exception):
    pass


def model_name():
    return os.getenv("OLLAMA_MODEL", DEFAULT_MODEL)


def configured_models():
    extra = os.getenv("AGENTPERMIT_LOCAL_MODELS", "").split(",")
    return list(dict.fromkeys([model_name(), *(name.strip() for name in extra if name.strip())]))


def local_status(transport=None, *, selected=None):
    name = selected or model_name()
    status = dict(
        provider="Ollama",
        model=name,
        state="NOT CONNECTED",
        version=None,
        digest=None,
        detail="Ollama is unavailable on loopback.",
    )
    if "cloud" in name.lower():
        return {**status, "detail": "A local tool-calling model is required."}
    try:
        with httpx.Client(base_url=BASE, timeout=2, trust_env=False, transport=transport) as client:
            status["version"] = client.get("/api/version").raise_for_status().json()["version"]
            models = client.get("/api/tags").raise_for_status().json()["models"]
            tag = next((m for m in models if m["name"] in {name, name + ":latest"}), None)
            if not tag:
                return {**status, "detail": "Service connected. Selected weights are absent."}
            info = client.post("/api/show", json={"model": name}).raise_for_status().json()
            if (
                "tools" not in info.get("capabilities", [])
                or info.get("remote_model")
                or info.get("remote_host")
            ):
                return {**status, "detail": "Selected model must support local tool calls."}
            return {**status, "state": "LIVE", "digest": tag["digest"], "detail": "Local model ready."}
    except (httpx.HTTPError, ValueError, TypeError, KeyError):
        return status


def stream_events(response, start):
    pending = b""
    size = 0
    for chunk in response.iter_bytes():
        size += len(chunk)
        if size > 65536 or time.monotonic() - start > 65:
            raise InferenceFailure("Inference exceeded its response budget.")
        *frames, pending = (pending + chunk).split(b"\n")
        for frame in frames:
            if frame.strip():
                yield json.loads(frame)
    if pending.strip():
        yield json.loads(pending)


def next_message(name, messages, tools, *, transport=None):
    payload = {
        "model": name,
        "messages": messages,
        "tools": tools,
        "stream": True,
        "keep_alive": "1m",
        "options": {
            "temperature": 0,
            "seed": 42,
            "num_predict": 120,
            "num_ctx": 1536,
            "num_gpu": 0,
            "num_thread": 2,
        },
    }
    start = time.monotonic()
    try:
        with httpx.Client(
            trust_env=False, timeout=httpx.Timeout(60, connect=3), transport=transport
        ) as client:
            with client.stream("POST", BASE + "/api/chat", json=payload) as response:
                response.raise_for_status()
                content = []
                for event in stream_events(response, start):
                    if (
                        event.get("error")
                        or type(event.get("done")) is not bool
                        or event.get("model") not in {name, name + ":latest"}
                    ):
                        raise InferenceFailure("Invalid or mismatched provider event.")
                    msg = event["message"]
                    if msg.get("role") != "assistant" or not isinstance(msg.get("content", ""), str):
                        raise InferenceFailure("Invalid provider message.")
                    content.append(msg.get("content", ""))
                    # Ollama emits a parsed tool event after the complete arguments arrive.
                    # Close the stream at that decision point. The gateway receipt drives the next turn.
                    if msg.get("tool_calls") or event["done"]:
                        reply = {"role": "assistant", "content": "".join(content)}
                        if "tool_calls" in msg:
                            reply["tool_calls"] = msg["tool_calls"]
                        return reply
                raise InferenceFailure("Inference ended before a tool event or final message.")
    except httpx.TimeoutException as error:
        raise InferenceFailure("Local inference timed out.") from error
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError) as error:
        raise InferenceFailure("Local inference failed or returned unreadable data.") from error
