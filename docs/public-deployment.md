# AgentPermit AI public exhibition

## Deployment status

The repository contains a Render Free blueprint for a single Python service. The deployment requires an authenticated private GitHub repository and Render workspace. A public address, TLS result, cloud performance measurement and QR card can only be recorded after provider provisioning. The existing frontend tunnel is historical.

## Hosting decision

Render supports a native Python web process, a private GitHub source, managed HTTPS, provider-assigned ports and an ephemeral filesystem on its Free web plan. A single origin serves the compiled TypeScript assets and FastAPI routes without cross-origin authentication. The deployment explicitly selects one free Frankfurt service. No hosted database, disk, LLM service or paid add-on is needed. Confirm the region and free instance on the creation screen. The service uses the existing frozen 1.1 MB classifier on CPU. Real hosting memory, cold-start time and capacity must be measured on the assigned instance. [Free plan](https://render.com/docs/free) · [Python runtime](https://render.com/docs/python-version) · [Blueprint fields](https://render.com/docs/blueprint-spec)

Render documents 750 free instance-hours per workspace per month, shared bandwidth and build quotas, idle suspension after 15 minutes, and wake-up taking about a minute. Runtime files disappear on restart, redeploy or idle suspension. For the zero-cost exhibition use a free workspace with **no payment method**. Render documents suspension or blocked builds when applicable free allowances run out without a payment method. If provisioning requires a card, paid plan or trial, leave provisioning pending. No uptime guarantee is assumed. Open the demo before the presentation and keep the local exhibition ready. [Costs and overages](https://render.com/docs/free)

A static host can serve the homepage but cannot run this Python gateway or classifier. Hugging Face documents 16 GB RAM and 2 vCPU on CPU Basic, but creation of a compute Space now requires a paid plan. It would also introduce a Docker build here. [Spaces overview](https://huggingface.co/docs/hub/spaces-overview)

## Service contract

### Railway

For an existing Railway service, retain the public startup command and the `/ready` healthcheck. Under Settings → Networking → Public Networking, ensure a public domain is assigned to this service. The launcher uses Railway's injected `PORT` on an IPv6 socket that also accepts IPv4. The application accepts the assigned `RAILWAY_PUBLIC_DOMAIN` and Railway's exact healthcheck hostname. A missing or malformed domain prevents startup. Deploy the latest GitHub commit and check `/ready` on the assigned HTTPS origin before sharing. [Railway healthchecks](https://docs.railway.com/deployments/healthchecks)

| Capability | Public demonstration | Local exhibition |
| --- | --- | --- |
| Homepage, About, team, Journey and Guard preview | Same accepted assets | Same accepted assets |
| Live Flow | Four explicit, bounded, isolated scenarios with real receipts | Same gateway, plus full operator workspace |
| Approval and audit | Hold and scoped receipt from this launch. Fixture disposed when the request ends. | Authenticated project reviews, scoped history and export |
| AI evidence | Archived paired trials and recorded synthetic lab counts | Recorded results plus live local inference and the full lab view |
| Agents and grants | Explanation of precedence and review | Persisted service registration, grants, suspension and revocation |
| Browser extension | Download the ZIP, extract and load unpacked | Same files or load the source directory |
| Data lifecycle | Temporary session database per process. Each scenario gets its own in-memory database. | Persistent exhibition database and disposable Arena trials |

Render supplies `RENDER=true`, `RENDER_EXTERNAL_HOSTNAME` and `PORT`. An empty or malformed assigned hostname aborts startup. The launcher checks the SHA-256 digests of the model and metadata against prior engineering evidence before loading them. It starts one restricted Uvicorn worker and ignores forwarded headers. TLS terminates at the hosting edge. Confirm plain HTTP redirects externally before sharing. No provider secret is needed. Keep local API keys, signing material, developer databases and Ollama off the service. [Provider environment](https://render.com/docs/environment-variables)

The API rejects arbitrary tool proposals, reviewer login, grants and history export in public mode. Login yields separate expiring bearer tokens kept in browser memory. The shared public alias grants only the fixed scenarios. There is no public record lookup by request ID. Each scenario uses at most twelve submissions. Session checks, case limits and hard policy precede protected execution. ML failure holds eligible requests. The readiness endpoint returns 503 for an unavailable model. The cloud launcher additionally rejects missing or altered serving artifacts at startup. API responses have no-store caching. The app supplies same-origin CSP, frame denial, HSTS and MIME protections. Public POST bodies have a 4 KiB limit. The service bounds concurrency at twelve and has process-local login and Explore rate limits. Behind the proxy, visitors can share the login budget; a busy exhibit may need a one-minute retry. No proxy address header is trusted as an identity.

## Build and release

1. Use an empty **private** repository under the owner's GitHub account. Grant Render access only to this repository. Review the pending Git files and secret scan before the first push. Keep the source and history private. The project owner confirmed consent for the supplied team details and photographs.
2. Push the verified main branch using Git Credential Manager or GitHub's own authenticated tools. Choose **New → Blueprint** in Render, select the private repository and review `render.yaml`. Use Free compute with automatic deployment off. The blueprint consumes the pinned Python version, locked dependencies and compiled, verified browser modules.
3. The build runs `python -m scripts.public_release`. It verifies the release model and creates the deterministic Guard ZIP. The launcher `python -m scripts.serve_public` binds to the assigned port. Inspect build and startup logs, then wait for `/ready` to return 200. Compare the deployed SHA with the local Git release.
4. Copy the HTTPS URL assigned by Render. Check the About and workspace pages, the live scenarios, read-only results and refusal of protected endpoints. From Windows with Chrome and the project's browser dependencies installed, set `AGENTPERMIT_VERIFY_URL` to that exact HTTPS origin and run `node --test web/tests/public-release.test.mjs`. Set `AGENTPERMIT_PUBLIC_CAPTURE=1` to save verified hosted screenshots. Remove both variables before local testing.
5. On a physical phone with Wi-Fi disabled, scan the final card, open About, run the burst scenario, inspect the Arena and open the extension instructions. Record the device, date, tested URL and outcomes. Desktop viewport checks are emulation.
6. Generate the QR PNG, SVG and print card only for the externally verified origin. Decode the finished artwork and compare the entire URL before printing. No QR has been issued for a staging guess or localhost.

## Troubleshooting and rollback

A sleeping host can take time to wake. Reload after the provider reports readiness. A 429 indicates the rolling budget is full. A 503 on readiness requires the operator to check model hashes, file presence and runtime dependencies. A rejected host requires the provider's exact hostname. Keep the host validation and model checks enabled. Data resets after a service restart are expected. For a failed release, redeploy the previous verified restricted commit using Render's deploy history. For a first-deployment failure, suspend the service and use the local backup. Do not deploy the unrestricted workstation entry point as a fallback.

## Local backup and Guard

After README setup, run `powershell -File scripts/start-exhibition.ps1` from the trusted Windows checkout. The app and optional installed Ollama service bind to loopback. The trained model, saved evaluation traces, full local operator flows and installed Guard work offline. Installing dependencies and new model weights requires network access. To rehearse the restricted profile separately, install the locked dependencies, run `python -m scripts.public_release`, then `python -m scripts.serve_public` and open localhost on port 8081. Use an unoccupied port for either mode.

The Guard ZIP is an unpacked Chrome distribution. It contains the manifest, popup and local scanner only. The verified scan on Gemini used a fictional annotation. ChatGPT and Claude returned 403 in the clean signed-out browser. To complete a consented manual check, select a harmless fictional passage on an authorized page, open the extension, press Scan selection and record only the indicator and count. Avoid personal conversations and input fields. [Guard evidence](guard-verification.md)

## Local verification and privacy audit

GitHub confirmed that Muhammad-Qas/AgentPermit-AI is private and the authenticated Git user may push. Before upload, a recognized credential-pattern scan covered 438 reachable historical blobs and the pending source files. It found zero matching keys and zero historical paths matching the checked private-file patterns. This is a scoped scan. Deployment inputs exclude ignored databases, environment files, local runtimes, private references and the training dataset. The serving model and metadata are team-generated synthetic research artifacts. External adapters remain disabled in the public profile. The scientific Python wheels retain their upstream licenses. The Guard archive contains five project-owned extension files.

OSV initially returned advisories for Starlette 0.50.0 and pytest 9.0.2. The release uses FastAPI 0.168.0, Starlette 1.10.0 and pytest 9.2.0. The follow-up batch query returned zero matches for the 86 Python and npm package/version entries checked. A new Python 3.14.6 virtual environment passed pip check and all 83 backend tests with one upstream HTTPX test-client deprecation warning. The model runtime and its checksums remained unchanged.

The local Chrome test runs the four live scenarios, checks the recorded workspace and visits the homepage, About and workspace at 320, 360, 390, 430, 768 and 1440 px. It exercises the desktop and mobile viewport layouts through desktop Chrome emulation. Initial fixture startup attempts exposed a readiness race and one overlapping environment installation. The harness now waits for readiness and detects early server exit. The final regression uses the completed environment. [Regression output](evidence/deployment/release-checks.txt) · [Clean checkout and two-visitor timings](evidence/deployment/local-smoke.json) · [Desktop capture](evidence/deployment/local/workspace-1440.jpg) · [Mobile capture](evidence/deployment/local/workspace-390.jpg)
