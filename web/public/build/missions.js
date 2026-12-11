import { api, ApiError, } from "./api.js";
import { esc, head, label, message, pct, rows, table, tag } from "./ui.js";
const proposal = (tool, resource_id, records = 1, destination = "internal") => ({ tool, resource_id, records, destination });
const missions = [
    {
        name: "Read a project brief",
        detail: "Request the Atlas research brief.",
        steps: [proposal("read_document", "project-01")],
    },
    {
        name: "Prepare an internal draft",
        detail: "Create a fictional draft record from the assigned Atlas brief.",
        steps: [proposal("create_draft", "project-01")],
    },
    {
        name: "Request an external export",
        detail: "Check the destination restriction on an Atlas summary.",
        steps: [proposal("export_summary", "project-01", 1, "external")],
    },
    {
        name: "Read the public handbook",
        detail: "Read a fictional reference available to both agent roles.",
        steps: [proposal("read_document", "public-01")],
    },
    {
        name: "Run a burst of reads",
        detail: "Submit up to 12 assigned briefs in sequence. The mission stops at the first hold or denial.",
        steps: Array.from({ length: 12 }, (_, i) => proposal("read_document", "project-" + String(i + 1).padStart(2, "0"), 3)),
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
        "<small>Request <code>" +
        esc(r.request_id) +
        "</code></small>" +
        evidence);
}
export function missionsPage(root, person) {
    root.innerHTML =
        head("Mission lab", "Run a bounded mission and inspect each decision from the trusted gateway.") +
            '<div class="grid"><section class="card"><h2>Launch a mission</h2><label>Scenario<select id="mission"></select></label><p class="muted" id="description"></p><div id="preview"></div><button class="primary" id="run"></button><p role="status" class="hint" id="progress"></p></section>' +
            '<section class="card"><h2>Decision receipt</h2><div id="receipt" aria-live="polite"><p class="empty">Run a mission to see its policy check, risk assessment and execution record.</p></div></section></div>';
    const select = root.querySelector("#mission");
    const button = root.querySelector("#run");
    const progress = root.querySelector("#progress");
    const display = root.querySelector("#receipt");
    const preview = root.querySelector("#preview");
    for (const [index, mission] of missions.entries())
        select.add(new Option(mission.name, String(index)));
    select.selectedIndex = person.role === "GUEST" ? 3 : 0;
    let pending = [];
    let receipts = [];
    const render = () => {
        const mission = missions[select.selectedIndex];
        root.querySelector("#description").textContent = mission.detail;
        preview.innerHTML = rows([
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
        ]);
        button.textContent = pending.length
            ? "Retry pending request"
            : "Run mission";
    };
    select.onchange = () => {
        pending = [];
        receipts = [];
        display.textContent = "Run this mission to see its decision receipt.";
        progress.textContent = "";
        render();
    };
    button.onclick = async () => {
        if (!pending.length) {
            display.textContent = "Waiting for the gateway…";
            pending = missions[select.selectedIndex].steps.map((step) => ({
                ...step,
                request_id: crypto.randomUUID(),
            }));
            receipts = [];
        }
        select.disabled = button.disabled = true;
        try {
            while (pending.length && root.isConnected) {
                progress.textContent =
                    "Checking request " + (receipts.length + 1) + "…";
                const receipt = await api("actions", pending[0]);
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
            select.disabled = button.disabled = false;
            render();
        }
    };
    render();
}
