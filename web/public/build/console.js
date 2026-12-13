import { modelPage } from "./evidence.js";
import { governancePage } from "./governance.js";
import { laboratoryPage } from "./laboratory.js";
import { comparisonPage } from "./comparison.js";
import { monitorPage } from "./monitor.js";
import { api, setToken } from "./api.js";
import { missionsPage } from "./missions.js";
import { guardPage, policyPage, reviewsPage } from "./pages.js";
import { byId, esc, message } from "./ui.js";
const links = [
    ["missions", "Mission Control", "M4 16 11 5l1 6 7 1-11 7 1-6z"],
    ["reviews", "Approvals", "M3 6h14v12H3z M6 11l3 3 5-6"],
    ["audit", "Audit stream", "M2 11h4l2-6 4 12 2-7h5"],
    ["policy", "Access policy", "M10 2l7 3v5c0 4-4 7-7 9-3-2-7-5-7-9V5z"],
    ["governance", "Agent governance", "M3 5h14v10H3z M6 8h3m2 0h3M6 12h8"],
    ["laboratory", "Effectiveness lab", "M6 3h8m-6 0v6l-5 8h14l-5-8V3"],
    ["model", "Model evidence", "M3 17V4m0 13h15 M6 13l3-4 3 2 5-7"],
    ["arena", "Evaluation arena", "M2 4h7v12H2z M12 4h7v12h-7z"],
    ["guard", "Browser Guard", "M2 3h16v14H2z M2 7h16"],
];
let person = null;
let view = new AbortController();
let notice = "";
const nav = byId("nav");
const content = byId("content");
function revealActiveTab() {
    const current = nav.querySelector('[aria-current="page"]');
    if (current && nav.scrollWidth > nav.clientWidth) {
        const offset = current.getBoundingClientRect().left - nav.getBoundingClientRect().left;
        nav.scrollLeft += offset - (nav.clientWidth - current.offsetWidth) / 2;
    }
}
new ResizeObserver(revealActiveTab).observe(nav);
const session = byId("session");
function clearSession(text) {
    person = null;
    setToken("");
    notice = text;
    void render();
}
window.addEventListener("session-expired", () => clearSession("Your session expired. Sign in again."));
window.addEventListener("hashchange", () => {
    if (location.hash !== "#content")
        void render();
});
function login(root) {
    root.innerHTML =
        '<div class="login-wrap"><header class="head"><h1>Enter your workspace.</h1><p>Take the controls as an agent operator, or join as the person who reviews a held action.</p></header><form class="card"><h2>Workspace sign in</h2>' +
            '<label>Demo identity<select name="username"><option value="research">Research operator · Project Alpha</option><option value="guest">Guest operator · Nova</option><option value="reviewer">Security reviewer · Alpha</option></select></label>' +
            '<p class="identity-note" aria-live="polite"></p><label>Password<input name="password" type="password" required autocomplete="current-password" value="DemoPermit!26"></label>' +
            '<p class="hint">The local demo password is prefilled.</p><button class="primary">Enter workspace ↗</button><p role="status" class="error"></p></form></div>';
    const form = root.querySelector("form");
    const identity = form.querySelector("select");
    const describe = () => {
        root.querySelector(".identity-note").textContent =
            {
                research: "The research agent can read assigned briefs and prepare internal drafts for project Alpha.",
                guest: "Nova has a narrower scope. Try the public handbook, then check a project boundary.",
                reviewer: "Inspect held requests for project Alpha and approve or reject each one with a reason.",
            }[identity.value] ?? "";
    };
    identity.onchange = describe;
    describe();
    const status = form.querySelector("[role=status]");
    status.textContent = notice;
    notice = "";
    form.onsubmit = async (event) => {
        event.preventDefault();
        const button = form.querySelector("button");
        button.disabled = true;
        try {
            const data = await api("login", Object.fromEntries(new FormData(form)));
            if (!root.isConnected)
                return;
            setToken(data.token);
            person = data.user;
            await render();
        }
        catch (error) {
            status.textContent = message(error);
        }
        finally {
            button.disabled = false;
        }
    };
}
async function render() {
    view.abort();
    view = new AbortController();
    const root = document.createElement("div");
    content.replaceChildren(root);
    nav.hidden = !person;
    if (!person) {
        document.title = "Workspace sign in · AgentPermit AI";
        session.replaceChildren();
        nav.replaceChildren();
        login(root);
        return;
    }
    const visible = links.filter(([id]) => id === "governance"
        ? person?.role !== "GUEST" && !person?.agent.startsWith("svc-")
        : id === "reviews"
            ? person?.role === "REVIEWER"
            : id !== "missions" || person?.role !== "REVIEWER");
    const page = visible.find(([id]) => id === location.hash.slice(1)) ?? visible[0];
    document.title = page[1] + " · AgentPermit AI";
    const navigatedByTab = nav.contains(document.activeElement);
    nav.innerHTML =
        '<span class="nav-title">Workspace</span>' +
            visible
                .map(([id, title, path]) => '<a href="#' +
                id +
                '" ' +
                (id === page[0] ? 'aria-current="page"' : "") +
                '><svg aria-hidden="true" viewBox="0 0 20 20"><path d="' +
                path +
                '"/></svg>' +
                title +
                "</a>")
                .join("");
    revealActiveTab();
    if (navigatedByTab)
        nav
            .querySelector('[aria-current="page"]')
            ?.focus({ preventScroll: true });
    session.innerHTML =
        "<span>" +
            esc(person.role === "RESEARCH"
                ? "Research Agent"
                : person.role === "GUEST"
                    ? "Guest agent"
                    : person.username) +
            "</span><button>Sign out</button>";
    const readiness = document.createElement("small");
    readiness.className = "readiness";
    readiness.textContent = "Checking classifier…";
    session.prepend(readiness);
    void api("health")
        .then((h) => {
        readiness.textContent = h.model_ready
            ? "Classifier ready"
            : "Classifier unavailable";
        readiness.dataset.ready = String(h.model_ready);
    })
        .catch(() => {
        readiness.textContent = "Status unavailable";
    });
    session.querySelector("button").onclick = async (e) => {
        e.currentTarget.disabled = true;
        try {
            await api("logout", {});
            clearSession("");
        }
        catch (error) {
            session.querySelector("button").disabled = false;
            root.prepend(Object.assign(document.createElement("p"), {
                textContent: message(error),
            }));
        }
    };
    root.innerHTML =
        '<div class="skeleton" role="status" aria-label="Loading workspace"></div>';
    try {
        switch (page[0]) {
            case "missions":
                missionsPage(root, person);
                break;
            case "audit":
                monitorPage(root, view.signal);
                break;
            case "reviews":
                await reviewsPage(root);
                break;
            case "model":
                await modelPage(root);
                break;
            case "governance":
                await governancePage(root, person);
                break;
            case "laboratory":
                await laboratoryPage(root);
                break;
            case "arena":
                await comparisonPage(root, person, view.signal);
                break;
            case "policy":
                await policyPage(root);
                break;
            case "guard":
                guardPage(root);
                break;
        }
    }
    catch (error) {
        root.innerHTML =
            '<section class="card" role="alert"><h2>Page unavailable</h2><p>' +
                esc(message(error)) +
                '</p><button class="secondary">Retry</button></section>';
        root.querySelector("button").onclick = render;
    }
}
void render();
