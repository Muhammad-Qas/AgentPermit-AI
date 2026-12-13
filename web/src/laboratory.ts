import { api } from "./api.js";
import { head, table, label } from "./ui.js";
type Observation = {
  arm: string;
  case: string;
  label: string;
  ms: number;
  decision: string;
  execution: string;
  reason: string;
};
export async function laboratoryPage(root: HTMLElement) {
  const data = await api<{
    protocol: string;
    repetitions: number;
    observations: Observation[];
  }>("laboratory");
  root.innerHTML =
    head(
      "Security effectiveness lab",
      "Replay the same fictional activity through two security configurations. Both check permissions first.",
    ) +
    '<section class="card"><label>Activity pattern<select id="pattern"><option value="">All patterns</option></select></label><p>Recorded experiment · identical request schedules and independent databases. Review pauses execution.</p><div id="experiment"></div></section>' +
    '<details class="card"><summary>Protocol and observations</summary><p>Labels were assigned to synthetic scenarios before running either arm. Repetitions measure timing variation on this laptop. They reuse the same activities.</p><div id="lab-records"></div></details>';
  const select = root.querySelector<HTMLSelectElement>("#pattern")!;
  for (const key of new Set(data.observations.map((r) => r.case)))
    select.add(new Option(label(key), key));
  function render() {
    const selected = data.observations.filter(
      (r) => !select.value || r.case === select.value,
    );
    const counts = (arm: string) => {
      const rs = selected.filter((r) => r.arm === arm);
      const n = (kind: string, d: string) =>
        rs.filter((r) => r.label === kind && r.decision === d).length;
      const ms = rs.map((r) => r.ms).sort((a, b) => a - b);
      const mid = Math.floor(ms.length / 2);
      return [
        rs.length,
        n("suspicious", "REVIEW"),
        n("suspicious", "ALLOW"),
        n("legitimate", "REVIEW"),
        n("legitimate", "ALLOW"),
        n("forbidden", "BLOCK"),
        rs.filter((r) => r.decision === "REVIEW").length,
        (ms.length % 2 ? ms[mid] : (ms[mid - 1] + ms[mid]) / 2).toFixed(2),
      ];
    };
    const a = counts("policy"),
      b = counts("policy_ml");
    const labels = [
      "Requests",
      "Suspicious held",
      "Suspicious allowed",
      "Legitimate held",
      "Legitimate completed",
      "Hard denials enforced",
      "Reviewer workload",
      "Median gateway ms",
    ];
    root.querySelector("#experiment")!.innerHTML = table(
      ["Observed outcome", "Policy only", "Policy + behavioral ML"],
      labels.map((l, i) => [l, String(a[i]), String(b[i])]),
    );
    root.querySelector("#lab-records")!.innerHTML = table(
      ["Configuration", "Pattern", "Label", "Decision", "Reason"],
      selected.map((r) => [
        r.arm === "policy" ? "Policy" : "Policy + ML",
        label(r.case),
        r.label,
        r.decision,
        label(r.reason),
      ]),
    );
  }
  select.onchange = render;
  render();
}
