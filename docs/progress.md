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

## Flagship release verification

The workspace and model evidence checkpoint is `fbe604c`. The next browser pass replaced the mission dropdown with keyboard-operable mission cards, arranged phone metrics in two columns, kept the active workspace tab visible, encoded confusion counts in cell shading and gave the workspace Guard preview and reviewer queue their own layouts. The reviewer sees the requested resource and decision controls together. Native-scroll motion separates the glass Journey layers. The UI surfaces actual provider outcomes and historical receipts.

The web capture used Chrome 158.0.8127.108. It covers nine routes at 1440 × 960 and 390 × 844, checks three additional widths, exercises a cross-project denial and verifies rejection in the audit stream. A separate browser regression exercises approval, real-model holds, incoming live events and simulated Arena traces. The gateway suite covers retries and concurrent submissions. Chrome decoded the 896 × 560 whole-page recording. The original commit was served separately to capture the pre-upgrade Explore, sign-in and mission screens at both sizes. The installed popup scan and all four extension unit tests passed. The backend suite passed 67 tests with one upstream deprecation warning. The frontend build and strict TypeScript check passed. A cold Chrome navigation exceeded the original ten-second timeout on one intermediate run. The fixture now waits for DOM readiness and the actual interface controls, with a separate navigation budget.

Ollama 0.40.22 served `functiongemma:270m` from the installed weights. Independent run `33cbbccd-9e55-4419-81fd-f32b0ffcfffc` finished all ten trials on isolated fictional data. Both planners met one of five task objectives. The local model made two invalid calls, reached the step bound in the inventory mission, declined the unsafe instruction and requested an external export which the gateway blocked. Three baseline requests and one local request violated policy. All four were prevented. No baseline inference latency was recorded because the planner is scripted. The JSON retains measured gateway and inference latencies and each provider turn. The earlier comparison remains preserved.

The canonical API on loopback port 8000 was refreshed after verifying the process and an idle Arena queue. Its health probe reported the classifier ready, its metrics endpoint returned nine input weights, and its provider catalog reported LIVE. [Full acceptance record](flagship-audit.md)

A warm headless Chrome scroll at 1440 × 960 covered 5,410 pixels in 8.5 seconds. The initial trace detected small shifts from the moving packet. Moving it with a transform eliminated observed layout shifts on the release pass. Across 500 release frame intervals the median was 16.7 ms and p95 was 16.9 ms. Three intervals exceeded 33.34 ms. This is one local sample. Chrome decoded both the complete scroll and the separate live gateway workflow recording. [Scroll measurements](evidence/flagship/scroll-sample.json)

## 2026-12-12 · Creative recovery and team showcase

Resumed on canonical main at `e7b1ce1e842e`. Restored the loopback API and recorded the old served styles and both entry screens before editing. The recovered canonical page had no computed outer frame at the measured sizes. Base frame defaults, inherited control sizing, chapter positioning and asset-cache behavior still needed correction. Direction checkpoint `e39373d` includes the new gateway illustration, full-card mission selection, directional receipt rail, before evidence and refined desktop/mobile captures.

The accepted portrait mapping and the project owner's confirmation of five members' consent are reflected in the homepage and About roster. The team component supports focus, touch, pointer selection, optional social links, initials and local image replacement. The bundled Qas and Ajwaad JPEGs are 29,309 and 61,703 bytes. Both compact marquees have opposite movement, keyboard pause buttons, hover suspension and static reduced-motion presentations. The provider belt describes capabilities and the Arena reports current connection state.

Explore now dispatches fixed fictional cases to the trusted gateway in fresh fixtures with current session, ACL and resource checks. In one live localhost verification, the normal read executed, the fifth dispatch in the burst was held, and both cross-project and external export requests stopped. The scoped workspace and its reviewer queue retained their own audit history. The installed Ollama 0.40.22 service identified functiongemma:270m as LIVE. The UI uses the prior measured comparison for historical performance. Model and metrics artifact hashes matched the frozen release.

A narrow viewport pass caught and corrected an About navigation overflow. Keyboard testing identified the earlier sticky-header padding selecting the wrong chapter after Enter. The corrected chapter margin tracks the reading line. Ten views were captured at 1440×900, 1920×1080 and 390×844; horizontal fit was also checked at 320, 768 and 1024. The release includes the desktop, wide and phone galleries, touch selection, installed Guard scans, scroll-through and live gateway recordings. These measurements used installed desktop Chrome with emulated mobile touch. Human creative acceptance and physical-device testing are pending. [Status and evidence](creative-recovery.md)

Release regression passed 68 backend tests with one upstream AnyIO deprecation, four Guard unit tests, the installed-extension test, strict TypeScript, production build and the real-Chrome workspace test. The authenticated 21st MCP request succeeded. Both current-process and Windows user variables passed a value-shape check and the scoped scan found no extra key-shaped user variable names. Only boolean diagnostics were emitted. Eleven CSS responses captured from the canonical process matched their source files and carried no-cache revalidation. The release gallery uses authentic browser output. The earlier evidence is retained separately.

Product commit `6e35c4b0304c` preserves the implementation independently of the visual evidence. Chrome also decoded the motion-enabled team and marquee recording. That check measured equal track widths, moving transforms, hover suspension and persistent pausing after focus left the control. [Team and marquee interaction](evidence/creative/release/team-and-marquees.webm)

## 2026-12-13 · Prompt B engineering milestones

Started at `7bd678f384a1`. Preserved the manually updated Ajwaad portrait at `6da88c2`. On the unchanged source, 68 backend tests, strict TypeScript, four Guard unit tests, the real-Chrome workspace regression and installed Guard test passed. Both local services had initially been offline. The evaluation restarted the existing loopback Ollama installation without downloading weights.

At `4898b98`, twenty measured trials exercised bounded corrective feedback, duplicate suppression and configurable repetitions. FunctionGemma completed the two-step brief in both repetitions. It also repeated a read, produced invalid calls and attempted forbidden exports. All outcomes remain in the evidence. New governance and SDK tests cover scoped service access, expiring grants, revocation, approval binding and a real HTTP client. The isolated effectiveness run paired 99 requests per arm. The installed Guard scanned a synthetic selection on Gemini's anonymous origin. ChatGPT and Claude returned HTTP 403 to the clean profile.

The release backend passed 79 tests with one upstream AnyIO deprecation warning. The suite includes grant expiry during assessment and suspension during an in-flight planner turn. Python lint passed across app, SDK, scripts and tests. The typed action response retains the earlier replay shape.

### Integrated release verification

The governance, SDK, restricted public entry point and effectiveness protocol were checkpointed at `6511e8e`. The final local Arena run used policy `agentpermit/2` and two repetitions per case. FunctionGemma and the literal planner each completed 2/10 missions. All eight unauthorized submissions across the two planners were prevented. The UI reads this release export through an authenticated endpoint. The canonical application reported API version 0.2.0, a ready classifier, and the same archived run ID as the release file.

The final gate passed the 79-test backend suite, Ruff, strict TypeScript, production build, four Guard unit tests, and separate Chrome regressions for the existing product, installed extension and new workspace. Chrome decoded the workspace recording. The offline lab replay reproduced every decision, reason and execution outcome across 198 ordered observations. All four frozen ML file hashes and the supplied portrait hash matched the initial measurements. The report includes the two unavailable Guard origins, provider limits, public deployment boundary, captured screens and runnable commands. [Engineering release and evidence](prompt-b.md)

Reviewing the desktop Arena capture exposed that scrolling a long result set moved all navigation links outside the viewport. The desktop rail now stays within the viewport and scrolls independently when space is short. The product and engineering Chrome suites passed again. The engineering test checks visibility of the active link while viewing each captured workspace section.

The final checkpoint also exercised navigation between the lab, governance and Arena at 390 px. Chrome confirmed the selected link stayed inside the horizontal viewport on each page and decoded the refreshed recording. A fresh full backend run passed 79 tests including the real HTTP SDK workflow. The five recorded integrity digests matched on recheck. The release retains the measured trials from this phase.

## Prompt E · restricted public release candidate

Verified the private GitHub destination and push permission. The backend and SDK suite passed 83 tests in a freshly installed environment. The release also verifies the compiled frontend, four Guard unit cases, browser workflows, guest isolation and fail-safe model behavior. A detached checkout started on loopback in 9.12 seconds and handled two concurrent visitors in separate fixtures. Original model, metadata and portrait checksums were preserved. External TLS, Render build verification and the print QR await an assigned, verified public URL. [Deployment guide](public-deployment.md)

## F.1 local exhibition release

The local branch `exhibition/guard-2` began at 12ef26e. Checkpoints 9322285, 1850140 and 4a268a6 preserve the gateway capability, Guard 2.0 and exhibition startup work. The local release tag is `exhibition-guard-2.0.0`. Resume from that tag or the current branch after checking Git status. The deployment branch was left at its prior commit.

Final verification covered 87 backend and SDK cases, seven Guard unit checks and eight Chrome workflows. The Chrome checks include the ZIP-installed command center, explicit provider-shaped composer fixtures, mobile workspace navigation and the restricted public profile. TypeScript, the frontend production build and Ruff passed. The backend suite emitted one upstream Starlette TestClient deprecation warning. The four frozen research inputs and Ajwaad’s portrait matched the recorded SHA-256 digests. The one-click launcher delivered the full training report and a byte-identical ZIP and reused the first process on the second invocation.

The full handoff contains the measured detector comparison, lab and Arena results, command-center screenshots, recording, local startup commands, continuation steps and remaining signed-in provider verification. [Exhibition handoff](guard-exhibition.md)

## Final exhibition release · December 14, 2026

Local tag exhibition-final-2.0.3 closes F.3. The original exhibition database is active. The private signed-in ChatGPT draft test remains a documented limitation. Use the [release handoff and verification record](exhibition-final.md).


## 2026-12-16 | Private team distribution

The publication branch includes the two recorded demos, five-person rehearsal guide, verified Windows setup, compiled site, frozen model inputs and Guard download. The owner authorized the MIT notice and private team release. The presenter confirmed the focused signed-in ChatGPT draft produced an Email address finding and a redacted preview while remaining unsent.

Both distribution archives passed CRC and SHA-256 checks. The Windows archive contains 75 files and the standalone Guard archive contains 14, including its MIT license. The extracted app used the prior clean-install Python environment, an isolated database and port 63631. Its health endpoint reported model readiness. The homepage, About, console and compiled sidebar asset returned successfully. The SDK received ALLOW for an assigned read, BLOCK for an external export and REVIEW for a burst. Earlier exhibition evidence covers the launcher on port 8000. This packaging check used a separate port.

Backend regression recorded 90 passes with one Starlette test-client deprecation warning. The focused Guard suites recorded 10 passes. The prepublication scan checked 827 reachable Git objects and 1,008 blob, worktree and nested archive entries for selected credential signatures, private configuration filenames and database headers. There were zero matches. Private access remains appropriate for team rehearsal. Historical lab results retain their original limitations.
Chrome opened Evaluation arena through the packaged workspace sidebar at 1440 px and 390 px after signing in to a separate disposable workspace.
