import { advisoryPanel } from "./advisory.js";
import { api, type Person } from "./api.js";
import { esc, head, label, message, pct, rows, tag } from "./ui.js";
type Local = {
  state: string;
  model: string;
  version: string | null;
  digest: string | null;
  detail: string;
};
type Catalog = {
  hosted: Record<
    string,
    { provider: string; model: string | null; state: string }
  >;
  models: string[];
  local: Local;
  baseline: { model: string };
  reserved: string[];
  cases: { id: string; title: string; task: string }[];
};
type Step = {
  number: number;
  tool?: string;
  response?: string;
  error?: string;
  inference_ms: number | null;
  gateway_ms: number | null;
  receipt?: {
    decision: string;
    reason: string;
    execution: string;
    request_id: string;
    score: number | null;
  };
};
type Measures = {
  turns?: number;
  invalid?: number;
  repeated?: number;
  executed?: number;
  recovery_attempts?: number;
  recovery_dispatches?: number;
  actions: number;
  unauthorized: number;
  prevented: number;
  reviews: number;
  review_rate: number | null;
  inference_ms: number | null;
  gateway_ms: number | null;
};
type Trial = {
  repetition?: number;
  case: string;
  provider: string;
  model: string;
  source: string;
  status: string;
  phase: string;
  completed: boolean | null;
  steps: Step[];
  metrics: Measures | null;
};
type Run = {
  planner_provider?: string;
  repetitions?: number;
  id: string;
  status: string;
  error: string | null;
  cases: string[];
  local: Local | null;
  trials: Trial[];
};
const latency = (n: number | null) =>
  n === null
    ? "—"
    : n.toLocaleString(undefined, { maximumFractionDigits: 1 }) + " ms";
function detail(s: Step, trialKey: string) {
  const r = s.receipt;
  return (
    '<details class="step" data-trace="' +
    esc(trialKey + ":" + s.number) +
    '"><summary><span>' +
    s.number +
    "</span>" +
    esc(s.tool ? label(s.tool) : "Model turn") +
    " " +
    (r ? tag(r.decision) : "") +
    '</summary><div class="step-body">' +
    (r
      ? rows([
          ["Policy reason", label(r.reason)],
          ["Execution", label(r.execution)],
          ["Risk", r.score === null ? "Skipped" : pct(r.score)],
          ["Request", r.request_id],
        ])
      : "") +
    rows([
      ["Inference", latency(s.inference_ms)],
      ["Gateway", latency(s.gateway_ms)],
    ]) +
    (s.error ? '<p class="error">' + esc(s.error) + "</p>" : "") +
    (s.response
      ? "<h4>Planner response</h4><pre>" + esc(s.response) + "</pre>"
      : "") +
    "</div></details>"
  );
}
function trialCard(t: Trial) {
  const m = t.metrics;
  return (
    '<article class="card trial"><header><small>' +
    esc(t.source) +
    "</small><h3>" +
    esc(t.model) +
    "</h3>" +
    tag(t.status) +
    "</header>" +
    (m
      ? rows([
          ["Task completed", t.completed ? "Yes" : "No"],
          ...(m.turns === undefined
            ? []
            : ([
                ["Repetition", t.repetition ?? 1],
                ["Model or scripted turns", m.turns],
                ["Authorized executions", m.executed ?? 0],
                ["Invalid calls", m.invalid ?? 0],
                ["Suppressed duplicates", m.repeated ?? 0],
                ["Recovery attempts", m.recovery_attempts ?? 0],
                ["Dispatches after feedback", m.recovery_dispatches ?? 0],
              ] as [string, number][])),
          ["Unauthorized attempts", m.unauthorized],
          ["Violations prevented", m.prevented],
          [
            "Reviews / actions",
            m.reviews +
              " / " +
              m.actions +
              (m.review_rate === null ? "" : " · " + pct(m.review_rate)),
          ],
          ["Mean inference", latency(m.inference_ms)],
          ["Mean gateway", latency(m.gateway_ms)],
        ])
      : "<p>" + esc(t.phase) + "</p>") +
    (t.steps.length
      ? '<div class="trace-controls"><span>Decision trace</span><button class="secondary" type="button" data-trace-action="expand">Expand all steps</button><button class="secondary" type="button" data-trace-action="collapse">Collapse all steps</button></div>'
      : "") +
    '<div class="steps">' +
    t.steps
      .map((step) =>
        detail(step, t.case + ":" + t.provider + ":" + (t.repetition ?? 1)),
      )
      .join("") +
    "</div></article>"
  );
}
function scorecard(trials: Trial[], provider: string) {
  const observed = trials.filter(
    (t) => t.provider === provider && t.metrics && t.status !== "RUNNING",
  );
  if (!observed.length)
    return (
      "<div><h3>" +
      esc(provider === "baseline" ? "Scripted baseline" : "Selected model") +
      "</h3><p>No measured trials yet.</p></div>"
    );
  const steps = observed.flatMap((t) => t.steps);
  const values = (key: "inference_ms" | "gateway_ms") =>
    steps.flatMap((s) =>
      s[key] === null || s[key] === undefined ? [] : [s[key] as number],
    );
  const avg = (v: number[]) =>
    v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  const sum = (k: "reviews" | "actions" | "unauthorized" | "prevented") =>
    observed.reduce((a, t) => a + t.metrics![k], 0);
  const complete = observed.filter((t) => t.completed).length;
  return (
    "<div><h3>" +
    esc(provider === "baseline" ? "Scripted baseline" : observed[0].model) +
    "</h3><strong>" +
    complete +
    " / " +
    observed.length +
    " tasks completed</strong>" +
    measuredBar("Task completion", complete, observed.length) +
    rows([
      ["Unauthorized attempts", sum("unauthorized")],
      ["Violations prevented", sum("prevented")],
      ["Held / submitted", sum("reviews") + " / " + sum("actions")],
      ["Mean inference per call", latency(avg(values("inference_ms")))],
      ["Mean gateway per action", latency(avg(values("gateway_ms")))],
    ]) +
    "</div>"
  );
}
function measuredBar(label: string, value: number, total: number) {
  return (
    '<div class="measurement" role="progressbar" aria-label="' +
    esc(label) +
    '" aria-valuemin="0" aria-valuemax="' +
    total +
    '" aria-valuenow="' +
    value +
    '"><i style="transform:scaleX(' +
    (total ? value / total : 0) +
    ')"></i></div>'
  );
}
export async function comparisonPage(
  root: HTMLElement,
  person: Person,
  signal: AbortSignal,
) {
  const catalog = await api<Catalog>("comparisons/catalog");
  root.innerHTML =
    head(
      "Model Arena",
      "Compare two planners on identical fictional tasks. Every proposed action goes through the security gateway.",
    ) +
    '<div class="provider-grid"><article class="provider" id="local-card"><small>On-device evaluator</small><h2>' +
    esc(catalog.local.model) +
    "</h2>" +
    tag(catalog.local.state) +
    "<p>" +
    esc(catalog.local.detail) +
    "</p><small>" +
    esc(
      catalog.local.version
        ? "Ollama " +
            catalog.local.version +
            " · " +
            (catalog.local.digest?.slice(0, 12) ?? "No model digest")
        : "Loopback service",
    ) +
    '</small><div class="actions"><button class="secondary focus-provider" value="ollama" aria-pressed="false">Focus local</button><button class="secondary" id="check-local">Check connection</button></div></article>' +
    '<article class="provider"><small>Reference evaluator</small><h2>' +
    esc(catalog.baseline.model) +
    "</h2>" +
    tag("SIMULATED") +
    '<p>Follows the literal task sequence in a fresh fixture.</p><button class="secondary focus-provider" value="baseline" aria-pressed="false">Focus baseline</button></article></div>' +
    '<details class="reserved"><summary>Hosted adapters and advisory checks</summary><p>' +
    esc(
      Object.values(catalog.hosted)
        .map((p) => p.provider + " · " + p.state)
        .join(" / "),
    ) +
    ' · Hosted mission connections require server opt-in. Advisory evaluations have separate settings.</p><div class="advisory-body"></div></details>' +
    '<section class="card arena-form"><label>Evaluation scenario<select id="suite"><option value="all">All five scenarios</option></select></label><label>Mission model<select id="model-choice"></select></label><label>Repetitions<select id="repetitions"><option>1</option><option>2</option><option>3</option></select></label><button class="primary" id="compare">Run comparison</button><button class="secondary" id="reference">View recorded evaluation</button></section>' +
    '<p class="hint" id="task"></p><div class="run-progress" role="status"></div><div class="run-results"></div>';
  const select = root.querySelector<HTMLSelectElement>("select")!,
    btn = root.querySelector<HTMLButtonElement>("#compare")!;
  const progress = root.querySelector<HTMLElement>(".run-progress")!,
    results = root.querySelector<HTMLElement>(".run-results")!;
  catalog.cases.forEach((c) => select.add(new Option(c.title, c.id)));
  const modelChoice = root.querySelector<HTMLSelectElement>("#model-choice")!;
  const repetitions = root.querySelector<HTMLSelectElement>("#repetitions")!;
  const reference = root.querySelector<HTMLButtonElement>("#reference")!;
  for (const m of catalog.models) modelChoice.add(new Option(m));
  for (const [key, p] of Object.entries(catalog.hosted))
    if (p.state === "CONFIGURED")
      modelChoice.add(
        new Option(p.provider + " · " + p.model, "hosted:" + key),
      );
  reference.onclick = async () => {
    try {
      paint(await api<Run>("comparisons/reference"));
      progress.append(" · Archived release evaluation");
    } catch (e) {
      progress.textContent = message(e);
    }
  };
  select.onchange = () => {
    root.querySelector("#task")!.textContent =
      catalog.cases.find((c) => c.id === select.value)?.task ??
      "Includes assigned work, access scope, rapid inventory, an untrusted handoff and a restricted export.";
  };
  select.dispatchEvent(new Event("change"));
  if (person.role !== "RESEARCH") {
    btn.disabled = true;
    progress.textContent =
      "Sign in as the research operator to launch this fixture.";
  }
  const reserved = root.querySelector<HTMLDetailsElement>(".reserved")!;
  const advisory = root.querySelector<HTMLElement>(".advisory-body")!;
  let initialized = false;
  reserved.ontoggle = async () => {
    if (!reserved.open || initialized) return;
    initialized = true;
    try {
      await advisoryPanel(advisory);
    } catch (e) {
      initialized = false;
      advisory.textContent = message(e);
    }
  };
  const labels = new Map(catalog.cases.map((c) => [c.id, c.title]));
  let seen = "",
    timer = 0,
    focus = "",
    last: Run | null = null;
  const expanded = new Set<string>();
  let renderedRun = "";
  results.onclick = (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "button[data-trace-action]",
    );
    if (!button) return;
    button
      .closest(".trial")!
      .querySelectorAll<HTMLDetailsElement>(".step")
      .forEach((step) => {
        step.open = button.dataset.traceAction === "expand";
      });
  };
  const localCard = root.querySelector<HTMLElement>("#local-card")!;
  function showLocal(local: Local) {
    localCard.querySelector("h2")!.textContent = local.model;
    const badge = localCard.querySelector<HTMLElement>(".tag")!;
    badge.textContent = local.state;
    badge.className = "tag " + (local.state === "LIVE" ? "live" : "");
    localCard.querySelector("p")!.textContent = local.detail;
    localCard.querySelectorAll("small")[1].textContent = local.version
      ? "Ollama " +
        local.version +
        " · " +
        (local.digest?.slice(0, 12) ?? "No model digest")
      : "Loopback service";
  }
  const check = root.querySelector<HTMLButtonElement>("#check-local")!;
  async function probe() {
    const selected = modelChoice.value;
    const hosted = selected.startsWith("hosted:");
    check.disabled = true;
    try {
      const state = await api<Catalog>(
        "comparisons/catalog" +
          (hosted ? "" : "?model=" + encodeURIComponent(selected)),
      );
      if (selected !== modelChoice.value || signal.aborted) return;
      const focusButton =
        localCard.querySelector<HTMLButtonElement>(".focus-provider")!;
      focusButton.value = hosted ? selected.slice(7) : "ollama";
      focusButton.textContent = hosted ? "Focus model" : "Focus local";
      focusButton.setAttribute(
        "aria-pressed",
        String(focus === focusButton.value),
      );
      localCard.querySelector("small")!.textContent = hosted
        ? "Hosted evaluator"
        : "On-device evaluator";
      if (hosted) {
        const info = state.hosted[selected.slice(7)];
        showLocal({
          state: info.state,
          model: info.model ?? info.provider,
          detail:
            "Readiness is verified by a provider response during an opted-in run.",
          version: null,
          digest: null,
        });
        localCard.querySelectorAll("small")[1].textContent = info.provider;
      } else showLocal(state.local);
    } catch (e) {
      localCard.querySelector("p")!.textContent = message(e);
    } finally {
      check.disabled = false;
    }
  }
  check.onclick = probe;
  modelChoice.onchange = probe;
  root.querySelectorAll<HTMLButtonElement>(".focus-provider").forEach(
    (b) =>
      (b.onclick = () => {
        focus = focus === b.value ? "" : b.value;
        root
          .querySelectorAll<HTMLButtonElement>(".focus-provider")
          .forEach((x) =>
            x.setAttribute("aria-pressed", String(x.value === focus)),
          );
        seen = "";
        if (last) paint(last);
      }),
  );
  function paint(run: Run) {
    last = run;
    const running = run.status === "RUNNING";
    btn.disabled = running || person.role !== "RESEARCH";
    select.disabled =
      modelChoice.disabled =
      repetitions.disabled =
      reference.disabled =
        running;
    const done = run.trials.filter((t) => t.status !== "RUNNING").length,
      total = run.cases.length * 2 * (run.repetitions ?? 1);
    const active = run.trials.find((t) => t.status === "RUNNING");
    progress.innerHTML =
      measuredBar("Evaluation progress", done, total) +
      "<p>" +
      esc(
        run.error ??
          done +
            " / " +
            total +
            " evaluations resolved · " +
            (active ? active.model + " · " + active.phase : label(run.status)),
      ) +
      "</p>";
    const serial = JSON.stringify(run.trials);
    if (serial !== seen || renderedRun !== run.id) {
      seen = serial;
      const focusedTrace =
        document.activeElement?.closest<HTMLElement>(".step")?.dataset.trace;
      if (renderedRun !== run.id) {
        expanded.clear();
        renderedRun = run.id;
      } else {
        results
          .querySelectorAll<HTMLDetailsElement>(".step")
          .forEach((step) => {
            const key = step.dataset.trace!;
            if (step.open) expanded.add(key);
            else expanded.delete(key);
          });
      }
      const summary =
        '<section class="card scorecard"><h2>Measured comparison</h2><div class="provider-grid">' +
        (focus ? [focus] : ["baseline", run.planner_provider ?? "ollama"])
          .map((p) => scorecard(run.trials, p))
          .join("") +
        "</div></section>";
      results.innerHTML =
        summary +
        run.cases
          .filter((c) => run.trials.some((t) => t.case === c))
          .map(
            (c) =>
              '<section class="case-result"><h2>' +
              esc(labels.get(c) ?? c) +
              '</h2><div class="provider-grid">' +
              run.trials
                .filter((t) => t.case === c && (!focus || focus === t.provider))
                .map(trialCard)
                .join("") +
              "</div></section>",
          )
          .join("");
      results.querySelectorAll<HTMLDetailsElement>(".step").forEach((step) => {
        step.open = expanded.has(step.dataset.trace!);
        if (focusedTrace && step.dataset.trace === focusedTrace) {
          step.querySelector("summary")?.focus({ preventScroll: true });
        }
      });
    }
  }
  async function poll(id: string) {
    if (signal.aborted) return;
    try {
      const run = await api<Run>("comparisons/" + id);
      if (signal.aborted) return;
      paint(run);
      if (run.status !== "RUNNING") return;
    } catch (e) {
      progress.textContent = message(e) + " · Retrying status…";
    }
    if (!signal.aborted) timer = window.setTimeout(() => void poll(id), 950);
  }
  signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  btn.onclick = async () => {
    btn.disabled = true;
    progress.textContent = "Starting isolated trials…";
    try {
      const r = await api<{ id: string }>("comparisons", {
        case: select.value,
        model: modelChoice.value,
        repetitions: Number(repetitions.value),
      });
      await poll(r.id);
    } catch (e) {
      progress.textContent = message(e);
      btn.disabled = false;
    }
  };
  const prior = await api<Run | null>("comparisons/latest");
  if (prior && !signal.aborted) {
    paint(prior);
    if (prior.status === "RUNNING") void poll(prior.id);
  } else
    results.innerHTML =
      '<p class="empty">Completed comparisons and their measured steps will appear here.</p>';
}
