# Verification and progress

## December 12, 2026 · First local release

The project was installed at `D:\AgentPermit-AI` alongside the supplied `design`, `references` and `starter` folders. All three handoffs, the approved HTML, four UnitPay images and starter implementation were inspected. Historical test counts were superseded by the Windows runs below.

### Environment

Windows, Python 3.14.6, Node 24.18.0, TypeScript 7.0.2, FastAPI 0.128.2, scikit-learn 1.8.0 and Chrome 158.0.8127.108. Verification used a fresh project virtual environment, the npm lockfile, disposable SQLite files and headless Chrome profiles. Python direct dependencies are in `requirements.in`. The resolved environment is in `requirements.txt`.

| Check | Observed result |
| --- | --- |
| Fresh venv, pip install, npm ci and pip check | Installation completed. No broken Python requirements. |
| `python -m ml.train` | 8,056 policy-eligible synthetic events in 240 sessions. Forest selected at threshold 0.53. F1 0.83995 and average precision 0.93440 on 1,216 held-out examples. |
| `npm.cmd --prefix web run build` and `run check` | Both exited successfully with strict TypeScript settings. |
| `python -m pytest -q -s` | 38 passed. Starlette TestClient emitted one deprecation warning about AnyIO’s BlockingPortal import. |
| `node --test tests/guard.test.cjs` | 4 passed. Temporary permissions, bounded text processing, editable fields and explicit click behavior checked. |
| `npm.cmd --prefix web run test:browser` | 1 passed. Desktop and 390-pixel mobile navigation, real policy and ML decisions, one-time human review, scoped audit, measured model report, and simulated arena evaluation exercised. |
| `node --test --test-isolation=none web/tests/guard-browser.test.mjs` | 1 passed. Chrome installed the unpacked extension into a disposable profile. Toolbar activation opened the popup with an empty result. Clicking Scan returned the external-transfer label for the selected fictional passage. |

The real-classifier integration test observed ALLOW for the initial read (score 0.02620), ALLOW for draft creation, BLOCK for an external export with inference skipped, and REVIEW at score 0.6713 during a burst. A distinct reviewer approved the held request. The rollback test injected an audit failure and found zero committed effects and receipts. Concurrency tests observed a single effect for duplicate submissions and a single winning approval.

Screenshots in `docs/evidence/` were captured from a live local browser test. The desktop frame, four-card composition, mobile stacking and contained table scrolling were inspected against the approved design.

### Resolved environment issues

The sandbox initially denied pytest temporary-directory creation and Node worker spawning. The native Windows verification runner completed both suites. The offline npm cache lacked a resolvable compiler package. Normal installation generated a reproducible lockfile. The installed-extension harness used Chrome’s browser-level extension interface, its tab target and the loaded popup document to exercise the real toolbar workflow.

### Remaining release work

OpenAI, Claude, Gemini and Ollama adapters have mocked HTTP wire-contract tests. Live provider output and comparative provider performance have yet to be verified. No paid calls were made. The arena labels its offline evaluator as simulated. Real-world ML performance, a second-machine run, a distributed extension package, accessibility review and deployment hardening remain future gates. The [roadmap](roadmap.md) tracks those milestones.
