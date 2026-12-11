# Decision log

| Date | Decision | Reason and consequence |
| --- | --- | --- |
| 2026-12-12 | Use the current development brief and approved Frosted Blue sources. | The three supplied Markdown handoffs contain overlapping historical proposals. Their Streamlit and dark-theme suggestions are superseded. |
| 2026-12-12 | Keep the generator, group split, feature semantics, baseline comparisons and gateway regression cases from the starter. | They supply reproducible hypotheses and acceptance cases. Retrain locally and rerun the tests before reporting outcomes. |
| 2026-12-12 | Implement a new typed console, API composition, scoped gateway, persistence layer and review model. | Sessions can be revoked before execution, request IDs are bound to agents, review state is project-bound, and effects and audit records commit together. |
| 2026-12-12 | Use native ES modules built from strict TypeScript, served by FastAPI. | The core demo needs one server process. npm is needed only to rebuild the UI or run its browser test. |
| 2026-12-12 | Keep the database and tools entirely fictional. | Scoped public reads, assigned internal reads, drafts and internal exports are sufficient to demonstrate enforcement and effects. |
| 2026-12-12 | Use offline ML plus optional, explicitly selected model providers. | The no-key path exercises genuine classifier inference. Arena fixtures and provider-generated verdicts carry different provenance. |
| 2026-12-12 | Inspect only a deliberate browser selection in Guard. | Temporary active-tab access and a popup button support a local-first scanner without persistent host permissions. |
| 2026-12-12 | Keep supplied reference assets outside the Git payload. | The implementation, design tokens, generated evidence and rebuild instructions can be shared independently of third-party reference images and academic handoffs. |
