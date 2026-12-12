# Exhibition and public-demo boundaries

The main application is a single-worker local exhibition. The project tests it with Python 3.14, the pinned requirements, Node 24, the checked-in browser modules and a trusted local model bundle. Review the README for environment setup. Retain the existing frozen artifacts on the exhibition machine.

| Setting | Purpose |
| --- | --- |
| AGENTPERMIT_DB_PATH | Optional local SQLite file. The public entry point always allocates a separate disposable database. |
| AGENTPERMIT_ARTIFACT_DIR | Trusted directory containing matching model, metadata and evaluation artifacts. Never load user-supplied joblib files. |
| OLLAMA_MODEL | Default installed local tool-calling tag |
| AGENTPERMIT_LOCAL_MODELS | Comma-separated additional installed tags allowed for Arena selection |
| AGENTPERMIT_HOSTED_MISSIONS | Explicit opt-in list of openai, claude and/or gemini. Each also needs its server-only model and API key settings. Defaults to disabled. |
| AGENTPERMIT_DEMO_HOST | One exact hostname accepted by the public demonstration entry point |

For a local preview of the restricted profile use `python -m uvicorn app.public_demo:app --host 127.0.0.1 --port 8081 --workers 1`. The app creates a temporary directory for each lifespan. Its research-only login allows the four fixed Explore cases. Each case uses a separate in-memory action fixture. The profile excludes workspace actions, reviewer controls, logs, governance, model-provider execution and the local OpenAPI schema. The public console link explains how to use the local workspace.

For later hosting, package a clean app, built frontend and only the trusted synthetic ML bundle. Use the public entry point in a dedicated account/container with a temporary filesystem, TLS termination and a fixed validated host. Keep provider secrets and the Ollama runtime off that host. Never tunnel the unrestricted local development server, copy the exhibition database, or publish the developer environment. The manual Cloudflare frontend preview provides visual review only.

## Threat model and remaining work

The browser, SDK, model replies and tool arguments are untrusted. The server authenticates and resolves scopes; the SQLite writer serializes changes. Native model functions accept only the finite fictional tool/resource vocabulary and receive a sanitized observation after execution. The model cannot authorize its own proposal. External adapters use fixed vendor HTTPS origins, bounded requests and explicit server configuration. Optional hosted integration tests use mock transports. Guard operates on a deliberate bounded text selection under temporary tab access. Its popup cannot make network connections.

The trusted base includes the OS operator, the Python process, model artifacts and database owner. A person with local filesystem access can modify the database, model or audit history. Current records are operational evidence, not tamper-evident forensic storage. An authenticated local reviewer is powerful; production identity proofing, protected reviewer credentials, managed rotation, immutable retention, distributed rate limits and operational recovery require separate work. The deliberately public demo passwords are not production authentication. The experimental labeling and timing evidence applies to fictional workloads on this machine.

A public hosting provider, TLS/domain configuration, abuse/load tests, accessibility walkthrough on a physical device and recurring cost validation remain deployment work. No public backend deployment was performed in this phase.
