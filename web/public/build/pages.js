import { guardPreview } from "./flow.js";
import { api } from "./api.js";
import { esc, head, label, message, pct, rows, table, tag, time, } from "./ui.js";
export async function reviewsPage(root) {
    root.innerHTML =
        head("Approval queue", "Review a specific held request. Approval reruns the policy and risk checks.") +
            '<div class="queue-controls"><label>Show requests<select id="review-filter"><option value="PENDING">Awaiting a decision</option><option value="all">All review records</option></select></label><button class="secondary" id="refresh">Refresh queue</button></div><p role="status" id="status"></p><div class="stack" id="queue"></div>';
    const queue = root.querySelector("#queue");
    const status = root.querySelector("#status");
    const refreshButton = root.querySelector("#refresh");
    const filter = root.querySelector("#review-filter");
    let reviews = [];
    function renderQueue() {
        const list = reviews.filter((r) => filter.value === "all" || r.status === filter.value);
        queue.innerHTML = list.length
            ? ""
            : '<section class="card"><div class="queue-empty"><h2>No matching reviews</h2><p>When the gateway holds an eligible request, its evidence and decision controls appear here.</p></div></section>';
        for (const item of list) {
            const card = document.createElement("article");
            card.className = "card review-card";
            card.innerHTML =
                tag(item.status) +
                    "<h2>" +
                    esc(label(item.action.tool)) +
                    "</h2><p><strong>" +
                    esc(item.agent) +
                    "</strong> requested " +
                    esc(item.action.records) +
                    " " +
                    (item.action.records === 1 ? "record" : "records") +
                    " from <code>" +
                    esc(item.action.resource_id) +
                    "</code> for " +
                    esc(item.action.destination) +
                    ' use.</p><div class="review-evidence">' +
                    rows([
                        ["Reason", label(item.reason)],
                        ["Model score", item.risk ? pct(item.risk.score) : "Unavailable"],
                        ["Review threshold", item.risk ? pct(item.risk.threshold) : "—"],
                        ["Execution", item.status === "APPROVED" && item.execution === "APPROVED" ? "Executed after approval" : label(item.execution)],
                        ["Expires", time(item.expires) + (item.status === "PENDING" ? " · " + Math.max(0, Math.ceil((item.expires - Date.now() / 1000) / 60)) + " min remaining" : "")],
                    ]) +
                    "</div><details><summary>Audit identifier</summary><code>" +
                    esc(item.request_id) +
                    "</code></details>" +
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
    filter.onchange = renderQueue;
    async function refresh() {
        refreshButton.disabled = true;
        try {
            reviews = await api("reviews");
            renderQueue();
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
export function guardPage(root) {
    root.innerHTML =
        head("AgentPermit Guard", "Follow the actions your agents submit to the gateway. Connect Guard to see which requests ran, stopped or need a reviewer.") +
            '<div class="guard-workspace"><section id="guard-preview" aria-label="Fictional selection preview"></section><section class="card"><h2>Use Guard in Chrome</h2><ol><li>Open <code>chrome://extensions</code> and enable Developer mode.</li><li>Choose <strong>Load unpacked</strong> and select <code>extensions/guard</code>.</li><li>Select a passage on a web page, open Guard, then choose <strong>Scan selection</strong>.</li></ol><details><summary>What can Guard read?</summary><p>Selection checks skip editable fields. On a supported chat site you can explicitly check the unsent draft. You can also paste up to 4,096 characters. Review any redactions before copying. The popup saves no scan history.</p></details></section></div>';
    const panel = document.createElement("section");
    panel.className = "card";
    panel.innerHTML = '<h2>Connect the security command center</h2><p><a href="/guard.zip">Download Guard for Chrome</a> and extract the ZIP. Open the installed extension and choose Command center. Exchange this single-use code within ten minutes. Guard remains connected until your workspace session ends and grants read-only access to your visible audit events, agent status and scoped grant metadata. Signing out ends access.</p><button class="primary" data-pair>Create connection code</button> <button data-copy disabled>Copy code</button> <button data-stop>Revoke connection</button><p><label>Private connection code <input readonly type="password" autocomplete="off"></label></p><p role="status"></p>';
    root.querySelector(".guard-workspace").before(panel);
    const field = panel.querySelector("input");
    const status = panel.querySelector('[role="status"]');
    const copy = panel.querySelector("[data-copy]");
    panel.onclick = async (event) => {
        const button = event.target;
        if (!(button instanceof HTMLButtonElement))
            return;
        if (button === copy) {
            try {
                await navigator.clipboard.writeText(field.value);
                status.textContent = "Code copied. Paste it into Guard on this laptop.";
            }
            catch {
                field.focus();
                field.select();
                status.textContent = "Clipboard unavailable. Copy the selected code manually.";
            }
            return;
        }
        copy.disabled = true;
        const pair = button.hasAttribute("data-pair");
        field.value = "";
        try {
            if (pair) {
                field.value = (await api("guard/pair", {})).code;
                copy.disabled = false;
                status.textContent = "Choose Copy code, then paste it into Guard.";
            }
            else {
                await api("guard/disconnect", {});
                status.textContent = "Connection revoked.";
            }
        }
        catch {
            status.textContent = "Unable to update connection. Check your workspace session.";
        }
    };
    guardPreview(root.querySelector("#guard-preview"), false);
}
export async function policyPage(root) {
    const policy = await api("policies");
    root.innerHTML =
        head("Access policy", "See what each identity can request and where the gateway draws the boundary.") +
            '<div class="stack"><section class="card"><h2>Permission matrix</h2><label>Show role<select id="policy-role"><option value="">All roles</option></select></label>' +
            table(["Role", "Read", "Create draft", "Export"], policy.permissions) +
            '</section><section class="card"><h2>Gateway checks</h2><p>External destinations and restricted records are blocked. Each agent has a quota of ' +
            esc(policy.quota) +
            " requests per rolling minute.</p><p>Eligible actions receive a behavioral score. A high score or unavailable model holds the action for review. A reviewer has five minutes to resolve it. Execution requires an active agent, current permission and a working model.</p></section></div>";
    const select = root.querySelector("#policy-role");
    policy.permissions.forEach(([role]) => select.add(new Option(role, role)));
    select.onchange = () => root.querySelectorAll("tbody tr").forEach((row) => {
        row.hidden = Boolean(select.value && row.cells[0].textContent !== select.value);
    });
    root
        .querySelector(".card:last-child")
        ?.insertAdjacentHTML("beforeend", "<small>Policy version " + esc(policy.version) + "</small>");
}
