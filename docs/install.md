# Install AgentPermit AI

## First Windows installation

1. Install 64-bit Python 3.14 with the Windows Python launcher. The reference laptop ran Windows on an Intel i5-6300U with approximately 4 GB usable RAM. This is a tested configuration, not a measured minimum.
2. Download the Windows ZIP and SHA256SUMS.txt from the approved release. In PowerShell use `Get-FileHash .\AgentPermit-AI-2.0.3-Windows.zip` and compare the digest. Extract the ZIP into a new writable folder.
3. Open **Setup-AgentPermit.cmd**. Allow internet access for pip to install the pinned Python packages. If setup exits, run it from a terminal to read the error. The compiled website is included.
4. Open **Start-AgentPermit.cmd**. Visit http://127.0.0.1:8000. Enter the workspace as the research operator. The fictional local password is prefilled. Use the reviewer identity to adjudicate a hold. These demonstration identities belong on loopback only.
5. The launcher prints the process ID and stop command. Stop that process tree before changing installations. Opening the launcher again reuses a compatible running gateway. Keep one installation active at a time.

A new installation creates instance/exhibition.sqlite on startup. Setup checks the frozen model and dataset; a conflicting file produces an error. Install into a new folder for a fresh workspace. To uninstall, stop the gateway, remove Guard via Chrome Extensions and remove the extracted application folder after backing up any wanted workspace records. Ollama has its own runtime and model storage.

## Developer checkout

After accepting your invitation to the private repository, clone the team branch. The compiled website and Guard ZIP are tracked. Setup verifies and prepares the frozen model. For a rehearsal you can go straight from setup to the launcher. The npm and pytest commands below are for development.

```powershell
git clone --branch publication/2.0.3 https://github.com/Muhammad-Qas/AgentPermit-AI.git
cd AgentPermit-AI
.\Setup-AgentPermit.cmd
npm.cmd --prefix web ci
npm.cmd --prefix web run build
.\.venv\Scripts\python.exe -m pytest -q
.\Start-AgentPermit.cmd
```

Use Node 24 and npm when editing the strict TypeScript console. Linux and macOS installations have not been verified. The Python server is portable in design; the Windows launchers and browser-test defaults are platform-specific.

## Install and pair Guard

Extract agentpermit-guard.zip. Open chrome://extensions, switch on Developer mode, choose **Load unpacked**, and select the folder directly containing manifest.json. Pin AgentPermit Guard using Chrome’s extensions menu. Start the local gateway, sign into the workspace, open Browser Guard and create a connection code. In the popup open the security center, paste the code and grant loopback access. Keep one center open to see current counts.

On the signed-in ChatGPT site, type the fictional draft `Guard test lab@example.test`, click in the composer, then select **Scan current prompt**. The presenter verified the Email address warning, masked copy and unchanged unsent draft. Gemini and Claude have synthetic composer coverage. Site layouts may change. For **Scan selected text**, highlight ordinary page text outside input fields. For **Paste and inspect**, paste a fictional passage, inspect the masked preview, then explicitly copy it. Text inspection is local. Native chatbot connector operations remain outside the gateway.

## Optional local model

Install Ollama and start its local service. In a terminal run `ollama pull functiongemma:270m`, then `ollama list`. If the service is stopped, run `ollama serve` in another terminal. Run the Arena with the local provider selected. CPU inference can be slow. Archived trials and the labeled simulation remain available without the download. No API key is needed.

## Troubleshooting

- **Port 8000 occupied** — stop the previous gateway with its printed command, or close the identified conflicting service before retrying.
- **Missing model or evidence** — rerun setup from a complete extraction. Avoid retraining to repair a release.
- **Expired Guard access** — create a new code while signed in. A code lasts ten minutes, is single-use and binds subsequent access to the parent session lifetime.
- **Missing compiler or wheels** — confirm 64-bit Python 3.14 and an accessible package index. Node is required only for frontend development.
