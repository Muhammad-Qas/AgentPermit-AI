# AgentPermit AI

An action-level governance workbench for fictional AI agents. A FastAPI gateway authenticates the caller, checks resource permissions, assesses behavioral risk from recent activity and records the outcome. The TypeScript console exposes the original request, decision evidence, human review and audit history.

![AgentPermit Explore in Chrome](docs/evidence/creative/release/hero.jpg)

Scroll through the Journey of an AI Action, then launch a request in Live Flow to see what the gateway actually permits. Mission Control, behavioral analytics, Model Arena and human review are available in the signed-in workspace. [Desktop screens](docs/evidence/creative/release/desktop-overview.jpg) · [Mobile screens](docs/evidence/creative/release/mobile-overview.jpg) · [Scroll recording](docs/evidence/creative/release/complete-scroll.webm) · [Release checklist](docs/creative-recovery.md)

## Advanced engineering

Register a service in **Agent governance**, issue a temporary grant as a reviewer, then use the Python client to submit a scoped action. **Effectiveness lab** compares policy and behavioral review on a recorded synthetic workload. **Evaluation arena** supports bounded corrections, repeated trials and inspection of the archived release run. [Engineering report](docs/prompt-b.md) · [Developer API and SDK](docs/governance-api.md) · [Restricted deployment profile](docs/deployment-readiness.md)

## Run locally on Windows

From the repository root, use Python 3.14 and PowerShell. The built console ships in `web/public/build`. The base application runs without a provider account.

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if (-not (Test-Path artifacts/risk_model.joblib)) { .\.venv\Scripts\python.exe -m ml.train }
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open [the local application](http://127.0.0.1:8000). Choose **Explore the Platform**, then **Enter workspace**. The homepage and [About page](http://127.0.0.1:8000/about) feature the five-person project team. The local demo identities are `research` (Atlas), `guest` (Nova), and `reviewer` (Alpha). Each uses the deliberately public demo password `DemoPermit!26`. Sessions last 30 minutes. Refreshing the console clears its in-memory bearer token.

The first launch seeds `instance/atlas.sqlite`. Training generates the classifier, its compatibility metadata and the synthetic data in `artifacts/`. Train before starting the server, then restart the server after retraining. A missing or incompatible classifier places eligible actions on hold.

## Try the workflow

1. As **research**, read a project brief, then create an internal draft. Inspect the score, threshold, reason and executed result. A successful draft has a persisted effect ID.
2. Choose **Request an external export**. The receipt shows the destination denial and skipped inference.
3. Run **Run a burst of reads**. Each step is a real gateway request for fictional data. Current history, quota and model output determine where the sequence stops.
4. Sign out and enter as **reviewer**. Inspect a pending request, enter a reason, and approve or reject it. The gateway rechecks the original scope. Open **Audit stream** for the request and resolution events.
5. **Model evidence** lets you inspect classification errors, validation comparisons, session splits and the forest’s input weights. **Evaluation arena** compares a live local tool-calling model with a labeled scripted baseline on isolated fictional missions. Expand each turn to see its response, gateway outcome and timing. The local card shows model availability, service version and digest.
6. On the exhibition laptop, double-click **Start-AgentPermit.cmd**. Use **Browser Guard** in the signed-in console to download Guard 2.0, pair its read-only command center and watch real tool outcomes. For an unpacked development install, load `extensions/guard` as an unpacked Chrome extension. Select the fictional sample on the console’s Browser Guard page, open the popup and choose **Scan selection**. The scan runs locally.

![A behavioral hold captured during the browser test](docs/evidence/mission.png)

## Live Flow and local inference

Choose **Experience Live Demo** on the landing page. Launch a normal read, a bounded burst, a cross-project read or a forbidden export. Each launch has its own disposable workspace and returns a real gateway receipt. The route animation replays the actual gateway receipt. The guided tour walks through identity, permissions, risk, execution and audit. Browser Guard’s landing preview operates on the displayed fictional sample.

The default local model is `functiongemma:270m`. Model setup, hardware measurements, runner limits and evaluation semantics are in [the local evaluation guide](docs/local-inference.md). The web application can run the baseline while the local provider is disconnected.

Choose **View recorded evaluation** for the release's 20 trials. Each trace includes the planner response and, for submitted actions, the gateway receipt. The earlier one-repetition run is retained for comparison. [Release traces](docs/evidence/engineering/release-v4.json) · [Chrome results](docs/evidence/engineering/browser/arena-desktop.jpg) · [Historical traces](docs/evidence/local-comparison.json)

## Develop and verify

Node 24 and npm are used for frontend development. The browser test starts its own FastAPI server on a random loopback port with a temporary database and uses an installed Chromium browser.

```powershell
npm.cmd ci --prefix web
npm.cmd --prefix web run build
npm.cmd --prefix web run check
.\.venv\Scripts\python.exe -m pytest -q -s
node --test tests/guard.test.cjs
npm.cmd --prefix web run test:browser
node --test --test-isolation=none web/tests/guard-browser.test.mjs
node --test web/tests/engineering.test.mjs
```

Set `AGENTPERMIT_CHROME` to a Chromium executable if Chrome is installed outside the default Windows paths. Set `AGENTPERMIT_PYTHON` to the interpreter for the browser fixture if needed. The Guard integration test uses Chrome’s extension testing interface in a disposable profile.

For screenshots and the decoded WebM playback check, install Playwright’s matching recorder with `web\node_modules\.bin\playwright-core.cmd install ffmpeg`, set `AGENTPERMIT_CAPTURE=1` and run the browser test. To refresh the live comparison captures, start the app on port 8000, export its five-case run to `docs/evidence/local-comparison.json` and run `node web/tests/capture-live-arena.mjs`. The capture checks that the displayed run ID matches the export.

The direct Python dependencies are in `requirements.in`. The tested Windows resolution is pinned in `requirements.txt`.

## Project map

| Location | Responsibility |
| --- | --- |
| `app/` | Authentication, API contracts, policy, gateway, reviews, risk inference, audit and arena adapters |
| `ml/` | Seeded session generation, training, validation-based selection and held-out evaluation |
| `web/src/`, `web/public/` | Strict TypeScript console, compiled modules, Frosted Blue landing and design tokens |
| `extensions/guard/` | Manifest V3 gateway activity monitor and local prompt inspector |
| `tests/`, `web/tests/` | Backend and Guard regression suites and real-browser workflow |
| `docs/` | Architecture, design lock, decisions, roadmap, model card, verification and screenshots |

The local SQLite trust boundary, public demo identities and synthetic training distribution define the scope of this release. Optional provider integrations require server-side configuration. See the [architecture](docs/architecture.md), [model card](docs/model-card.md), [verification log](docs/progress.md) and [roadmap](docs/roadmap.md).

## Public exhibition deployment

The approved cloud configuration is one Render Free web service. It serves the accepted frontend, the restricted gateway, recorded lab and Arena results and the unpacked Guard download. A clean checkout includes the trusted serving model. Local exhibition startup and the public launcher are separate. [Deployment and verification guide](docs/public-deployment.md)
