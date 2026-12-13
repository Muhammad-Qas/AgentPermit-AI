import { api } from "./api.js";
import { esc, head, label, message, pct, rows, table, tag, time, } from "./ui.js";
export function monitorPage(root, signal) {
    root.innerHTML =
        head("Audit stream", "Follow your scoped gateway activity and inspect the history of a request.") +
            '<section class="card"><div class="monitor-top"><h2>Agent activity map</h2><span class="connection" role="status">Connecting…</span></div><div class="map"></div><div class="bars" aria-label="Decision distribution"></div><section class="risk-trend"><h3>Behavioral risk over time</h3><div id="risk-trend"></div></section><p class="hint" id="stamp"></p></section>' +
            '<section class="card ledger"><div class="monitor-top"><h2>Incident timeline</h2><label>Decision filter<select><option>All decisions</option><option>ALLOW</option><option>BLOCK</option><option>REVIEW</option></select></label></div><div class="timeline"></div></section>';
    const badge = root.querySelector(".connection"), map = root.querySelector(".map"), timeline = root.querySelector(".timeline");
    const investigation = document.createElement("section");
    investigation.className = "card";
    investigation.innerHTML =
        '<h2>Request investigation</h2><p>Select a timeline event to follow its original checks and resolution.</p><div id="incident-summary" aria-live="polite"></div><button class="secondary" id="audit-export">Download scoped audit</button>';
    root.append(investigation);
    const summary = investigation.querySelector("#incident-summary");
    let inspected = "";
    timeline.addEventListener("click", async (e) => {
        const button = e.target.closest("[data-investigate]");
        if (!button)
            return;
        const id = button.dataset.investigate;
        inspected = id;
        try {
            const report = await api("incidents/" + id);
            if (id !== inspected || signal.aborted)
                return;
            summary.innerHTML =
                rows([
                    ["Request", report.request_id],
                    ["Finding", report.category],
                    ["Agent", report.events[0].agent],
                    ["Resource", report.events[0].resource_id],
                    ["Tool", label(report.events[0].tool)],
                    [
                        "Destination",
                        report.context?.destination ?? "Unrecorded in earlier release",
                    ],
                    [
                        "Task scope",
                        report.context?.task_id ?? "Role and resource permissions",
                    ],
                    ["Policy", report.events[0].policy_version],
                    ["Review", report.review?.status ?? "No human review"],
                    ["Reviewer", report.review?.reviewer ?? "—"],
                ]) +
                    table(["Time", "Stage", "Reason", "Execution"], report.events.map((r) => [
                        time(r.ts),
                        label(r.phase),
                        label(r.reason),
                        label(r.execution),
                    ]));
            investigation.scrollIntoView({ block: "nearest" });
        }
        catch (error) {
            summary.textContent = message(error);
        }
    });
    investigation.querySelector("#audit-export").onclick =
        async () => {
            try {
                const data = await api("audit/export");
                const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {
                    type: "application/json",
                }));
                const a = document.createElement("a");
                a.href = url;
                a.download = "agentpermit-audit.json";
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            }
            catch (error) {
                summary.textContent = message(error);
            }
        };
    const bars = root.querySelector(".bars"), select = root.querySelector("select");
    const keys = ["ALLOW", "REVIEW", "BLOCK"];
    let snapshot = null, agent = "", maxId = null, timer = 0, signature = "", mapSignature = "";
    bars.innerHTML = keys
        .map((k) => '<div class="bar-row"><span>' +
        k +
        "</span><div><i></i></div><b>0</b></div>")
        .join("");
    function render() {
        if (!snapshot)
            return;
        const { events, pending, active } = snapshot;
        const agents = [
            ...new Set([
                ...events.map((e) => e.agent),
                ...active.map((a) => a.agent),
                ...Object.keys(snapshot.pending_by_agent),
            ]),
        ];
        if (agent && !agents.includes(agent))
            agent = "";
        const filtered = events.filter((e) => (!agent || agent === e.agent) &&
            (select.selectedIndex === 0 || e.decision === select.value));
        const scoped = events.filter((e) => !agent || agent === e.agent);
        const inGateway = active.filter((x) => !agent || agent === x.agent);
        const blocked = scoped.filter((e) => e.decision === "BLOCK" && e.phase === "REQUEST").length;
        const held = agent ? (snapshot.pending_by_agent[agent] ?? 0) : pending;
        const mapKey = JSON.stringify([agents, inGateway, agent, blocked, held]);
        if (mapKey !== mapSignature) {
            mapSignature = mapKey;
            const focused = map.contains(document.activeElement)
                ? document.activeElement?.value
                : null;
            map.innerHTML =
                '<div class="agent-node"><small>Agent scope</small><div class="agent-list">' +
                    (agents.length
                        ? agents
                            .map((a) => '<button aria-pressed="' +
                            (agent === a) +
                            '" value="' +
                            esc(a) +
                            '">' +
                            esc(a) +
                            "</button>")
                            .join("")
                        : "<strong>None observed</strong>") +
                    "</div></div>" +
                    '<div class="gate-node"><small>In gateway now</small><strong>' +
                    inGateway.length +
                    "</strong>" +
                    inGateway
                        .map((x) => "<small>" + esc(label(x.tool)) + "</small>")
                        .join("") +
                    "</div>" +
                    '<div class="outcome-nodes"><button value="BLOCK"><span>Blocked in window</span><b>' +
                    blocked +
                    '</b></button><button value="REVIEW"><span>Pending review</span><b>' +
                    held +
                    "</b></button></div>";
            map.querySelectorAll(".agent-list button").forEach((b) => (b.onclick = () => {
                agent = agent === b.value ? "" : b.value;
                render();
            }));
            map.querySelectorAll(".outcome-nodes button").forEach((b) => (b.onclick = () => {
                select.value = b.value;
                render();
                select.focus({ preventScroll: true });
            }));
            if (focused)
                Array.from(map.querySelectorAll("button"))
                    .find((b) => b.value === focused)
                    ?.focus({ preventScroll: true });
        }
        const original = filtered.filter((e) => e.phase === "REQUEST");
        keys.forEach((k, i) => {
            const n = original.filter((e) => e.decision === k).length;
            const row = bars.children[i];
            row.querySelector("i").style.transform =
                "scaleX(" + n / Math.max(original.length, 1) + ")";
            row.querySelector("b").textContent = String(n);
        });
        const next = JSON.stringify([filtered.map((e) => e.id), events[0]?.id]);
        if (signature === next)
            return;
        signature = next;
        const scored = original
            .filter((e) => e.score !== null)
            .slice(0, 16)
            .reverse();
        const trend = root.querySelector("#risk-trend");
        if (scored.length) {
            const points = scored.map((e, i) => [
                8 + (i * 304) / Math.max(1, scored.length - 1),
                58 - 52 * e.score,
            ]);
            const last = points[points.length - 1];
            const summary = scored.length === 1
                ? "One scored request · " + pct(scored[0].score)
                : scored.length +
                    " scored requests · oldest " +
                    pct(scored[0].score) +
                    " → latest " +
                    pct(scored[scored.length - 1].score);
            trend.innerHTML =
                '<svg viewBox="0 0 320 64" role="img" aria-label="Scored requests ordered oldest to newest"><path d="M8 6H312 M8 58H312" stroke="#c6d9e8" fill="none"/><polyline points="' +
                    points.map((p) => p.join(",")).join(" ") +
                    '" stroke="#236aaf" stroke-width="2.5" fill="none"/><circle cx="' +
                    last[0] +
                    '" cy="' +
                    last[1] +
                    '" r="4" fill="#15548e"/></svg><p>' +
                    summary +
                    "</p>";
        }
        else {
            trend.textContent =
                "No scored requests in this selection. A request blocked by policy skips the classifier.";
        }
        const focusedTrace = timeline.contains(document.activeElement)
            ? document.activeElement?.closest("details")?.dataset.id
            : null;
        const opened = new Set(Array.from(timeline.querySelectorAll("details[open]")).map((e) => e.dataset.id));
        timeline.innerHTML = filtered.length
            ? '<div class="scroll" tabindex="0"><table><thead><tr><th>Time</th><th>Agent / tool</th><th>Decision</th><th>Reason</th><th>Trace</th></tr></thead><tbody>' +
                filtered
                    .map((e) => {
                    const related = events
                        .filter((a) => a.request_id === e.request_id && a.agent === e.agent)
                        .reverse();
                    return ('<tr class="' +
                        (maxId !== null && e.id > maxId ? "incoming" : "") +
                        '"><td>' +
                        esc(time(e.ts)) +
                        "</td><td>" +
                        esc(e.agent) +
                        "<small>" +
                        esc(label(e.tool)) +
                        "</small></td><td>" +
                        tag(e.decision) +
                        "</td><td>" +
                        esc(label(e.reason)) +
                        '</td><td><details data-id="' +
                        e.id +
                        '" ' +
                        (opened.has(String(e.id)) ? "open" : "") +
                        '><summary>Inspect</summary><div class="trace"><code>' +
                        esc(e.request_id) +
                        "</code><p>" +
                        esc(e.resource_id) +
                        " · " +
                        esc(label(e.execution)) +
                        "</p><p>" +
                        esc(e.score === null
                            ? "No model score"
                            : pct(e.score) +
                                " score · " +
                                pct(e.threshold ?? 0) +
                                " threshold") +
                        "</p>" +
                        related
                            .map((r) => "<p>" +
                            esc(time(r.ts)) +
                            " · " +
                            esc(label(r.phase)) +
                            " · " +
                            esc(r.decision) +
                            "</p>")
                            .join("") +
                        '<button type="button" class="secondary" data-investigate="' +
                        e.id +
                        '">Open investigation</button></div></details></td></tr>');
                })
                    .join("") +
                "</tbody></table></div>"
            : '<p class="empty">No matching events. Launch a mission or change the filter.</p>';
        if (focusedTrace)
            timeline
                .querySelector('details[data-id="' + focusedTrace + '"] summary')
                ?.focus({ preventScroll: true });
    }
    select.onchange = render;
    async function refresh() {
        try {
            const data = await api("activity");
            if (signal.aborted)
                return;
            snapshot = data;
            render();
            maxId = data.events[0]?.id ?? 0;
            badge.textContent = "Connected";
            badge.dataset.online = "true";
            root.querySelector("#stamp").textContent =
                "Updated " +
                    time(data.observed) +
                    " · latest " +
                    data.events.length +
                    " scoped events";
        }
        catch (e) {
            badge.textContent = "Reconnecting";
            badge.dataset.online = "false";
            root.querySelector("#stamp").textContent = message(e);
        }
        if (!signal.aborted)
            timer = window.setTimeout(refresh, 2200);
    }
    signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
    void refresh();
}
