# Local exhibition handoff

Baseline is main at 12ef26e. The canonical local branch is exhibition/guard-2 in D:/AgentPermit-AI. The OneDrive folder is the working mirror. Public deployment is frozen for this phase.

## Verified checkpoints

- 9322285 adds authenticated local pairing, rotation and revocation. The derived read-only capability expires after ten minutes and requires its parent workspace session to remain valid. Seven focused gateway, governance and SDK tests passed, and the frontend built.
- Continue from the latest commit on this branch. Use the release Python environment in instance/deployment-release-env and the installed tools under web/node_modules. Never reset the demonstration database as part of a test. Browser regressions use temporary databases.

## Presenter workflow

1. Launch the local workspace on 127.0.0.1:8000. Enter as the research operator. Download Guard from Browser Guard, extract the ZIP, open chrome://extensions, enable Developer mode and choose Load unpacked. Select the directory containing manifest.json.
2. Generate a code under Browser Guard. Open the extension command center, paste the code, and grant access to loopback. Keep the command center open. Each refresh reads the current authorized audit scope.
3. In the same workspace run a permitted read, an external export, and a burst of reads using Missions or the authenticated SDK demonstration. Expand the real events in Guard. A decision from the homepage Live Flow uses an isolated fixture and cannot populate the persistent operator timeline.
4. Open Approvals using the security reviewer account in a separate browser profile. Inspect and resolve a pending request. Use Agent governance to suspend a fictional agent or revoke its scoped access. A previously blocked export cannot be approved.
5. Use the popup to inspect an explicitly selected passage, a supported unsent draft, or manually pasted fictional text. Review a redacted copy before copying. The browser scanner never sends text to the gateway. Present the effectiveness laboratory and archived Arena trial if local inference is unavailable.

Guard observes integrated gateway submissions only. A selection check on a third-party site provides no access to that site's private tools. Browser profiles, account state and changing composer markup affect compatibility. Closing the command-center page forgets its code. Revoke it in the issuing workspace for immediate server-side invalidation.

## Release and startup

The local release identifier is `exhibition-guard-2.0.0`. From the canonical checkout, `git rev-parse exhibition-guard-2.0.0^{commit}` resolves the final commit. The pre-exhibition code remains on main at 12ef26e. Milestone 1850140 packaged the extension and passed its toolbar test. Milestone 4a268a6 checkpointed the measured detector comparison, the launcher and website wording. The final checkpoint includes the release tests, scoped agent and grant display, the complete analytics startup path and the evidence below.

Double-click `Start-AgentPermit.cmd` in the canonical folder. For a rehearsal without opening a browser, run `.\Start-AgentPermit.cmd -NoBrowser`. The launcher uses the already installed release Python or project virtual environment, checks compiled assets and verifies all four frozen research files and the accepted portrait. It loads the full local classifier and metrics. It will reuse a healthy local v2 service and report an incompatible listener. A new launch uses `instance/exhibition.sqlite` unless a demonstration database path was supplied. The terminal prints how to stop the process tree it created. The launcher checks for the installed Ollama model. It performs no installation or model download.

Access the full site at `http://127.0.0.1:8000`. The fixed address matters when pairing Guard. The launcher verification used a fresh database, confirmed a second invocation reused the running service, retrieved the 8,056-row training report, and compared the HTTP download with the packaged file. [Startup evidence](evidence/exhibition/startup.json)

## Observations and evidence

| Capability | Verification and scope |
| --- | --- |
| Authorization and execution | Real HTTP SDK requests and real gateway decisions on fictional resources. Policy blocks precede inference. Human review rechecks authorization and the protected transaction records the decision, audit and effect. The browser check followed a burst through a real trained-model hold. |
| Guard and governance | Chrome loaded the extracted distribution ZIP, connected with an issued code and displayed ALLOW, REVIEW and BLOCK. Revocation cleared the visible feed. The test granted the optional loopback origin through the disposable profile’s Chrome settings. Access tests verify owner and guest separation, lifecycle, expiry and rejected writes using a Guard token. |
| Review and emergency controls | Use the Approvals and Agent governance links in Guard. Workspace roles govern review, suspension and grant revocation. Verified through backend and workspace browser tests. A pending request is distinct from a completed action. |
| Workspace and copy | The existing homepage design and portfolio team assets are preserved. The headline’s supporting text, behavioral explanation, Guard introduction and developer example now explain concrete outcomes. The product and engineering Chrome regressions cover desktop and 390-pixel navigation, policy outcomes, approvals, audit, governance, the lab and archived Arena. |
| Prompt protection | Seven Guard unit checks and browser coverage include an explicit scan, editable-field exclusion, bounded input, overlapping redactions, clipboard consent, empty and unsupported states. One toolbar case and three provider-shaped fixtures exercise the installed extension. The separate ZIP integration also checks paste and redaction. |
| Recorded model and lab results | FunctionGemma and the simulated baseline each completed 2/10 missions in the preserved trial. Actual unauthorized submissions prevented were 2/2 and 6/6 respectively. Eight invalid local-model calls and four suppressed duplicates remain in the record. In the matched lab both arms blocked 9/9 forbidden actions and completed 30/30 legitimate ones. Behavioral review held 36/60 suspicious permitted requests and missed 24. [Model report](prompt-b.md) · [Matched workload](evidence/engineering/effectiveness.json) |

The new extension evidence is [the activity feed](evidence/exhibition/guard-activity.png), [an explained block](evidence/exhibition/guard-block.png), [a redaction preview](evidence/exhibition/guard-redaction.png) and [a decoded Chrome recording](evidence/exhibition/guard-session.webm). The linked media show actual browser output from isolated tests. The identifiers and passages are fictional.

## Detector evaluation

Run `node scripts/evaluate-guard.cjs` in the canonical Git repository. It reads the historical selector from commit 12ef26e, runs both implementations on identical inputs and emits category-level confusion counts, individual error IDs and measured median runtime. Labels answer whether the passage warrants an advisory warning. They do not determine whether a gateway tool action is permitted.

| Set | Original TP / TN / FP / FN | Guard 2.0 TP / TN / FP / FN |
| --- | --- | --- |
| 13 development fixtures | 5 / 4 / 0 / 4 | 9 / 4 / 0 / 0 |
| 17 additional challenge fixtures | 1 / 4 / 1 / 11 | 10 / 4 / 1 / 2 |

On the challenge set, precision increased from 50.0% to 90.9% and recall from 8.3% to 83.3%. The new detector still warned on a lesson against bypassing approval. It missed a passphrase written as prose and an indirect request to move a report offsite. The fixtures are small, author-labeled and synthetic. None establishes real-world accuracy or that a copied passage is safe. [Full comparison](evidence/exhibition/guard-evaluation.json)

The user supplied nine earlier manual selection observations on signed-in provider pages. Character counts below are recorded in normal / suspicious / sensitive order. In all three rows the original Guard returned no match for the normal sample, flagged override and approval language for the suspicious sample, and missed the fictional sensitive-data sample.

| Original manual selection test | Characters |
| --- | --- |
| Gemini | 229 / 311 / 265 |
| ChatGPT | 181 / 272 / 260 |
| Claude | 293 / 308 / 384 |

The original passages were unavailable for paired replay. The updated draft checks used synthetic DOM fixtures on the three expected hostnames with network interception. They verified masking, preservation of the unsent draft and explicit activation of the on-page checker. Recheck the live signed-in composer on the exhibition laptop before demonstrating an external site's current markup. Use paste if the provider changes its UI. Real third-party account tool use, inboxes, private connectors and private chat histories remain outside the monitor's scope.

## Reproduction and continuation

Run these commands in the canonical checkout with the installed release environment. The packaged Guard test needs port 8000 free and a disposable **headed** Chrome profile. The other browser regressions start isolated servers. Assign TEMP and TMP to a writable directory with room for the Chrome profiles. On this laptop the Playwright browser tools are in `instance/browser-tools`.

```powershell
$env:AGENTPERMIT_PYTHON = (Resolve-Path instance/deployment-release-env/Scripts/python.exe).Path
$env:PLAYWRIGHT_BROWSERS_PATH = (Resolve-Path instance/browser-tools).Path
& $env:AGENTPERMIT_PYTHON -m pytest -q
& $env:AGENTPERMIT_PYTHON -c "from scripts.public_release import verify_exhibition; verify_exhibition()"
& $env:AGENTPERMIT_PYTHON -m scripts.public_release
npm.cmd --prefix web run check
npm.cmd --prefix web run build
node --test --test-concurrency=1 tests/guard.test.cjs web/tests/guard-browser.test.mjs web/tests/guard-command.test.mjs
node --test --test-concurrency=1 web/tests/browser.test.mjs web/tests/engineering.test.mjs web/tests/public-release.test.mjs
node scripts/evaluate-guard.cjs
```

The local scanner, SDK, gateway, lab, trained classifier and saved trials work with installed dependencies and no external account. Live local inference needs the installed Ollama service and model. A hosted provider requires separate configuration and verification. No stronger model trial, browser-local ML experiment, cloud deployment, Chrome Web Store publication or pre-send interception was performed for this release.

For recovery, inspect `git status --short --branch` and `git log -4 --oneline` before editing. The local tag fixes the exhibition release. Use a separate worktree at 12ef26e to inspect the earlier implementation. The mirror contains the changed deliverables without a second Git database. Future work can expand independently labeled detection cases and retest signed-in composers when their interfaces change.
