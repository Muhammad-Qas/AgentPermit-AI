const chapters = [
    [
        "Intelligence begins",
        "An agent receives a task",
        "Prepare an internal summary for the Atlas research team. Before it can write, Atlas needs access to a brief.",
        "Atlas",
        "Prepare a team summary",
    ],
    [
        "Every action matters",
        "A task becomes a request",
        "Reading the assigned brief and sending it outside the team are different actions. Each request names the tool, resource and destination.",
        "Request",
        "Read · project-01 · internal",
    ],
    [
        "Trust is verified",
        "Permissions come first",
        "The gateway looks up the signed-in agent and its access rights. A forbidden resource or destination stops the request here.",
        "Permissions",
        "Check identity and scope",
    ],
    [
        "Risk becomes visible",
        "Behavior adds context",
        "For an eligible request, the trained classifier considers recent activity. Reading many different briefs in quick succession can warrant review.",
        "Behavior",
        "Assess recent activity",
    ],
    [
        "Control stays with you",
        "A decision has an effect",
        "An allowed action can execute. A block has no tool effect. A held action awaits a reviewer and a fresh authorization check.",
        "Decision",
        "Allow · block · review",
    ],
];
export function journey(root) {
    root.innerHTML =
        '<header class="journey-head"><small>Explore mode · Illustrated walkthrough</small><h2>The Journey of an AI Action</h2><p>Follow Atlas from a simple instruction to a decision someone can inspect.</p></header><div class="journey-layout"><div class="journey-stage"><div class="glass-lens" aria-hidden="true"><i></i><i></i><i></i></div><div class="stage-label"><small></small><strong></strong></div><div class="journey-wire" aria-hidden="true"><i></i></div><nav aria-label="Journey chapters"></nav></div><div class="journey-pages"></div></div>';
    const pages = root.querySelector(".journey-pages");
    const nav = root.querySelector("nav");
    chapters.forEach(([name, title, copy], i) => {
        pages.insertAdjacentHTML("beforeend", '<article id="chapter-' +
            (i + 1) +
            '"><small>' +
            name +
            "</small><h3>" +
            title +
            "</h3><p>" +
            copy +
            "</p></article>");
        const anchor = document.createElement("a");
        anchor.href = "#chapter-" + (i + 1);
        anchor.textContent = String(i + 1).padStart(2, "0");
        anchor.setAttribute("aria-label", name);
        nav.append(anchor);
    });
    const items = Array.from(pages.children);
    let previous = -1;
    function update() {
        const line = innerHeight * (matchMedia("(max-width:700px)").matches ? 0.67 : 0.52);
        let step = 0;
        items.forEach((el, i) => {
            if (el.getBoundingClientRect().top <= line)
                step = i;
        });
        if (step === previous)
            return;
        previous = step;
        root.style.setProperty("--journey-step", String(step));
        root.querySelector(".stage-label small").textContent = chapters[step][3];
        root.querySelector(".stage-label strong").textContent = chapters[step][4];
        items.forEach((el, i) => {
            el.classList.toggle("current", step === i);
            const link = nav.children[i];
            if (i === step)
                link.setAttribute("aria-current", "step");
            else
                link.removeAttribute("aria-current");
        });
    }
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    new ResizeObserver(update).observe(root);
}
