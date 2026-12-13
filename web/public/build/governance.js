import { api } from "./api.js";
import { esc, head, label, message, rows, table } from "./ui.js";
const when = (value) => new Date(value * 1000).toLocaleString();
export async function governancePage(root, person) {
    const reviewer = person.role === "REVIEWER";
    root.innerHTML =
        head("Agent governance", "Register a service identity, then give it only the time, task, tool and resource it needs.") +
            '<section class="card"><h2>Project identities</h2><div id="identity-table"></div></section>' +
            (reviewer
                ? ""
                : '<form class="card" id="enroll"><h2>Register a service agent</h2><label>Agent name<input name="label" required maxlength="64" pattern="[A-Za-z0-9][A-Za-z0-9 ._\\-]*" /></label><button class="primary">Register agent</button><div id="credential"></div></form>') +
            '<section class="card"><h2>Access grants</h2><div id="authority"></div></section>' +
            '<p role="status" id="governance-result"></p><details class="card"><summary>Governance history</summary><div id="changes"></div></details>' +
            '<details class="card"><summary>Connect a developer client</summary><p>Use the Python client from the repository. Supply the service login privately, and send the task ID issued with the grant.</p><pre>from sdk import AgentPermit\n\nwith AgentPermit() as gateway:\n    gateway.login(username, password)\n    receipt = gateway.action("read_document", "project-01", task_id="brief")\n    print(receipt["decision"], receipt["execution"])</pre></details>';
    const result = root.querySelector("#governance-result"), area = root.querySelector("#authority");
    let inventory;
    let chosen = "";
    const enroll = root.querySelector("#enroll");
    async function refresh() {
        inventory = await api("governance");
        root.querySelector("#identity-table").innerHTML = table(["Name", "Identity", "Status", "Owner"], inventory.agents.map((a) => [a.label, a.agent, a.status, a.owner]));
        root.querySelector("#changes").innerHTML = inventory.events.length
            ? table(["Time", "Identity", "Change"], inventory.events.map((e) => [when(e.ts), e.agent, label(e.change)]))
            : "<p>No governance changes recorded.</p>";
        if (!inventory.agents.some((a) => a.agent === chosen))
            chosen =
                inventory.agents.find((a) => a.managed)?.agent ??
                    inventory.agents[0]?.agent ??
                    "";
        render();
    }
    function render() {
        const agent = inventory.agents.find((a) => a.agent === chosen);
        if (!agent) {
            area.textContent = "No identities in scope.";
            return;
        }
        const grants = inventory.grants.filter((g) => g.agent === chosen);
        area.innerHTML =
            '<label>Identity<select id="identity"></select></label>' +
                (grants.length
                    ? grants
                        .map((g) => "<article>" +
                        rows([
                            ["Task", g.task_id],
                            ["Scope", label(g.tool) + " · " + g.resource_id],
                            ["Ends", when(g.expires)],
                            [
                                "State",
                                g.revoked
                                    ? "Revoked"
                                    : g.expires <= Date.now() / 1000
                                        ? "Expired"
                                        : "Granted",
                            ],
                        ]) +
                        (reviewer && !g.revoked && g.expires > Date.now() / 1000
                            ? '<button class="secondary" data-revoke="' +
                                esc(g.id) +
                                '">Revoke grant</button>'
                            : "") +
                        "</article>")
                        .join("")
                    : agent.managed
                        ? "<p>No task grants recorded.</p>"
                        : "<p>This exhibition identity uses its seeded resource permissions.</p>") +
                (reviewer && agent.managed && agent.status === "ACTIVE"
                    ? '<form id="issue"><label>Task ID<input name="task" required pattern="[a-z0-9\\-]{1,64}" value="brief"></label><label>Resource<select name="resource"></select></label><label>Tool<select name="tool"><option>read_document</option><option>create_draft</option><option>export_summary</option></select></label><label>Minutes<input type="number" name="minutes" min="1" max="60" value="5" required></label><button class="primary">Issue temporary grant</button></form>'
                    : "") +
                (reviewer && agent.status !== "REVOKED"
                    ? '<details><summary>Identity controls</summary><p>Suspension ends sessions and expires pending reviews. Revocation is permanent.</p><div class="actions"><button class="secondary" data-state="' +
                        (agent.status === "ACTIVE"
                            ? 'SUSPENDED">Suspend agent'
                            : 'ACTIVE">Activate agent') +
                        '</button><button class="secondary" data-state="REVOKED">Revoke identity</button></div></details>'
                    : "");
        const select = area.querySelector("#identity");
        inventory.agents.forEach((a) => select.add(new Option(a.label + " · " + a.agent, a.agent)));
        select.value = chosen;
        select.onchange = () => {
            chosen = select.value;
            render();
        };
        const issue = area.querySelector("#issue");
        if (issue) {
            const resources = issue.querySelector('[name="resource"]');
            for (let i = 1; i <= 12; i++)
                resources.add(new Option("project-" + String(i).padStart(2, "0")));
            issue.onsubmit = (e) => {
                e.preventDefault();
                const d = new FormData(issue);
                void mutate(issue, "grants", {
                    task_id: d.get("task"),
                    tool: d.get("tool"),
                    resource_id: d.get("resource"),
                    minutes: Number(d.get("minutes")),
                });
            };
        }
        area
            .querySelectorAll("[data-state],[data-revoke]")
            .forEach((b) => {
            b.onclick = () => {
                if (b.dataset.state === "REVOKED" &&
                    !confirm("Permanently revoke " + agent.label + "?"))
                    return;
                void mutate(b, b.dataset.state
                    ? "status"
                    : "grants/" + b.dataset.revoke + "/revoke", b.dataset.state ? { status: b.dataset.state } : {});
            };
        });
    }
    async function mutate(el, route, data) {
        const button = el instanceof HTMLButtonElement ? el : el.querySelector("button");
        button.disabled = true;
        try {
            await api("governance/agents/" + chosen + "/" + route, data);
            await refresh();
            result.textContent = "Governance change recorded.";
        }
        catch (e) {
            result.textContent = message(e);
        }
        finally {
            button.disabled = false;
        }
    }
    if (enroll)
        enroll.onsubmit = async (e) => {
            e.preventDefault();
            const button = enroll.querySelector("button");
            button.disabled = true;
            try {
                const info = await api("governance/agents", { label: new FormData(enroll).get("label") });
                const panel = enroll.querySelector("#credential");
                panel.innerHTML =
                    "<details><summary>Show one-time service login</summary><p>Save privately before leaving this page.</p>" +
                        rows([
                            ["Username", info.username],
                            ["Password", info.password],
                        ]) +
                        "</details>";
                chosen = info.username;
                await refresh();
                result.textContent =
                    "Agent registered. A reviewer can now issue a grant.";
            }
            catch (error) {
                result.textContent = message(error);
            }
            finally {
                button.disabled = false;
            }
        };
    await refresh();
}
