import { api } from "./api.js";
import { esc, head, pct, rows } from "./ui.js";
const outcomes = [
    ["Routine, passed", "Routine requests that the classifier correctly passed."],
    [
        "Routine, flagged",
        "False positives. These routine requests would add work to the review queue.",
    ],
    [
        "Risky, passed",
        "False negatives. The classifier missed these risky requests after the permission check.",
    ],
    [
        "Risky, flagged",
        "Risky requests that the classifier correctly identified for review.",
    ],
];
function chartRow(title, value) {
    return ('<div class="chart-row"><span>' +
        esc(title) +
        '</span><meter min="0" max="1" value="' +
        value +
        '" aria-label="' +
        esc(title) +
        '"></meter><b>' +
        pct(value) +
        "</b></div>");
}
export async function modelPage(root) {
    const [m, health] = await Promise.all([
        api("metrics"),
        api("health"),
    ]);
    const facts = [
        ["Held-out F1", m.test.f1, "Balance of precision and recall."],
        [
            "Precision",
            m.test.precision,
            "Of the requests flagged, how many were risky?",
        ],
        ["Recall", m.test.recall, "Of all risky requests, how many were flagged?"],
        [
            "Average precision",
            m.test.average_precision,
            "How well the model ranks risky requests across thresholds.",
        ],
    ];
    const counts = m.test.confusion_matrix.flat();
    const importance = Object.entries(m.feature_importance ?? {}).sort((a, b) => b[1] - a[1]);
    root.innerHTML =
        head("Behavioral intelligence", "Explore how the classifier recognized risky activity in held-out fictional sessions.") +
            '<div class="facts">' +
            facts
                .map(([name, value, meaning]) => '<section class="fact"><small>' +
                name +
                "</small><strong>" +
                pct(value) +
                "</strong><p>" +
                meaning +
                "</p></section>")
                .join("") +
            "</div>" +
            '<div class="grid"><section class="card"><h2>Where the model was right or wrong</h2><p>Darker cells contain more requests. Choose a group to inspect its held-out results.</p><div class="matrix">' +
            outcomes
                .map(([title], i) => '<button type="button" value="' +
                i +
                '" aria-pressed="false">' +
                title +
                "<strong>" +
                counts[i].toLocaleString() +
                "</strong></button>")
                .join("") +
            '</div><p class="analytic-note" role="status"></p></section>' +
            '<section class="card"><h2>Model selection</h2><label>Validation metric<select id="metric"><option value="average_precision">Average precision</option><option value="f1">F1 score</option></select></label><div id="comparison-chart"></div><p class="hint">Validation sessions guided model selection. The held-out test evaluates the selected model.</p></section></div>' +
            '<div class="grid data-lower"><section class="card"><h2>Training data</h2><label>Session split<select id="split"></select></label><div id="split-chart"></div><p class="hint">All ' +
            m.dataset_rows.toLocaleString() +
            " requests are synthetic. Sessions are kept together in a single split. Performance on real agents is unknown.</p></section>" +
            '<section class="card"><h2>What triggers review?</h2><p>An eligible request at or above <strong>' +
            pct(m.threshold) +
            "</strong> is held for a person. The score ranks risk and is not a calibrated probability.</p>" +
            rows([
                ["Selected model", m.selected_model],
                ["Gateway classifier", health.model_ready ? "Ready" : "Unavailable"],
            ]) +
            "<details><summary>Which inputs influenced the forest?</summary><p>Relative decreases in impurity across the trained trees. These global weights do not explain an individual decision.</p>" +
            (importance.length
                ? importance.map(([key, value]) => chartRow(key, value)).join("")
                : "<p>Weights unavailable for the loaded model.</p>") +
            "</details></section></div>";
    const buttons = Array.from(root.querySelectorAll(".matrix button"));
    function selectCell(i) {
        buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
        root.querySelector(".analytic-note").textContent =
            counts[i] +
                " of " +
                m.splits.test.rows.toLocaleString() +
                " held-out requests. " +
                outcomes[i][1];
    }
    const maxCount = Math.max(1, ...counts);
    buttons.forEach((button, i) => {
        button.style.setProperty("--density", (100 * counts[i]) / maxCount + "%");
        button.onclick = () => selectCell(i);
    });
    selectCell(0);
    const metric = root.querySelector("#metric");
    const compare = () => {
        const key = metric.value === "f1" ? "f1" : "average_precision";
        root.querySelector("#comparison-chart").innerHTML = Object.entries(m.validation)
            .map(([name, values]) => chartRow(name, values[key]))
            .join("");
    };
    metric.onchange = compare;
    compare();
    const split = root.querySelector("#split");
    Object.keys(m.splits).forEach((name) => split.add(new Option(name, name)));
    const distribution = () => {
        const s = m.splits[split.value];
        root.querySelector("#split-chart").innerHTML =
            rows([
                ["Sessions", s.groups],
                ["Eligible requests", s.rows],
                ["Risky examples", s.positive],
                ["Routine examples", s.rows - s.positive],
            ]) + chartRow("Risky share", s.positive / s.rows);
    };
    split.onchange = distribution;
    distribution();
}
