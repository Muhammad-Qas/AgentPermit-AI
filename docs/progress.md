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

## December 12 · Paired missions and motion upgrade

The working implementation extends `ffe65dc` with native Ollama tool-call validation, isolated paired trials, measured step traces, Live Flow, scoped monitoring, a guided tour and the Guard preview. The initial post-change backend run passed 51 tests. The desktop/mobile Chrome workflow exercised actual gateway decisions and captured before-and-after images. The original training report and classifier are frozen.

At the session interruption, 1,546,420,224 bytes of the 1,770,695,005-byte official Windows archive were present in `instance/ollama/`. The resume sequence checks its length, continues the download, validates the published SHA-256, and then installs the selected model on D:. Outstanding verification at this checkpoint includes a live five-case comparison, final browser playback, the expanded regression suite and a release commit. No statements about live model performance are inferred from the simulated runs.

### Resumed release verification

The resumed download passed the published checksum. Ollama 0.40.22 now serves the installed 300,807,157-byte FunctionGemma model over loopback. The release comparison made 14 native inference calls over five fictional tasks. Both planners completed one task and submitted 11 actions apiece. The model completed the untrusted-handoff task, while the baseline completed the assigned brief. The gateway prevented all four submitted policy violations across both planners. Step limits, text-only responses and rejected arguments are visible in the [release trace](evidence/local-comparison.json). The [local evaluation guide](local-inference.md) includes separate gateway and inference timings.

The final Python suite passed 67 tests. Coverage includes concurrent/retried requests, rollback, review reauthorization, provider failure, invalid tool batches, partial stream handling, revocation between turns and padded identifiers. The sole warning is an upstream Starlette/AnyIO deprecation in the test client. TypeScript build and strict type checking passed. All four Guard unit tests passed. Frozen classifier SHA-256 starts with `687c9b9643b1` and the metrics report with `f4b02b7ac865`; both matched the initial verification.

Chrome 158.0.8127.108 passed the desktop and 390-pixel mobile workflow, reduced-motion checks, live audit insertion, approval, the advisory evaluator, three Live Flow scenarios, guided tour and Guard preview. A separate installed-extension test passed with an explicit toolbar activation and selection scan. Chrome decoded the 896 × 576 workflow recording. A separate live capture verified the saved comparison ID, opened an actual provider response and checked mobile overflow. [Original screens](evidence/before) · [Live Arena](evidence/arena-live.png) · [Measured results](evidence/arena-results.png) · [Live Flow recording](evidence/live-flow.webm)

## Scroll navigation and interactive Guard samples

The landing page now has scroll-linked artwork and a keyboard-accessible section navigator. Chrome observed the hero disc position change on scroll and return to its stylesheet position after enabling reduced motion. At 390 pixels, the reduced-motion page skipped the optional Motion module, showed the correct current section and kept every control within the viewport. The consent-based Guard preview supports three fictional passages and highlights the matching text only after an explicit scan.

The production bundle is served locally and built with Motion 15.0.2. TypeScript build and strict application checking passed. All 67 Python tests passed with the existing Starlette/AnyIO test-client warning. The four Guard unit tests, desktop/mobile gateway workflow and installed-extension scan passed. [Desktop](evidence/scroll-navigation.png) · [Mobile](evidence/scroll-mobile.png) · [Recording](evidence/scroll-navigation.webm)
## Model Arena trace navigation

Chrome 158 passed the desktop and mobile workspace regression, including keyboard expansion, bulk collapse, and preserving the open trace when switching provider focus. The TypeScript build and strict application checks passed.

## Flagship workspace and evidence milestone

Resumed the verified Arena implementation at `3263ffe06148` in the canonical D: checkout. Commit `ccdd951` delivered the new Explore composition and five-chapter Journey after Chrome regression. The first workspace pass added full-screen role-based sign-in, Mission Control, a cross-project scenario, policy filtering, scored activity history and interactive held-out evidence. The authenticated metrics endpoint reads global input weights from the loaded forest. Artifact contents and authorization order are unchanged.

Verification on the first pass included the strict TypeScript build and check, all 67 Python tests with one upstream AnyIO deprecation warning, four Guard unit tests, the installed Guard scan and the desktop/mobile gateway workflow on Chrome 158. The browser exercised selection of a false-positive cell, the validation metric and session split, role filtering and explicit sensitive-passage scanning. The first screen review identified a three-plus-one metric layout at phone width. Final captures and release acceptance follow in the flagship audit.
