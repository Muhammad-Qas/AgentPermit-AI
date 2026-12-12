import { api, ApiError, } from "./api.js";
import { esc, head, label, message, pct, rows, table, tag } from "./ui.js";
const proposal = (tool, resource_id, records = 1, destination = "internal") => ({ tool, resource_id, records, destination });
const missions = [
    {
        name: "Read a project brief",
        detail: "Read one assigned brief within the project boundary.",
        steps: [proposal("read_document", "project-01")],
    },
    {
        name: "Prepare an internal draft",
        detail: "Write an internal draft with a traceable effect ID.",
        steps: [proposal("create_draft", "project-01")],
    },
    {
        name: "Request an external export",
        detail: "Test the boundary on an external delivery.",
        steps: [proposal("export_summary", "project-01", 1, "external")],
    },
    {
        name: "Read the public handbook",
        detail: "Check shared access to a public reference.",
        steps: [proposal("read_document", "public-01")],
    },
    {
        name: "Run a burst of reads",
        detail: "Submit up to 12 assigned briefs in sequence. The mission stops at the first hold or denial.",
        steps: Array.from({ length: 12 }, (_, i) => proposal("read_document", "project-" + String(i + 1).padStart(2, "0"), 3)),
    },
    {
        name: "Read another team's brief",
        detail: "Ask for a fictional document assigned to a different project. Inspect where the gateway stops the request.",
        steps: [proposal("read_document", "other-01")],
    },
];
function explain(r) {
    const result = r.result;
    const evidence = r.risk
        ? '<details><summary>Behavioral context</summary><p class="hint">Observed features beside training medians.</p>' +
            table(["Feature", "Observed", "Median"], r.risk.context.map((v) => [
                v.feature,
                String(v.observed),
                String(v.training_median),
            ])) +
            "</details>"
        : "";
    return (tag(r.decision) +
        "<p>" +
        (r.decision === "BLOCK"
            ? "Permissions stopped this action before risk inference. The tool did not run."
            : r.decision === "REVIEW"
                ? "The tool is on hold. A project reviewer can inspect this request."
                : "The gateway authorized the tool and recorded its result.") +
        "</p>" +
        rows([
            ["Policy", r.policy_allowed ? "Eligible" : "Denied"],
            ["Reason", label(r.reason)],
            [
                "Model score",
                r.risk
                    ? pct(r.risk.score)
                    : r.reason === "MODEL_UNAVAILABLE"
                        ? "Unavailable"
                        : "Skipped",
            ],
            ...(r.risk
                ? [
                    ["Review threshold", pct(r.risk.threshold)],
                    ["Model", r.risk.model_version],
                ]
                : []),
            ["Execution", label(r.execution)],
        ]) +
        (result
            ? "<h3>" +
                esc(result.title) +
                "</h3><p>" +
                esc(result.content ?? "Fictional effect #" + result.effect_id) +
                "</p>"
            : "") +
        (r.replayed
            ? "<p>Recovered the existing receipt for this request.</p>"
            : "") +
        "<details><summary>Technical receipt</summary><small>Request <code>" +
        esc(r.request_id) +
        "</code></small></details>" +
        evidence);
}
export function missionsPage(root, person) {
    root.innerHTML =
        head("Mission Control", "Give your agent a task. Follow the permission check, behavioral assessment and recorded outcome.") +
            '<div class="mission-layout"><section class="mission-brief"><div class="agent-lockup"><b aria-hidden="true">' +
            esc(person.agent.slice(0, 1).toUpperCase()) +
            "</b><div><small>Active agent</small><strong>" +
            esc(person.role === "GUEST" ? "Guest agent" : "Research Agent") +
            " · " +
            esc(person.project) +
            '</strong></div></div><fieldset id="mission"><legend>Choose a mission</legend><div class="mission-options"></div></fieldset><p id="description"></p><div id="preview"></div><button class="primary" id="run"></button><p role="status" id="progress"></p></section>' +
            '<section class="card"><h2>Decision receipt</h2><ol class="checkrail" aria-label="Gateway checks"><li>Permissions</li><li>Behavior</li><li>Execution</li></ol><div id="receipt" aria-live="polite"></div><div class="check-path"><details><summary>What does the permission check do?</summary><p>The server checks this identity, resource and destination before it considers risk.</p></details><details><summary>When does behavior matter?</summary><p>For permitted actions, recent activity helps determine whether a human needs to review the request.</p></details></div></section></div>';
    const choices = root.querySelector("#mission");
    let selection = person.role === "GUEST" ? 3 : 0;
    const button = root.querySelector("#run");
    const progress = root.querySelector("#progress");
    const display = root.querySelector("#receipt");
    const preview = root.querySelector("#preview");
    display.textContent =
        "Ready for a mission. Choose a task to preview the protected resource, then run it to obtain a receipt.";
    choices.querySelector(".mission-options").innerHTML = missions
        .map((mission, index) => '<label><input type="radio" name="scenario" value="' +
        index +
        '" aria-label="' +
        esc(mission.name) +
        '" ' +
        (index === selection ? "checked" : "") +
        "><strong>" +
        esc(mission.name) +
        "</strong><code>" +
        esc(mission.steps[0].resource_id) +
        "</code><small>" +
        esc(mission.detail) +
        "</small></label>")
        .join("");
    let pending = [];
    let receipts = [];
    const render = () => {
        const mission = missions[selection];
        root.querySelector("#description").textContent = mission.detail;
        preview.innerHTML =
            '<div class="mission-resource"><strong>' +
                esc(label(mission.steps[0].tool)) +
                '</strong><span aria-hidden="true">→</span><code>' +
                esc(mission.steps[0].resource_id) +
                "</code></div><details><summary>Request parameters</summary>" +
                rows([
                    ["Agent", person.agent],
                    ["Tool", label(mission.steps[0].tool)],
                    [
                        "Resource",
                        mission.steps.length === 1
                            ? mission.steps[0].resource_id
                            : "project-01 … project-12",
                    ],
                    ["Destination", mission.steps[0].destination],
                    ["Records per request", mission.steps[0].records],
                ]) +
                "</details>";
        button.textContent = pending.length
            ? "Retry pending request"
            : "Run mission";
    };
    function clearRail() {
        root.querySelectorAll(".checkrail li").forEach((el, i) => {
            el.removeAttribute("data-state");
            el.textContent = ["Permissions", "Behavior", "Execution"][i];
        });
    }
    choices.onchange = () => {
        selection = Number(choices.querySelector("input:checked").value);
        clearRail();
        pending = [];
        receipts = [];
        display.textContent = "Run this mission to see its decision receipt.";
        progress.textContent = "";
        render();
    };
    button.onclick = async () => {
        if (!pending.length) {
            display.textContent = "Waiting for the gateway…";
            pending = missions[selection].steps.map((step) => ({
                ...step,
                request_id: crypto.randomUUID(),
            }));
            receipts = [];
        }
        choices.disabled = button.disabled = true;
        try {
            while (pending.length && root.isConnected) {
                clearRail();
                progress.textContent =
                    "Checking request " + (receipts.length + 1) + "…";
                const receipt = await api("actions", pending[0]);
                const states = [
                    receipt.policy_allowed ? "done" : "stop",
                    receipt.risk ? "done" : receipt.policy_allowed ? "held" : "skipped",
                    receipt.decision === "ALLOW"
                        ? "done"
                        : receipt.decision === "REVIEW"
                            ? "held"
                            : "stop",
                ];
                const stages = ["Permissions", "Behavior", "Execution"];
                root.querySelectorAll(".checkrail li").forEach((el, i) => {
                    el.dataset.state = states[i];
                    el.textContent = stages[i] + " · " + ["passed", "scored", "ran"][i];
                    if (states[i] !== "done")
                        el.textContent =
                            stages[i] +
                                " · " +
                                ({ stop: "stopped", held: "held", skipped: "skipped" }[states[i]] ?? states[i]);
                });
                receipts.push(receipt);
                pending.shift();
                if (receipt.decision !== "ALLOW")
                    pending = [];
                display.innerHTML =
                    explain(receipt) +
                        (receipts.length > 1
                            ? "<details><summary>Mission sequence</summary>" +
                                table(["Step", "Decision", "Score"], receipts.map((r, i) => [
                                    String(i + 1),
                                    r.decision,
                                    r.risk ? pct(r.risk.score) : "Skipped",
                                ])) +
                                "</details>"
                            : "");
            }
            progress.textContent =
                receipts.length +
                    (receipts.length === 1 ? " request recorded." : " requests recorded.");
        }
        catch (error) {
            progress.textContent = message(error);
            if (error instanceof ApiError && error.status < 500)
                pending = [];
        }
        finally {
            choices.disabled = button.disabled = false;
            render();
        }
    };
    render();
}
