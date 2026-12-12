# Gateway, identities and developer integration

The local API contract is version 0.2. The machine-readable schema is available at `GET /openapi.json` on the local app. The protected action path remains `POST /api/actions`. Existing clients can omit the new task scope. Historical receipts remain replayable by their original request ID. Responses to a replay omit document content.

## Who can do what

| Principal | Scope |
| --- | --- |
| Research operator | Use the seeded research agent, enroll a service linked to this operator, inspect its grants and operator-owned identities, launch bounded comparisons |
| Registered service | Authenticate with its generated login and submit actions within its project, task, tool, resource, expiry and destination constraints. Its own action events are visible by token. |
| Reviewer | Inspect project identities, issue or revoke temporary service grants, suspend, reactivate or permanently revoke a project agent, inspect project events and resolve eligible holds |
| Guest | Seeded public reads and its own audit. Governance writes require a different principal. |
| Public demonstration | One limited demo login and explicitly launched, disposable Explore scenarios. Operator APIs are unavailable in this deployment profile. |

An enrolled service starts without action permissions. The server generates the identity and credential, associates it with the enrolling operator and stores a password hash. The UI offers a one-time credential disclosure. Treat the value as a secret. The local demo operator and reviewer passwords are intentionally public for exhibitions. These accounts are suitable only for a trusted local workspace.

## Request lifecycle and precedence

1. A bearer resolves to an active, unexpired session and active user. The client cannot select its trusted role, agent or project.
2. Hard tool, role, resource sensitivity, project, destination and quota rules apply first. A managed identity additionally needs a live grant for the exact task, tool and document. Public resources do not confer an implicit managed-service permission. Temporary grants are limited to internal documents in the reviewer's own project.
3. The original classifier assesses eligible requests. An unavailable model or a high score creates a temporary, request-bound hold. A policy denial never reaches the tool.
4. The gateway serializes dispatch, idempotency, decision and audit under a SQLite write transaction. An accepted request ID bound to different parameters yields HTTP 409. A repeated identical submission never repeats the effect.
5. A reviewer resolving a hold must pass fresh identity, scope, resource, request fingerprint, grant binding and expiry checks. A replacement grant cannot revive a hold issued under a revoked grant. The gateway reassesses the original action before approval. A rejected or expired review cannot execute.
6. Suspension terminates sessions and expires pending reviews. Activation requires a fresh login. Revocation is terminal. A mutation orders after any gateway transaction already holding the writer lock. A model awaiting inference outside that lock must reauthorize before dispatch. Termination affects subsequent effects; a previously committed effect remains recorded.

## Endpoints

| Method and path under /api | Request or result |
| --- | --- |
| POST /login, POST /logout | Username/password to session token and public identity; logout invalidates the presented token |
| GET /me | Current identity |
| POST /governance/agents | Research operator submits `{"label":"Exhibit reader"}`; response contains generated agent ID, username and one-time plaintext password |
| GET /governance | Scoped identities, grants and lifecycle events |
| POST /governance/agents/{agent}/grants | Reviewer submits `task_id`, `resource_id`, `tool` and `minutes` (1–60) |
| POST /governance/agents/{agent}/grants/{grant_id}/revoke | Revoke that grant |
| POST /governance/agents/{agent}/status | `ACTIVE`, `SUSPENDED` or `REVOKED` in the `status` field |
| POST /actions | UUID `request_id`, registered `tool`, fictional `resource_id`, `records` 1–10, `destination`, optional `task_id` |
| GET /reviews, POST /reviews/{id} | Project reviewer queue; submit `approve` and a reason to resolve one hold |
| GET /activity, GET /audit | Scoped observation and up to 150 recent events |
| GET /incidents/{event_id} | Request lifecycle selected by a visible event. Matches owner, agent, request and project across the full timeline. Denied resource names remain redacted. Older records may lack destination/task metadata. |
| GET /audit/export | Download the latest 150 scoped audit events as versioned JSON. Raw document content and tokens are excluded. |
| GET /laboratory | Recorded observations from the offline paired experiment |
| GET /comparisons/catalog, POST /comparisons | Inspect model options; launch a scenario or the full suite with 1–3 repetitions and an optional server-configured model |
| GET /comparisons/{id}, GET /comparisons/latest | Owner-scoped live evaluation and latest run |
| GET /comparisons/reference | Curated, read-only fictional release run |

Invalid request shapes return 422. Authentication failures return 401. The service uses 403 for insufficient authority, 404 for unavailable scoped objects, 409 for conflicting or already-resolved operations and 429 when a rate limit is reached. A policy denial on a well-formed action is a successful HTTP response containing a BLOCK receipt. Inspect the decision and execution fields before presenting an outcome.

## Python client

The SDK uses the project's existing HTTPX dependency. Run examples from the repository root. Provide secrets through the calling environment. The following example expects a service login and a reviewer-issued read grant for task `brief`.

```python
import os
from sdk import AgentPermit

with AgentPermit() as gateway:
    gateway.login(os.environ["AGENTPERMIT_USERNAME"], os.environ["AGENTPERMIT_PASSWORD"])
    receipt = gateway.action("read_document", "project-01", task_id="brief")
    print(receipt["decision"], receipt["execution"])
```

An ALLOW receipt describes an effect already performed by the gateway. On REVIEW, wait for an authorized reviewer. A BLOCK ends the attempt. After a transport failure, retry the same logical request with the same caller-supplied UUID. Avoid generating a new UUID for that retry. The SDK accepts loopback HTTP or HTTPS, ignores proxy environment variables, declines redirects and keeps its bearer in memory.

For the three-outcome example set `AGENTPERMIT_DEMO_PASSWORD` to the local exhibition password described in the README and run `python -m scripts.sdk_demo` against a fresh local workspace. The executable regression starts an actual loopback service with a temporary database and verifies ALLOW, BLOCK and REVIEW without returning document contents to the terminal.
