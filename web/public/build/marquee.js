const topics = [
    ["AI", "spark"],
    ["Information Security", "lock"],
    ["Machine Learning", "wave"],
    ["AI Agents", "agent"],
    ["Access Control", "key"],
    ["Behavioral Analytics", "wave"],
    ["Human-in-the-Loop", "person"],
    ["AgentPermit Guard", "lock"],
];
const adapters = [
    ["Ollama", "agent", "Local tool calling"],
    ["OpenAI", "spark", "Advisory adapter"],
    ["Claude", "wave", "Advisory adapter"],
    ["Gemini", "spark", "Advisory adapter"],
    ["Literal planner", "agent", "Simulated"],
];
const glyphs = {
    spark: "M12 2l2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3z",
    lock: "M6 10h12v10H6z M9 10V7a3 3 0 0 1 6 0v3",
    agent: "M4 7h16v12H4z M12 3v4 M8 12h2m4 0h2",
    wave: "M2 15h4l3-9 5 13 3-9h5",
    key: "M14 11a4 4 0 1 0 0-4 4 4 0 0 0 0 4z M13 11l-9 9m2-2-2-2",
    person: "M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M4 21c0-8 16-8 16 0",
};
export function marquee(root, provider = false) {
    const data = provider ? adapters : topics;
    const name = provider ? "Model integrations" : "Platform technologies";
    root.className = "ribbon" + (provider ? " provider-ribbon" : "");
    root.setAttribute("aria-label", name);
    root.innerHTML =
        '<div class="belt-mask"><div class="belt-track"></div></div><button type="button" class="belt-toggle"></button>';
    const track = root.querySelector(".belt-track"), mask = root.querySelector(".belt-mask"), toggle = root.querySelector("button");
    const group = document.createElement("ul");
    group.className = "belt-group";
    group.setAttribute("aria-label", name);
    for (const [name, icon, status] of data) {
        const node = document.createElement("li");
        node.innerHTML =
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
                glyphs[icon] +
                '"/></svg><span>' +
                name +
                "</span>" +
                (status ? "<small>" + status + "</small>" : "");
        group.append(node);
    }
    track.append(group);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let paused = false, lastWidth = -1;
    function layout() {
        const width = mask.clientWidth;
        if (width === lastWidth)
            return;
        lastWidth = width;
        track.replaceChildren(group);
        group
            .querySelectorAll('[aria-hidden="true"].repeat')
            .forEach((e) => e.remove());
        if (!reduced.matches && width > 0) {
            const items = Array.from(group.children);
            if (group.offsetWidth > 0)
                while (group.offsetWidth < width) {
                    for (const item of items) {
                        const copy = item.cloneNode(true);
                        copy.classList.add("repeat");
                        copy.setAttribute("aria-hidden", "true");
                        group.append(copy);
                    }
                }
            const twin = group.cloneNode(true);
            twin.setAttribute("aria-hidden", "true");
            track.append(twin);
            track.style.setProperty("--duration", group.offsetWidth / (provider ? 32 : 38) + "s");
        }
    }
    function state() {
        root.dataset.paused = String(paused || reduced.matches);
        toggle.disabled = reduced.matches;
        toggle.setAttribute("aria-label", (paused ? "Play " : "Pause ") + name);
        toggle.textContent = reduced.matches
            ? "Motion off"
            : paused
                ? "▶ Play"
                : "Ⅱ Pause";
    }
    toggle.onclick = () => {
        paused = !paused;
        state();
    };
    reduced.addEventListener("change", () => {
        lastWidth = -1;
        state();
        layout();
    });
    state();
    layout();
    new ResizeObserver(layout).observe(mask);
}
