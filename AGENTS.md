# AgentPermit AI development guide

Build and test from this directory. The current product brief governs scope. Historical material in `references/` and `starter/` records earlier proposals. Use the approved HTML and the four JPEGs in `design/` for visual decisions.

* Send every protected action through the FastAPI gateway. Resolve identity, permissions, resource attributes, time and prior activity on the server.
* Keep authorization ahead of inference. A denial has zero tool effects. Defer eligible requests when inference fails. Recheck authorization before executing a reviewed action.
* Commit an effect, decision and audit event in one SQLite transaction. Exercise retries, concurrent submissions and failure paths against temporary databases.
* Use fictional resources. Keep raw document content, credentials and provider keys out of logs. Browser scanning requires a deliberate user gesture.
* Share the feature contract between training and inference. Split by session, tune on validation, and report measured held-out results with synthetic provenance.
* Keep offline simulations visibly labeled. Provider verdicts are advisory. Never feed provider text into a tool executor.
* Use strict TypeScript, same-origin assets, keyboard-accessible controls, responsive layouts and reduced-motion styling. Keep detailed controls in the console.
* Follow README setup commands. Update the progress and decision logs when a verified milestone or contract changes.
