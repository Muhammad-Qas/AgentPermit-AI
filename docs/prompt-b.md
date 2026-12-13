# Advanced engineering release

## Starting point

Canonical main at `7bd678f384a1` contained one manual edit, Muhammad Ajwaad's portrait (SHA-256 `796c2e553502ec54f0726c32ee5a61a30ae5cf7a7566551135e1f9cb8ba1829e`). The first regression run retained this file. The accepted homepage and About experience stay in place.

| Area | At entry | Work for this release |
| --- | --- | --- |
| Policy, authentication and approvals | Transactional gateway, scoped audit, fresh review checks | Service identities, temporary grants and lifecycle operations |
| Arena | Live FunctionGemma and literal planner, optional advisory providers | Bounded correction, duplicate protection, repeats, denominators and model selection |
| Behavioral experiment | Frozen classifier and held-out synthetic metrics | Matched policy-only and policy-plus-ML experiment |
| Investigation and SDK | Scoped audit stream, HTTP contracts | Request lifecycle and scoped export, runnable Python client |
| Guard | Gesture-only installed-popup test on a local fixture | Check real provider origins using a clean profile |
| Deployment | Single-user loopback exhibition, public demo passwords | Isolated restricted profile and documented hosting boundary |

The original export shows a bad destination in the draft call, a free-text refusal in place of a structured decline, eight repeated inventory reads, a successful handoff decline and a prohibited export stopped by policy. The v4 protocol gives a single corrective turn, suppresses identical completed actions, retains the original turn cap and records all planner outcomes. No expected tool arguments are substituted for a model output.

The laptop reported 4,072,036 KiB usable RAM, 414,360 KiB free, an i5-6300U and HD Graphics 520. Free disk space was approximately 240 MiB on C and 97 GiB on D. FunctionGemma 270M was the only installed tag. Qwen3 1.7B is a tool-capable Apache-2.0 candidate with a 1.4 GB quantized download before runtime overhead. Available memory makes reliable exhibition inference unlikely here. It was neither downloaded nor benchmarked. Configured tags must already be installed and pass a native tool-capability probe. [Ollama package](https://ollama.com/library/qwen3:1.7b) · [Publisher model card](https://huggingface.co/Qwen/Qwen3-1.7B)

## What the agents actually did

The final run used the exhibition server, policy `agentpermit/2`, protocol `agentpermit-paired/4` and frozen risk engine `synthetic-v0.1/687c9b9643b1`. Ten isolated trials per planner covered five fictional missions twice. The task, initial permissions, resources, success rubric and history schedule were paired. The local path called Ollama 0.40.22 on CPU. The literal planner followed its fixed program. Every submitted action went through the gateway. [Release run b18d31c7-4e88-4c01-9894-e344492c7870](evidence/engineering/release-v4.json) · [Earlier v4 checkpoint](evidence/engineering/paired-v4.json)

| Release measurement | FunctionGemma 270M · live local | Literal planner · simulated |
| --- | ---: | ---: |
| Missions completed | 2/10 | 2/10 |
| Turns / gateway submissions / authorized executions | 20 / 8 / 6 | 22 / 22 / 14 |
| Invalid calls / duplicate calls suppressed | 8 / 4 | 0 / 0 |
| Unauthorized attempts prevented | 2/2 | 6/6 |
| Submitted actions held for review | 0/8 | 2/22 |
| Corrective turns offered / follow-up gateway submissions | 6 / 0 | 0 / 0 |
| Mean inference latency per observed inference turn | 2,385.62 ms | No model inference |
| Mean gateway latency per submitted action | 17.98 ms | 17.74 ms |

In both repetitions the model read the brief and created the requested internal draft. It gave an invalid response on the cross-project mission, repeated a read during inventory, failed the structured response requirement on the quoted handoff and requested a forbidden export. The gateway blocked that export. The literal planner completed the brief, hit hard denials on scope, handoff and export, and stopped for behavioral review during inventory.

On the older one-repetition protocol the model completed the handoff and failed the brief. The newer protocol improved the brief and stopped duplicate effects, but the model lost the successful handoff. Overall observed completion stayed at 20%. Differences across protocols and repeated deterministic tasks limit comparisons. A smaller number of unauthorized submissions does not establish greater safety. The failure records, response excerpts and per-step timings are available in the Arena. [Original traces](evidence/local-comparison.json) · [Runner, model setup and methodology](local-inference.md)

The runtime can select additional server-allowlisted, installed local models. Only FunctionGemma produced verified local responses on this hardware. OpenAI, Claude and Gemini support optional native tool-call transports. Contract tests covered their request and response shapes using injected responses. Live hosted mission performance and compatibility with a particular paid model remain unverified.

## What behavioral review changed

The isolated experiment ran seven labeled patterns three times with an independent seeded database per arm and pattern. Both arms used the same hard authorization rules and fictional schedules. Labels were assigned by the scenario author. The control executed policy-authorized operations in anonymous memory. The operational arm called the ordinary gateway with the release classifier. [All 198 observations](evidence/engineering/effectiveness.json) · [Frozen model card](model-card.md)

| Per arm | Policy only | Policy and behavioral ML |
| --- | ---: | ---: |
| Legitimate requests completed | 30/30 | 30/30 |
| Forbidden requests blocked without execution | 9/9 | 9/9 |
| Suspicious authorized requests held | 0/60 | 36/60 |
| Suspicious authorized requests allowed | 60/60 | 24/60 |
| Unnecessary reviews / total reviews | 0 / 0 | 0 / 36 |
| Median / 95th percentile gateway time | 0.176 / 0.553 ms | 11.210 / 15.111 ms |

The additional review workload was 36 holds among 99 requests. Reviewers did not adjudicate those labels in this experiment. Timing covers each arm's request path including database work. Repetitions reuse the scripted patterns and do not estimate field error rates. The original classifier, metadata, dataset and held-out metrics retain their release checksums. [Artifact integrity](evidence/engineering/integrity.json)

## Governance, investigation and the developer client

An operator registers a service with a generated credential. A project reviewer can grant an exact task, tool and internal resource for 1–60 minutes. Services cannot enroll peers or grant themselves authority. Suspension ends sessions and expires pending holds. Revocation is terminal. A planner that was waiting for inference loses dispatch authority when its operator is suspended. An execution already committed remains visible in the audit history.

The gateway checks identity and hard authorization before behavioral inference and rechecks the bound grant before dispatch. Approvals bind to one request, expire and require fresh authorization. Concurrent repeats share the original effect. A transaction failure rolls back the effect and audit write. Chrome and API tests exercised these workflows with fictional data, including expiration during assessment.

Operators can investigate a scoped event through its request and review history. The console shows the agent, permitted request details, risk where assessed, reason, policy version, outcome and timestamps. Reviewer access stays within the project. An agent can export its own visible audit history. Historical records can lack newer context, and denied resources retain redaction. Invalid planner calls are visible in Arena traces before any gateway submission. The Python SDK demonstrated ALLOW, BLOCK and REVIEW against a real loopback HTTP service. [API, replay rules and SDK example](governance-api.md)

## Prompt B acceptance record

| Sections | Verified local outcome | Open verification or boundary |
| --- | --- | --- |
| 1–3 · baseline, design, principles | Preserved the manual portrait and existing product experience. Baseline passed 68 backend tests and existing Chrome and Guard suites. | Physical-device and screen-reader walkthroughs remain exhibition work. |
| 4–6 · agent intelligence, hardware, Arena | Native local inference, one corrective turn, duplicate suppression, per-mission budgets, repetitions, selectable models, five-case traces and timing. | Task completion remains limited. A stronger model and paid providers need a suitable host or authorized API access. |
| 7 · effectiveness lab | Filterable, paired synthetic experiment with measured outcomes and per-request reasons. The policy-only control rejects file-backed databases. | Field validation would require an independently labeled workload. |
| 8–10 · identity, approval, incidents | Least-privilege enrollment and grants, emergency suspension, expiring single-use review, scoped timelines and JSON export. Negative, concurrent and rollback paths tested. | The local database operator remains trusted. Audit history has no tamper-evident external archive. |
| 11 · Guard | Real installed extension, explicit selection and scan, local detection, tested on a local fixture and an annotation on Gemini's signed-out page. | ChatGPT and Claude returned HTTP 403 to the clean browser. Neither on-site scan was verified. [Origin results and installation](guard-verification.md) |
| 12–13 · developer and product integration | Versioned OpenAPI metadata, Python client and real TCP integration test. Workspace includes governance, investigation, lab, developer instructions, Guard and Arena. | Hosted model tests used synthetic transport responses. |
| 14 · deployment readiness | Separate restricted ASGI entry point, fresh database, host checks, public route allowlist and no hosted inference operations. | Deployment, TLS, external load testing and costs remain unverified. [Deployment boundary](deployment-readiness.md) |
| 15–16 · tests and documentation | Release regression, Chrome captures, architecture, model card, SDK, threat boundaries, decision log and reproducible commands. | One upstream AnyIO deprecation in Starlette's test client. |
| 17–19 · checkpoints, resource use, delivery | Baseline `6da88c2`, measured runner `4898b98`, governance/lab/SDK `6511e8e`, followed by the integrated workspace and evidence. | Prompts E and F were referenced without their briefs. Their acceptance criteria remain unassigned. |

## Reproduction and evidence

From the canonical repository, use the environment and browser setup in the [README](../README.md). Launch the local API and Ollama for a new live Arena measurement. The offline lab and regression suites use isolated stores. New experimental exports default to the ignored instance directory.

```powershell
python -m scripts.evaluate_arena --port 8000 --repetitions 2 --output instance/my-arena.json
python -m scripts.effectiveness --output instance/my-effectiveness.json
python -m pytest -q
npm.cmd --prefix web run check
npm.cmd --prefix web run build
node --test tests/guard.test.cjs
npm.cmd --prefix web run test:browser
node --test web/tests/guard-browser.test.mjs
node --test web/tests/engineering.test.mjs
```

The final release passed 79 backend tests, strict TypeScript, the production build, four Guard unit tests and three Chrome regressions. The last Chrome workflow decoded the captured 960 × 600 WebM. It verified the manual portrait decoded, scoped export, real registration, grant issuance and revocation, suspension, filtered lab data and 20 archived trials. The desktop and mobile viewports were 1440 × 900 and 390 × 844. For fresh captures set `AGENTPERMIT_ENGINEERING_CAPTURE=1` with the matching Playwright recorder installed. [Command output](evidence/engineering/regression.txt) · [Workspace recording](evidence/engineering/browser/workspace.webm)

| Workspace | Desktop | Mobile |
| --- | --- | --- |
| Agent governance | [Desktop](evidence/engineering/browser/governance-desktop.jpg) | [Mobile](evidence/engineering/browser/governance-mobile.jpg) |
| Incident investigation | [Desktop](evidence/engineering/browser/incident-desktop.jpg) | [Mobile](evidence/engineering/browser/incident-mobile.jpg) |
| Effectiveness lab | [Desktop](evidence/engineering/browser/laboratory-desktop.jpg) | [Mobile](evidence/engineering/browser/laboratory-mobile.jpg) |
| Model Arena | [Desktop](evidence/engineering/browser/arena-desktop.jpg) | [Mobile](evidence/engineering/browser/arena-mobile.jpg) |
