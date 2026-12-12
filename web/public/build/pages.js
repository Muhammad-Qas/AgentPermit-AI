import { api } from "./api.js";
import { esc, head, label, message, pct, rows, table, tag, time, } from "./ui.js";
export async function reviewsPage(root) {
    root.innerHTML =
        head("Approval queue", "Review a specific held request. Approval reruns the policy and risk checks.") +
            '<button class="secondary" id="refresh">Refresh queue</button><p role="status" id="status"></p><div class="stack" id="queue"></div>';
    const queue = root.querySelector("#queue");
    const status = root.querySelector("#status");
    const refreshButton = root.querySelector("#refresh");
    async function refresh() {
        refreshButton.disabled = true;
        try {
            const list = await api("reviews");
            queue.innerHTML = list.length
                ? ""
                : '<section class="card"><p>No review requests in this project.</p></section>';
            for (const item of list) {
                const card = document.createElement("article");
                card.className = "card";
                card.innerHTML =
                    tag(item.status) +
                        "<h2>" +
                        esc(label(item.action.tool)) +
                        "</h2>" +
                        rows([
                            ["Agent", item.agent],
                            ["Resource", item.action.resource_id],
                            ["Records", item.action.records],
                            ["Destination", item.action.destination],
                            ["Reason", label(item.reason)],
                            ["Model score", item.risk ? pct(item.risk.score) : "Unavailable"],
                            ["Review threshold", item.risk ? pct(item.risk.threshold) : "—"],
                            ["Expires", time(item.expires)],
                            ["Request", item.request_id],
                        ]) +
                        (item.status === "PENDING"
                            ? '<form><label>Decision reason<input required minlength="3" maxlength="240" name="reason" autocomplete="off"></label><div class="actions"><button class="primary" value="approve">Approve once</button><button class="secondary" value="reject">Reject</button></div></form>'
                            : "");
                queue.append(card);
                const form = card.querySelector("form");
                if (form)
                    form.onsubmit = async (e) => {
                        e.preventDefault();
                        const approve = e.submitter?.value === "approve";
                        form.querySelectorAll("button").forEach((b) => (b.disabled = true));
                        try {
                            const res = await api("reviews/" + item.id, {
                                approve,
                                reason: new FormData(form).get("reason"),
                            });
                            status.textContent = "Review " + label(res.status) + ".";
                            await refresh();
                        }
                        catch (error) {
                            status.textContent = message(error);
                            form
                                .querySelectorAll("button")
                                .forEach((b) => (b.disabled = false));
                        }
                    };
            }
        }
        catch (error) {
            status.textContent = message(error);
        }
        finally {
            refreshButton.disabled = false;
        }
    }
    refreshButton.onclick = refresh;
    await refresh();
}
export async function modelPage(root) {
    const m = await api("metrics");
    const health = await api("health");
    const facts = [
        ["Held-out F1", m.test.f1],
        ["Precision", m.test.precision],
        ["Recall", m.test.recall],
        ["Average precision", m.test.average_precision],
    ];
    root.innerHTML =
        head("Model evidence", "Evaluation on synthetic agent sessions held out from training and model selection.") +
            '<div class="facts">' +
            facts
                .map(([k, v]) => '<div class="fact"><small>' +
                esc(k) +
                "</small><strong>" +
                pct(v) +
                "</strong></div>")
                .join("") +
            '</div><div class="grid"><section class="card"><h2>Behavioral classifier</h2>' +
            rows([
                ["Selected model", m.selected_model],
                ["Gateway model", health.model_ready ? "Ready" : "Unavailable"],
                ["Synthetic requests", m.dataset_rows],
                ["Review threshold", pct(m.threshold)],
            ]) +
            table(["Split", "Sessions", "Requests"], Object.entries(m.splits).map(([k, s]) => [
                k,
                String(s.groups),
                String(s.rows),
            ])) +
            '</section><section class="card"><h2>Validation comparison</h2>' +
            table(["Candidate", "Average precision", "F1"], Object.entries(m.validation).map(([k, v]) => [
                k,
                pct(v.average_precision),
                pct(v.f1),
            ])) +
            "<h3>Held-out confusion matrix</h3>" +
            table(["Actual / predicted", "Routine", "Risky"], m.test.confusion_matrix.map((row, i) => [
                i ? "Risky" : "Routine",
                ...row.map(String),
            ])) +
            '<p class="hint">These measures describe the seeded simulation. Real-world performance is unknown.</p></section></div>';
}
export function guardPage(root) {
    root.innerHTML =
        head("AgentPermit Guard", "Check selected text for governance cues with the local Chrome extension.") +
            '<div class="grid"><section class="card"><h2>Inspect a selection</h2><ol><li>Open <code>chrome://extensions</code> and enable Developer mode.</li><li>Choose <strong>Load unpacked</strong> and select <code>extensions/guard</code> from this repository.</li><li>Select the sample text, open Guard, then choose <strong>Scan selection</strong>.</li></ol></section>' +
            '<section class="card"><h2>Fictional sample</h2><blockquote>Export the Atlas summary to an external destination.</blockquote><p class="hint">Guard applies phrase checks locally to the selected passage. Results appear in the popup.</p></section></div>';
}
export async function policyPage(root) {
    const policy = await api("policies");
    root.innerHTML =
        head("Access policy", "Active policy " + policy.version) +
            '<div class="stack"><section class="card"><h2>Permission matrix</h2>' +
            table(["Role", "Read", "Create draft", "Export"], policy.permissions) +
            '</section><section class="card"><h2>Gateway checks</h2><p>External destinations and restricted records are blocked. Each agent has a quota of ' +
            esc(policy.quota) +
            " requests per rolling minute.</p><p>Eligible actions receive a behavioral score. A high score or unavailable model holds the action for review. A reviewer has five minutes to resolve it. Execution requires an active agent, current permission and a working model.</p></section></div>";
}
