# Architecture

AgentPermit AI runs as one loopback FastAPI process with a same-origin, strict TypeScript frontend. The browser supplies a proposed operation. The gateway alone reads privileged resource content or writes a draft/export effect. SQLite provides the transaction boundary for the local demonstration.

```mermaid
flowchart TD
    U[Operator or bounded mission] --> A[Authenticate scoped bearer session]
    A --> I[Check idempotency key and request fingerprint]
    I --> P[Evaluate role, scope, ACL, destination and quota]
    P -->|Denied| B[Block and redact target]
    P -->|Eligible| M[Build prior-event features and score]
    M -->|Below threshold| D[Dispatch registered SQLite tool]
    M -->|High score or unavailable| Q[Persist pending review]
    H[Independent project reviewer] --> Q
    Q -->|Approval| V[Recheck identity, expiry, scope, policy and model]
    V -->|Eligible| D
    D --> L[Commit effect, receipt and audit]
    B --> L
    Q -->|Hold or reject| L
```

## Request lifetime

1. `POST /api/login` verifies Argon2id credentials and returns an opaque random session token. The server keeps its SHA-256 digest and expiry. Role, project and agent come from the database. The frontend holds the token in memory. Logout revokes it.
2. `POST /api/actions` accepts a UUID, tool name, fictional resource ID, bounded record count and internal/external destination. Extra fields fail validation. The gateway opens `BEGIN IMMEDIATE`, resolves the current session and checks the user/agent/request key. Identical retries return a metadata receipt. Conflicting reuse returns HTTP 409.
3. Public reads require an eligible role. Internal reads, drafts and internal exports require research scope, project match and an explicit per-tool ACL. Restricted and out-of-project records, unregistered tools and external destinations are denied. The quota is 30 original action attempts per agent in the preceding 60 seconds. Review-resolution events are excluded from history.
4. Nine features combine the current validated request with preceding activity over at most five minutes. A locally generated scikit-learn classifier supplies the score. Hard denials bypass inference. Invalid scores or unavailable artifacts hold an eligible action for review.
5. The dispatcher reads the requested number of seeded entries or persists their bounded content as a fictional draft/export. The mutation, receipt, review state and sanitized audit event share a transaction. Failure rolls everything back. Replays never return protected content.
6. Review is bound to an immutable canonical action, original principal, agent, project and five-minute expiry. The reviewer must have the project scope and a distinct identity. Approval rechecks current policy, identity and inference. A reviewer can resolve a high-score hold once. Reviewers receive only an execution summary. An approved read is audited and the original operator can issue a new request for delivery.
7. Operators see their scoped audit events. Reviewers see their project. The console polls the latest 150 events every four seconds while the stream is open. Request and resolution events retain timestamps, request IDs, reason codes, execution state and available model/policy evidence.

## Interfaces

| Endpoint | Contract |
| --- | --- |
| `GET /api/health` | Availability and local model readiness |
| `POST /api/login`, `POST /api/logout`, `GET /api/me` | Login, revoke and inspect a scoped session |
| `POST /api/actions` | Authenticated proposal to the trusted gateway |
| `GET /api/reviews`, `POST /api/reviews/{id}` | Project-scoped queue and one-time resolution |
| `GET /api/audit`, `GET /api/policies`, `GET /api/metrics` | Scoped events, policy matrix and measured training evidence |
| `GET /api/arena`, `POST /api/arena` | Configured evaluators and a bounded advisory case evaluation |

## Provider arena

Each run selects a case and an evaluator. Cases contain fixed fictional policy facts and an expected disposition. The adapter boundary accepts the case text and returns a verdict. Results identify the evaluator, model, source, expected verdict and match. Invalid provider text is recorded in the UI as unparseable. Provider errors surface explicitly. The UI holds comparisons for the current arena view. The default simulated evaluator returns REVIEW for every case.

Set the following environment variables on the server before starting it. Select the installed or account-enabled model identifier. Credentials stay outside the repository. The explicit **Evaluate case** action sends the displayed fictional case to the chosen provider. Remote providers can charge for calls. Outbound endpoints are fixed, arbitrary URLs and prompts are excluded, and each principal has six arena evaluations per rolling minute.

| Adapter | Model variable | Credential | Wire protocol |
| --- | --- | --- | --- |
| OpenAI | `OPENAI_MODEL` | `OPENAI_API_KEY` | [Chat Completions](https://developers.openai.com/api/reference/resources/chat) |
| Claude | `ANTHROPIC_MODEL` | `ANTHROPIC_API_KEY` | [Messages](https://platform.claude.com/docs/en/api/messages/create) |
| Gemini | `GEMINI_MODEL` | `GEMINI_API_KEY` | [Generate content](https://ai.google.dev/api/generate-content) |
| Ollama | `OLLAMA_MODEL` | Local service at `127.0.0.1:11434` | [Chat](https://docs.ollama.com/api/chat) |

Arena verdicts have no dispatch capability and never change gateway policy. Guard is a separate browser-local phrase checker. Its popup requests only temporary active-tab and scripting access. Nothing runs at navigation or installation. A scan examines the first 4,096 characters of ordinary selected text and returns indicator labels and the character count. Editable fields and selections crossing form controls are skipped.

## Trust assumptions

This release assumes one trusted OS user, one server process, locally trained artifacts and a loopback listener. Passwords are public demo credentials. The SQLite audit is writable by the OS owner. The local model digest checks integrity against maintainer-controlled metadata. The joblib loader requires trusted local training output. Real identities, external side effects, external audit retention and untrusted model uploads require separate designs. A held-out synthetic score measures classification within the generated scenarios.
