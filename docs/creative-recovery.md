# Creative recovery and exhibition review

The canonical repository is `D:\AgentPermit-AI`, branch `main`. Commit `e7b1ce1e842e` was the starting point. Commit `e39373d` records the creative direction checkpoint. Commit `6e35c4b0304c` contains the verified product implementation. The OneDrive working folder is an editing mirror. The supplied Frosted Blue HTML and four UnitPay images govern color, typography and material.

## What Chrome actually served

At the start of this pass there was no listener on port 8000. After starting the canonical checkout, the CSS responses matched the files on disk. The baseline at all three requested widths computed an edge-to-edge canvas with zero border and radius. This does not establish which build the earlier browser session showed. The source still contained a nine-pixel presentation frame, responsive frame variants, broad input rules and late overrides. The native radio inherited a text-field minimum height. The chapter navigator was sticky. HTML and CSS lacked an explicit revalidation policy.

The new base styles remove that frame and scope input sizing to its intended controls. The chapter bar stays in document flow. A clipped horizontal overflow boundary allows the document to own the scroll timeline. HTML and static assets revalidate on use. API responses use `no-store`. Local probes checked the served About HTML, stylesheet, compiled entry and the ready classifier. [Before captures and computed styles](evidence/creative/before) · [Creative direction checkpoint](evidence/creative/direction)

## Requirements and review status

The [original Prompt A audit](flagship-audit.md) records the earlier baseline and completed engineering milestones. The status below applies to its A.2 creative revision and latest two additions.

| Requirement | Status | Evidence |
| --- | --- | --- |
| 1. Diagnose visible regressions | Completed for the reproduced checkout | Captured original bytes, cache headers, controls and computed geometry, then repeated the probes on the release. The historical browser session itself was unavailable. |
| 2. Creative direction | Implemented, awaiting owner review | Full-width cobalt and ice surfaces, original dimensional gateway, coordinated motion and decision colors. |
| 3. Design resources | Completed | Used 21st component search and code check, UI/UX Pro Max guidance, Motion AI Kit and Motion MCP. Authenticated 21st account request succeeded. |
| 4. Flagship homepage | Implemented, awaiting owner review | Task, resource, permission checkpoint, eligible risk analysis and two explicit calls to action share a full-width opening scene. |
| 5. Eight-part homepage journey | Completed | Problem, security checkpoint, actual sandbox, behavioral intelligence, measured Arena excerpt, Guard, team and workspace entry. |
| 6. Interactive Journey | Completed | Five scroll-linked and keyboard-selectable chapters. Chrome recorded all five stages from header to footer. |
| 7. Professional workspace | Completed | Edge-to-edge shell, role-scoped navigation, classifier readiness, scoped live audit, activity map, risk trend, review queue and incident detail. |
| 8. Mission Control | Completed | Full-card scenario selection, real fictional targets and permission/behavior/execution rail. Hard denials record skipped inference and zero execution. |
| 9. Behavioral intelligence | Completed | Count-scaled heatmap, metric definitions, validation comparison, session split and class balance, threshold and fitted forest importances. |
| 10. Model Arena | Completed for local and simulated missions | Installed local model identity, readiness, separate gateway/inference timings, real progress, paired expandable traces and saved-run provenance. Hosted missions remain reserved for a future integration. |
| 11. AgentPermit Guard | Completed | Fictional selection, explicit popup and scan, highlights and advice. The installed extension also passed its gesture and permission tests. |
| 12. Project and team identity | Completed | All five supplied names and roll numbers, confirmed portrait mapping, three initials avatars, supplied links and exact academic identity appear on Explore and About. The 50/50 figure describes the design emphasis. |
| 13. Motion and accessibility | Completed in tested Chrome contexts | Native scroll, animated packet, changing receipt stages, local Motion bundle, fine-pointer depth and reduced-motion paths. Desktop, emulated touch, keyboard and mouse exercised. |
| 14. Engineering integrity | Completed | Live session, ACL and resource checks on each sandbox dispatch. Workspace effects and decisions remain transactional. Frozen scientific hashes verified. |
| 15. Visual quality gates | Partially completed | Staged direction review, visual refinements, three sizes across ten views, before/after evidence and recordings complete. Project-owner creative acceptance is pending. |
| 16. Continuity | Completed for this release | Separate direction and product commits, source/build verification, architecture, decisions and progress records. Prompt B and deployment are subsequent milestones. |
| Updated team showcase | Completed | Offscreen-safe entrance, hover/focus/tap selection, current-profile announcement, initials and replaceable local portraits. All five tested by touch. |
| Mini infinite marquees | Completed | Opposing technology/provider tracks match in layout width. Chrome verified changing transforms, pause persistence, keyboard control, reduced-motion lists and fit. |

## Reproduce the visual review

Use the README setup and a local SQLite workspace containing a completed Arena comparison. The capture script backs up the workspace via SQLite and runs a disposable FastAPI instance. Its browser uses the existing measured comparison for the Arena view. Select a local interpreter through `AGENTPERMIT_PYTHON`. Set `PLAYWRIGHT_BROWSERS_PATH` to the directory containing Playwright's matching FFmpeg recorder.

```powershell
node web/tests/capture-flagship.mjs
$env:AGENTPERMIT_FLAGSHIP_CAPTURE='1'
node --test web/tests/guard-browser.test.mjs
```

Keyboard, mouse and emulated touch cover the team roster. Chrome checks horizontal overflow at 320, 768 and 1024 pixels as well as the requested 390×844, 1440×900 and 1920×1080 viewports. The motion-enabled recording and reduced-motion static captures exercise different accessibility settings. Hardware-device and assistive-technology user sessions remain separate validation work.

## Team content maintenance

Edit the typed member list in `web/src/people.ts`. Add an optimized same-origin portrait under `web/public/team/` and set the member's optional `photo` field. Removing the field restores the initials avatar. The original files remain with their owner. The photographs received only resizing and JPEG encoding. The project owner confirmed consent for the five members' supplied details. Changes to member data or photos should retain that consent. Team profiles are independent of the fictional agents and exercise accounts.

## Scientific provenance

The December capture reused recorded local-vs-scripted trial `33cbbccd-9e55-4419-81fd-f32b0ffcfffc`. The saved restricted-export gateways measured 2.34 ms (scripted) and 7.13 ms (local). Both blocked the export. These are single observed measurements. Current availability, response, model tag, version and timing belong to the workspace and its selected run. [Recorded trace](evidence/flagship/verification-run.json)

The fitted classifier SHA-256 is `687c9b9643b129c23cbb1559d680c345d8af996bb23968d057ea500a09f51d6a`. The frozen metrics SHA-256 is `f4b02b7ac86552012a2e7c5e9d597431144a7be1131276338177d795483dad33`. The creative work required no retraining.

## Verification results

The backend, gateway, ML and Arena regression suite passed 68 tests. Starlette emitted one upstream deprecation warning for AnyIO's BlockingPortal alias. The strict TypeScript check and production build succeeded. Four Guard unit tests and the installed extension integration passed. The real-browser application test exercises the scoped audit, review and enforcement workflows.

In Chrome 158.0.8127.108 the release capture completed all ten views, a keyboard chapter selection, touch selection of all five profiles, an authenticated denial and a review rejection, and observed each of the five stages during a continuous scroll. Actual media and before/after computed styles are retained with the checkout. [Desktop gallery](evidence/creative/release/desktop-overview.jpg) · [Wide gallery](evidence/creative/release/wide-overview.jpg) · [Phone gallery](evidence/creative/release/mobile-overview.jpg) · [Team detail](evidence/creative/release/team-spotlight.jpg) · [Scroll recording](evidence/creative/release/complete-scroll.webm) · [Gateway recording](evidence/creative/release/gateway-block.webm) · [Team and marquee recording](evidence/creative/release/team-and-marquees.webm)

The project owner has the visual acceptance decision. External deployment, hosted-provider mission evaluation and Prompt B are open.
