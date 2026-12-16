# AgentPermit AI | Team demonstration guide

For the AI and Information Security labs with Miss Purva Fatima and Miss Jheel. The five assignments below are presentation and practice responsibilities. When asked about contributions, describe what you personally implemented, tested or demonstrated.

## What did we build?

Imagine a research assistant has permission to read a project brief. Does that give it permission to email the brief outside the team? AgentPermit lets the developer put a checkpoint in front of the assistant’s tools. That checkpoint checks who is asking, which resource they want, and what they want to do. An allowed action can run. A forbidden action stops. An unusual action that would normally be allowed can wait for a person.

The gateway protects tools that a developer connects to it. A request from our Python client goes through the same checks as a mission in the workspace. The Chrome extension can show the resulting decisions and help a person review text before sharing it. Native ChatGPT, Claude, Gemini, Drive and Gmail connector activity is outside that gateway.

## Get a working Windows copy

1. Ask Qas for repository access and accept the GitHub invitation. Install Git for Windows if you want to clone. Install 64-bit Python 3.14 with the Windows Python launcher. In PowerShell, run `py -3.14 --version`.
2. After Qas confirms the team branch is pushed, open PowerShell in the folder where you keep projects. Run these commands one line at a time.

   ```powershell
   git clone --branch publication/2.0.3 https://github.com/Muhammad-Qas/AgentPermit-AI.git
   cd AgentPermit-AI
   git rev-parse --short HEAD
   ```

   Compare the last command's result with the commit Qas sends. Use the developer steps in [the install guide](install.md) for this checkout, including the frontend build if needed. If you already have a clone with work in progress, clone into a new folder for practice.
3. For the easiest rehearsal, use the **Windows application ZIP** from the team release or from Qas. Extract it into a fresh folder. Double-click **Setup-AgentPermit.cmd**, wait for the setup-complete message, then double-click **Start-AgentPermit.cmd**. Each person opens http://127.0.0.1:8000 on their own laptop. Initial package installation needs internet. The core demo can run without a paid API key or an Ollama model.
4. Open the workspace and use its fictional demo identities. Prepare the **Research operator** in the normal Chrome profile. In a separate profile or private window, prepare the **Security reviewer** for the same project. Both should use the same local server.
5. For Guard, extract the separate **agentpermit-guard.zip**. In Chrome open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`. In the signed-in research workspace, open **Browser Guard**, generate a code, and pair the extension. Use the same normal Chrome profile for the extension demo.
6. Each member should run one action personally. Agree on one laptop for the joint demo. Requests made on different laptops go to different local databases.

## Present one continuous story | About six minutes

### 1. Muhammad Qas | The problem and the behavioral AI | 60 seconds

**Say** “An assistant can be allowed to read one brief. If it suddenly reads several briefs in a fraction of a second, we might want a person to check why. Our project checks both permission and recent behavior.”

**Show** the homepage and the model evidence view. Point to the review threshold of 0.53. Explain that the Random Forest uses signals such as request frequency, recent access volume, and time between requests. Point to a real score when Ajwaad runs the burst. A score above the threshold is a reason to review. It is not proof of wrongdoing.

**If Miss asks where the AI is:** “We trained the behavior model on synthetic requests. In our experiment it held 36 of 60 suspicious but permitted requests. It missed 24. We also evaluated a separate local language model in the Arena.”

**Hand over** “Ajwaad will now show a rule that the behavior model cannot override.”

### 2. Muhammad Ajwaad | Permissions and gateway | 75 seconds

**Do** In Mission Control, choose **Read a project brief** and run it. Open the receipt. Then choose **Read another team's brief** or **Request an external export**. Run it and show the reason. Use the actual results shown. Previous activity can affect eligible requests, so rehearse the normal read first.

**Say** “The research agent may read its own brief. Here the receipt says the tool ran. For the forbidden request, the permission check stopped the action. The behavior score says ‘Skipped’ because the rule already decided the outcome.”

**Do next** Run **Run a burst of reads**. If a fresh pending review appears, hand it straight to Suman. Counts, scores and the exact item held can vary. Never describe an expired or previously saved item as a new hold.

**If Miss asks whether a high AI confidence can allow a forbidden export:** “No. The permission decision comes before model scoring.”

### 3. Suman Ayaz | Human approval and audit | 60 seconds

**Do** Use the reviewer window. Open the review queue, select the fresh **PENDING** request, and match its resource or request ID to Ajwaad’s receipt. Enter a reason, such as “Approved for the fictional classroom review.” Choose **Approve once**. Show the resolution and its recorded execution outcome. If the request has expired, ask Ajwaad to generate a fresh one.

**Say** “The agent was allowed to request the document, but the tool waited because the activity looked unusual. I can approve this one request. The gateway checks permission again and records what happened.”

**If Miss asks whether you can approve a hard block:** “Only a held request enters this queue. A reviewer cannot approve a forbidden action here.”

### 4. Dujana Saeed | Model Arena | 60 seconds

**Do** Open the saved Arena comparison and expand a mission trace. Point to a proposed tool call and the gateway’s response. Say explicitly that you are displaying a recorded run. Live local inference is optional for this walkthrough.

**Say** “We gave both planners the same five fictional missions twice. FunctionGemma ran locally through Ollama. The comparison planner followed scripted rules. Both completed two of ten trials. The gateway blocked both unauthorized actions from FunctionGemma and all six from the scripted planner.”

**If Miss asks why a weak completion result matters:** “Finishing a task and enforcing a permission rule are different outcomes. The trace lets us inspect each one.”

### 5. Muhammad Faizan Khan | Browser Guard | 60 seconds

**Do** Open Guard's paired command center and point to one decision from this rehearsal. Then open **Paste and inspect**, enter the fictional text below, inspect it and show the masked preview.

```text
Guard test lab@example.test
```

Expected preview for the verified example: `Guard test [REDACTED]`. On a supported signed-in ChatGPT tab, the same text can be typed into an unsent draft and inspected using **Scan current prompt**. Leave it unsent.

**Say** “This extension has two jobs. It shows actions our gateway has checked, and it lets me inspect text before I share it. Here it spotted an email address and prepared a masked copy. I choose what to share.”

**If Miss asks whether it monitors her Google Drive:** “The extension can inspect the visible text I choose. A Drive tool action appears in the feed only if an agent sends that action through our gateway.”

### Qas closes | 15 seconds

“In one demonstration we saw an allowed read, a forbidden request and a permitted action held for a person. The receipts tell us which checks happened and whether the tool actually ran.”

## Two-minute rehearsal check

- Qas checks the server, opens the evidence view, and confirms a visible threshold.
- Ajwaad verifies that the forbidden request shows **BLOCK**, scoring skipped, and no execution.
- Suman verifies access to the matching pending item in a second browser session.
- Dujana opens the saved comparison before class. If unavailable on a fresh install, use the recorded Arena evidence from the repository and identify it as recorded.
- Faizan tests the example email and opens the paired feed. If pairing expires, generate a new code. Paste mode remains available for the local text demonstration.
- Everyone reports their own result, one limitation and one question they can answer. Qas keeps the recorded gateway demo available in the README for a clearly labeled playback if needed.
