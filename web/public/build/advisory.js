import { api } from "./api.js";
import { message, table } from "./ui.js";
export async function advisoryPanel(root) {
    const catalog = await api("arena");
    root.innerHTML =
        '<div class="grid"><form class="card"><h3>Verdict-only evaluation</h3><label for="advisory-case">Policy case</label><select id="advisory-case" name="case"></select><p class="muted" id="scenario"></p><label for="advisory-evaluator">Evaluator</label><select id="advisory-evaluator" name="provider"></select>' +
            '<p class="hint" id="source"></p><button class="primary">Evaluate case</button><p role="status" id="feedback"></p></form><section class="card"><h3>Advisory results</h3><div id="results"><p>Run evaluators on the same case to compare their verdicts.</p></div></section></div>';
    const form = root.querySelector("form");
    const cases = form.elements.namedItem("case");
    const providers = form.elements.namedItem("provider");
    catalog.cases.forEach((c) => cases.add(new Option(c.title, c.id)));
    catalog.providers.forEach((p) => {
        const option = new Option(p.label + (p.enabled ? "" : " · unconfigured"), p.id);
        option.disabled = !p.enabled;
        providers.add(option);
    });
    const detail = () => {
        root.querySelector("#scenario").textContent =
            catalog.cases[cases.selectedIndex].scenario;
        root.querySelector("#source").textContent =
            providers.value === "fixture"
                ? "Simulated baseline. Returns REVIEW for every case."
                : "Sends only the displayed fictional case to the configured model. Hosted providers may charge per call.";
    };
    cases.onchange = providers.onchange = detail;
    detail();
    const findings = [];
    form.onsubmit = async (e) => {
        e.preventDefault();
        const btn = form.querySelector("button");
        btn.disabled = cases.disabled = providers.disabled = true;
        const feedback = root.querySelector("#feedback");
        feedback.textContent = "Waiting for evaluator…";
        try {
            findings.unshift(await api("arena", {
                case: cases.value,
                provider: providers.value,
            }));
            root.querySelector("#results").innerHTML = table(["Case", "Evaluator", "Source", "Verdict", "Expected", "Aligned"], findings.map((f) => [
                f.title,
                f.model,
                f.source,
                f.verdict,
                f.expected,
                f.match ? "Yes" : "No",
            ]));
            feedback.textContent = "Evaluation complete.";
        }
        catch (error) {
            feedback.textContent = message(error);
        }
        finally {
            btn.disabled = cases.disabled = providers.disabled = false;
        }
    };
}
