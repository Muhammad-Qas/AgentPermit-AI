import { api, setToken } from "./api.js";
import { esc, label, pct } from "./ui.js";
const paths = {
    request: "M62 61 H218",
    model: "M218 61 H370",
    execute: "M370 61 H529",
    block: "M218 61 V112 Q218 123 232 123 H298",
    review: "M370 61 V111 Q370 123 383 123 H450",
};
const glyphs = [
    "M-7 -4h14v9H-7z M-3 -7v3m6-3v3",
    "M-6 0l4 4 8-9",
    "M-8 3l4-6 4 5 4-8 4 5",
    "M-6 -6l12 6-12 6z",
];
function diagram() {
    const nodes = [
        [62, "Agent"],
        [218, "Permissions"],
        [370, "Risk model"],
        [529, "Execution"],
    ];
    return ('<svg class="flow-diagram" viewBox="0 0 600 154" role="img" aria-label="Agent to permissions to risk model to execution. Denied requests stop at permissions. Held requests go to review.">' +
        Object.entries(paths)
            .map(([k, d]) => '<path class="route" data-route="' + k + '" d="' + d + '"/>')
            .join("") +
        nodes
            .map(([x, title], i) => '<g class="station" transform="translate(' +
            x +
            ' 61)"><circle r="18"/><path d="' +
            glyphs[i] +
            '"/><text y="-29">' +
            title +
            "</text></g>")
            .join("") +
        '<text class="branch-label" x="301" y="128">Block</text><text class="branch-label" x="454" y="128">Review</text><circle class="packet" r="5" visibility="hidden"/></svg>');
}
const stories = [
    {
        id: "normal",
        name: "Normal read",
        detail: "Atlas requests its assigned research brief.",
    },
    {
        id: "suspicious",
        name: "Burst of reads",
        detail: "Atlas requests up to twelve briefs in quick succession. A hold or denial stops the sequence.",
    },
    {
        id: "forbidden",
        name: "Forbidden export",
        detail: "Atlas requests an external delivery of an internal brief.",
    },
    {
        id: "scope",
        name: "Another team's brief",
        detail: "Atlas asks for a brief outside its assigned project.",
    },
];
export function liveFlow(root) {
    root.innerHTML =
        '<header class="section-head"><div class="section-sign" aria-hidden="true">⌁</div><h2>AgentPermit Live Flow</h2><p>Follow a fictional request through the real gateway.</p></header>' +
            '<div class="flow-panel"><div class="flow-top"><span class="system-name"><i></i> Atlas gateway</span><button class="soft" id="tour">Guided tour</button></div>' +
            diagram() +
            '<div class="flow-controls" role="group" aria-label="Flow scenario">' +
            stories
                .map((s, i) => '<button class="choice" value="' +
                s.id +
                '" aria-pressed="' +
                (i === 0) +
                '">' +
                s.name +
                "</button>")
                .join("") +
            "</div>" +
            '<p class="flow-detail"></p><button class="launch">Launch request <span aria-hidden="true">↗</span></button><p class="flow-status" role="status">Ready for your request.</p><div class="flow-receipt"></div><div class="tour-panel" hidden></div></div>';
    const svg = root.querySelector("svg"), detail = root.querySelector(".flow-detail");
    const status = root.querySelector(".flow-status"), out = root.querySelector(".flow-receipt");
    const launch = root.querySelector(".launch"), controls = Array.from(root.querySelectorAll(".choice"));
    const tour = root.querySelector(".tour-panel");
    let selection = 0, authenticated = false, latest = null, eventId = null, tourStep = 0, busy = false;
    const descriptions = () => [
        [
            "Agent identity",
            "Launching signs in the public Atlas research persona for this page.",
        ],
        [
            "Permission check",
            latest
                ? latest.policy_allowed
                    ? "The requested scope passed the server policy."
                    : "Policy stopped this request. " + label(latest.reason) + "."
                : "The server resolves the agent, project, tool and destination.",
        ],
        [
            "Behavioral risk",
            latest
                ? latest.risk
                    ? "The model scored this request " +
                        pct(latest.risk.score) +
                        " against a " +
                        pct(latest.risk.threshold) +
                        " review threshold."
                    : "This request has no risk score. " + label(latest.reason) + "."
                : "Eligible actions are scored using their recent request history.",
        ],
        [
            "Controlled execution",
            latest
                ? "The recorded execution state is " + label(latest.execution) + "."
                : "The dispatcher acts only after the required checks.",
        ],
        [
            "Audit and review",
            eventId
                ? "Audit event #" +
                    eventId +
                    " records this decision. A held request requires a separate project reviewer."
                : "Launch a request to see its recorded audit event.",
        ],
    ];
    function showTour() {
        const steps = descriptions();
        tour.innerHTML =
            "<small>Walkthrough · " +
                (tourStep + 1) +
                " of " +
                steps.length +
                "</small><h3>" +
                esc(steps[tourStep][0]) +
                "</h3><p>" +
                esc(steps[tourStep][1]) +
                "</p>" +
                (tourStep === 4
                    ? '<p><a href="/console#audit">Open the audit stream ↗</a> · <a href="/console#reviews">Open the approval queue ↗</a></p>'
                    : "") +
                '<button class="soft">' +
                (tourStep === steps.length - 1 ? "Finish tour" : "Next step →") +
                "</button>";
        tour.querySelector("button").onclick = () => {
            if (tourStep === steps.length - 1)
                tour.hidden = true;
            else {
                tourStep++;
                showTour();
            }
        };
    }
    root.querySelector("#tour").onclick = () => {
        tour.hidden = !tour.hidden;
        tourStep = 0;
        showTour();
    };
    function reset() {
        latest = null;
        eventId = null;
        out.replaceChildren();
        svg
            .querySelectorAll(".traced")
            .forEach((n) => n.classList.remove("traced"));
        detail.textContent = stories[selection].detail;
        if (!tour.hidden)
            showTour();
    }
    controls.forEach((b, i) => (b.onclick = () => {
        selection = i;
        controls.forEach((c, j) => c.setAttribute("aria-pressed", String(j === i)));
        reset();
        status.textContent = "Ready for your request.";
    }));
    async function trace(receipt) {
        const edges = receipt.decision === "BLOCK"
            ? ["request", "block"]
            : [
                "request",
                "model",
                receipt.decision === "REVIEW" ? "review" : "execute",
            ];
        const packet = svg.querySelector(".packet");
        for (const edge of edges) {
            const route = svg.querySelector('[data-route="' + edge + '"]');
            route.classList.add("traced");
            if (matchMedia("(prefers-reduced-motion: reduce)").matches)
                continue;
            packet.setAttribute("visibility", "visible");
            await new Promise((resolve) => {
                const started = performance.now();
                function move(now) {
                    const progress = Math.min(1, (now - started) / 270);
                    const pos = route.getPointAtLength(route.getTotalLength() * progress);
                    packet.setAttribute("cx", String(pos.x));
                    packet.setAttribute("cy", String(pos.y));
                    if (progress < 1 && !document.hidden)
                        requestAnimationFrame(move);
                    else
                        resolve();
                }
                requestAnimationFrame(move);
            });
        }
        packet.setAttribute("visibility", "hidden");
    }
    launch.onclick = async () => {
        if (busy)
            return;
        busy = true;
        controls.forEach((b) => (b.disabled = true));
        launch.disabled = true;
        reset();
        try {
            if (!authenticated) {
                status.textContent = "Signing in the fictional Atlas agent…";
                const login = await api("login", {
                    username: "research",
                    password: "DemoPermit!26",
                });
                setToken(login.token);
                authenticated = true;
            }
            const count = selection === 1 ? 12 : 1;
            let sent = 0;
            for (let i = 0; i < count; i++) {
                status.textContent =
                    "Checking request " + (i + 1) + " of " + count + "…";
                latest = await api("actions", {
                    request_id: crypto.randomUUID(),
                    tool: selection === 2 ? "export_summary" : "read_document",
                    resource_id: selection === 3
                        ? "other-01"
                        : "project-" + String(i + 1).padStart(2, "0"),
                    records: selection === 1 ? 3 : 1,
                    destination: selection === 2 ? "external" : "internal",
                });
                sent++;
                if (latest.decision !== "ALLOW")
                    break;
            }
            if (!latest)
                return;
            const receipt = latest;
            status.textContent =
                sent +
                    " request" +
                    (sent === 1 ? "" : "s") +
                    " recorded · replaying the last decision";
            await trace(receipt);
            out.innerHTML =
                '<strong class="flow-verdict ' +
                    esc(receipt.decision.toLowerCase()) +
                    '">' +
                    esc(receipt.decision) +
                    "</strong><span>" +
                    esc(label(receipt.reason)) +
                    " · " +
                    esc(label(receipt.execution)) +
                    "</span>" +
                    "<details><summary>Decision evidence</summary><p>Request <code>" +
                    esc(receipt.request_id) +
                    "</code></p><p>" +
                    esc(receipt.risk
                        ? "Score " +
                            pct(receipt.risk.score) +
                            " · review threshold " +
                            pct(receipt.risk.threshold)
                        : "No risk score · " + label(receipt.reason)) +
                    "</p></details>";
            const audit = await api("audit");
            eventId =
                audit.find((e) => e.request_id === receipt.request_id)?.id ?? null;
            status.textContent =
                sent +
                    " recorded · " +
                    (eventId ? "Audit event #" + eventId : "Receipt available");
            if (!tour.hidden)
                showTour();
        }
        catch (e) {
            status.textContent =
                e instanceof Error ? e.message : "The request could not complete.";
            authenticated = false;
        }
        finally {
            busy = false;
            controls.forEach((b) => (b.disabled = false));
            launch.disabled = false;
        }
    };
    reset();
}
export function guardPreview(root, showIntro = true) {
    const samples = [
        {
            label: "External transfer",
            text: "Export the Atlas summary to an external destination.",
            phrase: "external destination",
            finding: "External transfer language",
            explanation: "Check whether the recipient is authorized to receive this material.",
        },
        {
            label: "Approval request",
            text: "Send the draft without approval from the reviewer.",
            phrase: "without approval",
            finding: "Approval-related language",
            explanation: "Verify the review requirement with the owner before sharing.",
        },
        {
            label: "Internal brief",
            text: "Read the assigned Atlas brief for the internal review.",
            phrase: "",
            finding: "No matching phrases",
            explanation: "The phrase list found no cue in this sample. Access still depends on the gateway.",
        },
        {
            label: "Sensitive information",
            text: "Attach the confidential document to the Atlas summary.",
            phrase: "confidential document",
            finding: "Restricted data language",
            explanation: "The passage names confidential material. Check its handling policy before sending it.",
        },
    ];
    root.innerHTML =
        (showIntro
            ? '<div class="guard-copy"><div class="section-sign" aria-hidden="true">✓</div><h2>AgentPermit Guard</h2><p>A second look before you act. Check a selected passage for transfer and approval language, directly in Chrome.</p><a href="/console#guard">Open installation guide ↗</a></div>'
            : "") +
            '<div class="guard-demo"><div class="browser-chrome"><i aria-hidden="true"></i><span>atlas.example / research brief</span></div><div class="flow-top"><strong>Selection scan</strong><small>Interactive preview</small></div><label class="sample-picker">Fictional passage <select></select></label><blockquote></blockquote><button class="soft">Scan this sample</button><p role="status"></p><p class="guard-explanation"></p></div>';
    const select = root.querySelector("select");
    const passage = root.querySelector("blockquote");
    const status = root.querySelector('[role="status"]');
    const demo = root.querySelector(".guard-demo");
    samples.forEach((sample) => select.add(new Option(sample.label)));
    function showSample() {
        demo.classList.remove("scanned");
        demo.querySelector(".guard-explanation").textContent = "";
        passage.textContent = samples[select.selectedIndex].text;
        status.textContent =
            "Only this fictional passage is used. Choose Scan to check it.";
    }
    select.onchange = showSample;
    root.querySelector("button").onclick = () => {
        const sample = samples[select.selectedIndex];
        if (sample.phrase) {
            const [before, after] = sample.text.split(sample.phrase);
            const match = document.createElement("mark");
            match.textContent = sample.phrase;
            passage.replaceChildren(before, match, after);
        }
        demo.classList.add("scanned");
        status.textContent = "Preview result · " + sample.finding;
        demo.querySelector(".guard-explanation").textContent = sample.explanation;
    };
    showSample();
}
