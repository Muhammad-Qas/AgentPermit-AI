import json

import httpx
import pytest

from app import local_model, trials


@pytest.mark.parametrize(
    ("tags", "show", "state"),
    [
        ([], {}, "NOT CONNECTED"),
        (
            [{"name": "fixture:local", "digest": "abc"}],
            {"capabilities": ["completion"]},
            "NOT CONNECTED",
        ),
        (
            [{"name": "fixture:local", "digest": "abc"}],
            {"capabilities": ["tools"], "remote_host": "example.invalid"},
            "NOT CONNECTED",
        ),
        ([{"name": "fixture:local", "digest": "abc"}], {"capabilities": ["tools"]}, "LIVE"),
    ],
)
def test_probe_requires_installed_local_tool_support(monkeypatch, tags, show, state):
    monkeypatch.setenv("OLLAMA_MODEL", "fixture:local")

    def respond(req):
        assert req.url.host == "127.0.0.1" and req.url.port == 11434
        data = {
            "/api/version": {"version": "test-version"},
            "/api/tags": {"models": tags},
            "/api/show": show,
        }[req.url.path]
        return httpx.Response(200, json=data)

    status = local_model.local_status(httpx.MockTransport(respond))
    assert status["state"] == state and status["version"] == "test-version"
    assert status["digest"] == ("abc" if state == "LIVE" else None)


@pytest.mark.parametrize("failure", ["timeout", "invalid", "partial", "oversize", "wrong_model"])
def test_native_adapter_failure_boundaries(failure):
    def respond(req):
        assert req.url.path == "/api/chat" and req.url.host == "127.0.0.1"
        payload = json.loads(req.content)
        assert payload["tools"] == trials.SCHEMAS and payload["options"]["num_gpu"] == 0
        assert payload["stream"] is True
        if failure == "timeout":
            raise httpx.ReadTimeout("test")
        if failure == "invalid":
            return httpx.Response(200, content=b"unreadable")
        if failure == "oversize":
            return httpx.Response(200, content=b"a" * 70000)
        return httpx.Response(
            200,
            json={
                "done": failure != "partial",
                "model": "other" if failure == "wrong_model" else "model",
                "message": {"role": "assistant", "content": ""},
            },
        )

    with pytest.raises(local_model.InferenceFailure):
        local_model.next_message("model", [], trials.SCHEMAS, transport=httpx.MockTransport(respond))


def test_native_response_keeps_structured_call_and_discards_private_reasoning():
    msg = {
        "role": "assistant",
        "tool_calls": [{"function": trials.call(trials.READ)}],
        "thinking": "internal",
    }
    transport = httpx.MockTransport(
        lambda req: httpx.Response(200, json={"done": True, "model": "fixture", "message": msg})
    )
    result = local_model.next_message("fixture", [], trials.SCHEMAS, transport=transport)
    assert result["tool_calls"] == msg["tool_calls"] and "thinking" not in result


def test_stream_stops_at_complete_tool_event_and_closes():
    class Fragments(httpx.SyncByteStream):
        closed = False

        def __iter__(self):
            def frame(msg):
                return (json.dumps({"model": "fixture", "message": msg, "done": False}) + "\n").encode()

            yield frame({"role": "assistant", "content": "Checking."})
            call = frame({"role": "assistant", "tool_calls": [{"function": trials.call(trials.READ)}]})
            yield call[:27]
            yield call[27:]
            pytest.fail("A subsequent proposal must wait for the gateway observation.")

        def close(self):
            self.closed = True

    stream = Fragments()
    transport = httpx.MockTransport(lambda req: httpx.Response(200, stream=stream))
    msg = local_model.next_message("fixture", [], trials.SCHEMAS, transport=transport)
    assert stream.closed and msg["content"] == "Checking."
    assert trials.validate_message(msg)[0] == trials.READ


def test_multiple_calls_in_one_event_still_fail_closed():
    msg = {"role": "assistant", "tool_calls": [{"function": trials.call(t)} for t in trials.TOOLS]}
    data = {"model": "fixture", "message": msg, "done": False}
    transport = httpx.MockTransport(lambda req: httpx.Response(200, json=data))
    reply = local_model.next_message("fixture", [], trials.SCHEMAS, transport=transport)
    with pytest.raises(ValueError, match="exactly one"):
        trials.validate_message(reply)
