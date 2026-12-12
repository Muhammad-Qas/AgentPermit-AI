# Flagship acceptance record

Canonical checkout: D:\AgentPermit-AI, branch `main`. The first audit used `3263ffe06148`. The OneDrive editing directory is a mirror. Three differing Arena source/build/test files were retained under its local `instance/pre-flagship-mirror` directory before synchronization. The canonical Arena screenshot was also restored to the mirror.

| Prompt A section | Starting state | Observed gap or evidence |
| --- | --- | --- |
| 1 Repository | Completed | Clean canonical Git history. The API health probe reported its classifier ready. |
| 2 Design tools | Completed | 21st component search, Motion documentation and the UI/UX Pro Max local guidance were exercised. Windows user credential shape checked locally. |
| 3 Visual identity | Partial | Blue gradient and local glass artwork existed inside a white presentation frame. |
| 4 Edge-to-edge layout | Pending | Both entry and console CSS imposed outer frames and margins. |
| 5 Two audiences | Partial | Public Live Flow and a role-scoped console existed. Technical receipts dominated Mission Lab. |
| 6 Homepage narrative | Partial | Hero, Live Flow and Guard existed. Missing editorial narrative, developer entry and connected product chapters. |
| 7 Journey | Pending | The old short product tour required clicks in Live Flow. No five-chapter scroll story. |
| 8 Demonstrations | Partial | Verified allow, export block, behavioral hold, approval and audit. Cross-project access lacked a public scenario. |
| 9 Mission Control | Partial | Genuine gateway submission and receipts worked. The launcher was a simple form. |
| 10 Workspace | Partial | Monitoring, approval, scope and incident evidence existed. Missing integrated full-height layout and risk trends. |
| 11 Behavioral analytics | Partial | Static tables presented frozen performance. No interactive matrix, validation chart or split explorer. |
| 12 Arena | Completed for local/simulated comparison | Recorded five-case paired run, timings, provenance and scoped expandable traces. Hosted mission integrations remain future work. |
| 13 Guard | Partial | Installed-extension consent workflow verified. Landing preview lacked a sensitive-document example. |
| 14 Motion/accessibility | Partial | Local Motion module and reduced-motion checks existed. Journey and new pages required testing. |
| 15 Enforcement and ML | Completed at base | Prior 67-test suite and stored live model evidence. Require regression on new release. |
| 16 Visual verification | Partial | Older screenshots and recordings covered selected screens. Flagship desktop and mobile evidence pending. |

## Milestone 1

Full-width editorial hero, layered request artwork, an unsafe-export explainer, five scroll chapters, a measured-vs-scripted Arena entry, behavioral intelligence entry and a developer integration example. The illustrated Journey navigates by scrolling or keyboard links. Actual requests require explicit launch in Live Flow. The existing Chrome regression passed after deployment of the new landing. No third-party UI source was incorporated. The reference search informed the sticky-stage pattern; native anchors retain normal browser scrolling. [21st reference](https://21st.dev/@minhxthanh/components/interactive-scrolling-story-component)

## Release acceptance

| Prompt A | Release state | Implementation and verification |
| --- | --- | --- |
| 1. Repository | Completed | Canonical `main` at D:, reconciled against the OneDrive mirror. Local port 8000 serves this checkout. Before capture restored the original Git tree to a disposable directory and started its FastAPI application. |
| 2. Design tools | Completed | Authenticated read-only 21st account call and design search, installed 21st plugin guidance, UI/UX Pro Max accessibility and sticky-section guidance, Motion AI Kit and Motion MCP documentation applied. The Windows user credential had the expected single-token shape. The check logged no value. The 21st code check returned zero findings for the scroll module. |
| 3. Visual identity | Completed | Full-width blue-to-ice gradient, editorial type, black CTA, local layered glass artwork, restrained active-state motion. The approved prototype and four supplied references remain the aesthetic sources. |
| 4. Global layout | Completed | Chrome measured zero page border, corner radius and horizontal offset, and viewport-width canvases on all nine routes at 1440 and 390 pixels. Additional horizontal-overflow checks cover 320, 768 and 1024 pixels. |
| 5. Two audiences | Partially completed | Explore explains a fictional request without sign-in. The workspace exposes agent identity, project, effective role policy, missions and technical receipts. Provisioning and changing agent permissions are future controls. First-time comprehension has only been reviewed by the implementer. |
| 6. Homepage | Completed | The hero introduces Atlas. An unsafe-export example opens the real scenario. A five-part Journey leads into Live Flow, classifier evidence, Arena, Guard, an authenticated integration example and the workspace CTA. |
| 7. Scroll story | Completed | All five chapter markers were observed during uninterrupted native scrolling. Keyboard activation of the permission chapter updated the illustrated stage. The recording reaches the footer. |
| 8. Demonstrations | Completed | Actual normal read, draft effect, cross-project denial, export block, classifier hold, human approval, human rejection and audit queries were exercised in disposable databases. The public tour explains the gateway stages. |
| 9. Mission Control | Completed | Native radio cards select a bounded task. Atlas identity, project, requested tool and resource are visible before submission. A real receipt explains permission, skipped or performed inference, outcome and execution effect. |
| 10. Security workspace | Completed | Scoped live event insertion, agent map, recent risk history, incident disclosure, role filter and review queue run through authenticated endpoints. Reviewers can filter pending versus all records and record a reason. |
| 11. Behavioral intelligence | Completed | Measured metric cards, count-scaled interactive confusion matrix, FP/FN interpretation, validation comparison, split explorer, threshold and the fitted forest's nine global input weights. The dashboard identifies the synthetic population. |
| 12. Model Arena | Completed for the local/simulated contract | The saved paired trace remains available. A separate new five-case trial verified genuine Ollama turns, safe stops, resource denial and per-call timing. Remote adapters retain their advisory contract. |
| 13. Guard | Completed | Explicit fictional scans cover internal, approval, transfer and confidential content. The workspace shares the same preview. An installed MV3 popup was captured before and after an explicit scan in Chrome. |
| 14. Motion and accessibility | Partially verified | Keyboard navigation, visible selection, reduced-motion cancellation, responsive geometry and completion of the scroll recording were tested. One release scroll on this laptop recorded a 16.9 ms p95 frame interval and zero layout-shift entries. Broader assistive-technology testing and frame-time profiling on other devices remain open. |
| 15. Engineering guarantees | Completed for this release | Backend/security regression, browser workflows, installed extension and a fresh live comparison passed verification. The policy, executor, trained model and frozen test report retain their existing contracts. |
| 16. Visual release | Partially verified | All nine routes have full desktop and phone captures, the three primary baseline screens have matching historical captures, and the installed popup and workflows have separate evidence. First-time visitor testing remains open. |

### Inspect the evidence

The nine routes are Explore, sign-in, Mission Control, audit, policy, behavioral intelligence, Arena, Guard and approvals. Desktop and mobile pairs are full-page captures. Overviews crop each to its first viewport for comparison. Both recordings used Chrome's standard motion preference. Static captures used reduced motion. The Arena page shows the operator's pre-existing saved comparison in a SQLite backup. The independent verification run below has its own ID and fixture.

[Desktop overview](evidence/flagship/desktop-overview.jpg) · [Mobile overview](evidence/flagship/mobile-overview.jpg) · [Original commit captures](evidence/flagship/before-3263ffe/) · [Complete scroll](evidence/flagship/complete-scroll.webm) · [Gateway workflow recording](evidence/flagship/gateway-block.webm) · [All captures](evidence/flagship/)

[Cross-project block](evidence/flagship/cross-project-block.jpg) · [Mission receipt](evidence/flagship/mission-receipt.jpg) · [Selection preview](evidence/flagship/selection-preview.jpg) · [Installed popup after scan](evidence/flagship/installed-guard-result.png) · [Measured live comparison](evidence/flagship/verification-run.json)

To reproduce the paired captures, start with the installed dependencies, trained artifacts, a local fictional workspace containing a finished Arena comparison, Chrome and Playwright's video encoder. From the canonical repository run `node web/tests/capture-flagship.mjs` with the same Python, Chrome and Playwright paths as the browser tests. The capture takes a consistent SQLite backup for its own requests. Set `AGENTPERMIT_FLAGSHIP_CAPTURE=1` for the installed-extension test to save its two popup images.
