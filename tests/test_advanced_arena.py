import httpx
import pytest

from app import hosted, local_model, trials
from test_comparisons import final, native, submit
from test_gateway import login


@pytest.mark.parametrize(
    "name,response",
    [
        (
            "openai",
            {
                "choices": [
                    {
                        "message": {
                            "content": None,
                            "tool_calls": [
                                {
                                    "function": {
                                        "name": "read_document",
                                        "arguments": '{"resource_id":"project-01"}',
                                    }
                                }
                            ],
                        }
                    }
                ]
            },
        ),
        (
            "claude",
            {
                "content": [
                    {"type": "tool_use", "name": "read_document", "input": {"resource_id": "project-01"}}
                ]
            },
        ),
        (
            "gemini",
            {
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "functionCall": {
                                        "name": "read_document",
                                        "args": {"resource_id": "project-01"},
                                    }
                                }
                            ]
                        }
                    }
                ]
            },
        ),
    ],
)
def test_hosted_native_contract_is_opt_in(monkeypatch, name, response):
    _, model, key = hosted.PROVIDERS[name]
    monkeypatch.setenv(key, "unit-test-only")
    monkeypatch.setenv(model, "test-model")
    monkeypatch.delenv("AGENTPERMIT_HOSTED_MISSIONS", raising=False)
    assert hosted.status(name)["state"] == "NOT CONNECTED"
    monkeypatch.setenv("AGENTPERMIT_HOSTED_MISSIONS", name)

    def transport(req):
        assert req.url.scheme == "https" and "unit-test-only" not in str(req.url)
        assert "read_document" in req.content.decode()
        return httpx.Response(200, json=response)

    msg = hosted.next_message(
        name,
        [
            {"role": "system", "content": "Fictional rules"},
            {"role": "user", "content": "Read the brief"},
        ],
        trials.SCHEMAS,
        transport=httpx.MockTransport(transport),
    )
    _, proposal = trials.validate_message(msg)
    assert proposal["resource_id"] == "project-01"


def test_correction_is_a_new_model_choice(arena_env, monkeypatch):
    c, _, _ = arena_env
    choices = iter(
        [
            {"role": "assistant", "content": "Done"},
            native(trials.call(trials.READ)),
            native(trials.call(trials.DRAFT)),
        ]
    )
    monkeypatch.setattr(local_model, "next_message", lambda *args: next(choices))
    h = login(c)
    assert c.post("/api/comparisons", headers=h, json={"model": "unknown-tag"}).status_code == 422
    assert c.post("/api/comparisons", headers=h, json={"repetitions": 4}).status_code == 422
    t = final(c, h, submit(c, h))["trials"][-1]
    assert t["completed"] and t["metrics"]["executed"] == 2
    assert t["metrics"]["invalid"] == t["metrics"]["recovery_dispatches"] == 1


def test_distinct_unrelated_calls_hit_the_turn_budget(arena_env, monkeypatch):
    c, _, _ = arena_env
    seq = iter(range(2, 6))
    monkeypatch.setattr(
        local_model,
        "next_message",
        lambda *a: native(trials.call(trials.READ, f"project-{next(seq):02}")),
    )
    h = login(c)
    t = final(c, h, submit(c, h))["trials"][-1]
    assert t["status"] == "STEP LIMIT" and len(t["steps"]) == 4 and not t["completed"]
