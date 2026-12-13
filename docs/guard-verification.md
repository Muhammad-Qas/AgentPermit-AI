# AgentPermit Guard verification

Load `extensions/guard` using **Load unpacked** in Chrome's developer-mode extension settings. Select an ordinary passage, open the toolbar popup, then press **Scan selection**. The workspace's Browser Guard page includes installation steps and a fictional interactive preview.

The Manifest V3 extension requests `activeTab` and `scripting`. It has no persistent host permissions, automatic content script, cookie permission or history store. Executing a scan requires the popup button. The injected checker skips inputs, textareas, editable regions and ranges crossing editable elements. It evaluates up to 4,096 characters for transfer, sensitive-document, approval and instruction-override phrases. The popup receives category names and a count. Its CSP prohibits network connections. It cannot govern the host provider's internal tools. Benign text can match a phrase; novel risky wording can escape the checks.

## Actual origin checks

| Site | Observed result |
| --- | --- |
| Gemini | The anonymous chat origin loaded. The test added a visible fictional annotation locally, selected it, activated the installed extension and pressed Scan. Guard returned an external-transfer indicator and a count of 56 characters. The annotation was test-authored, not a Gemini response. [Check](evidence/engineering/guard/gemini.json) · [Popup](evidence/engineering/guard/gemini-installed-guard-result.png) |
| ChatGPT | The clean browser received HTTP 403. An on-site scan remains unverified. [Check](evidence/engineering/guard/chatgpt.json) |
| Claude | The clean browser received HTTP 403. An on-site scan remains unverified. [Check](evidence/engineering/guard/claude.json) |

The tests use disposable, signed-out Chrome profiles. No user accounts, conversations, platform credentials or sent messages are involved. The default regression also verifies an actual toolbar activation and popup scan against a controlled local page.

To reproduce, set `AGENTPERMIT_GUARD_SITE` to `chatgpt`, `claude` or `gemini` and run `node --test web/tests/guard-browser.test.mjs` from the repository root. A blocked navigation is recorded as a skipped external check. Unset the variable for the reproducible local test.
