const origin = "http://127.0.0.1:8000";
const el = (id) => document.getElementById(id);
const explanation = {
  DESTINATION_DENIED: "The destination is outside the permitted boundary",
  RESOURCE_DENIED: "The agent has no permission for the requested resource",
  ROLE_DENIED: "This agent’s role cannot use the requested tool",
  POLICY_OK: "The request passed permission and behavioral checks",
  HIGH_ML_RISK: "Recent activity reached the threshold for a human review",
  MODEL_UNAVAILABLE:
    "Behavioral assessment was unavailable, so the gateway held the request",
  QUOTA_EXCEEDED: "The agent reached its request limit",
};
let key = "",
  records = [],
  generation = 0,
  timer,
  pending;
function render() {
  const visible = records.filter(
    (e) => el("filter").value === "All" || el("filter").value === e.decision,
  );
  const area = el("events");
  const expanded = new Set(
    Array.from(area.querySelectorAll("details[open]"), (row) => row.dataset.id),
  );
  area.replaceChildren();
  if (!visible.length)
    area.textContent = key
      ? "No matching events in this session’s scope."
      : "Connect to view events.";
  for (const event of visible) {
    const row = document.createElement("details"),
      title = document.createElement("summary"),
      info = document.createElement("p");
    row.dataset.id = String(event.id);
    row.open = expanded.has(row.dataset.id);
    row.dataset.decision = event.decision;
    title.textContent =
      event.decision +
      " · " +
      event.agent +
      " · " +
      event.tool.replaceAll("_", " ") +
      " · " +
      event.resource_id;
    const risk =
      event.score == null
        ? "No score recorded."
        : "Behavioral score " +
          event.score.toFixed(2) +
          " against a review threshold of " +
          event.threshold.toFixed(2) +
          ".";
    info.textContent =
      new Date(event.ts * 1000).toLocaleString() +
      " · " +
      event.phase +
      ". " +
      (explanation[event.reason] ??
        event.reason.replaceAll("_", " ").toLowerCase()) +
      ". " +
      risk +
      " Outcome: " +
      event.execution +
      ". Policy " +
      event.policy_version +
      ". Request " +
      event.request_id;
    row.append(title, info);
    area.append(row);
  }
}
function stop(message) {
  generation++;
  clearTimeout(timer);
  pending?.abort();
  key = "";
  records = [];
  el("duration").textContent = "";
  el("pair").hidden = false;
  el("totals").textContent = "Activity counts unavailable.";
  el("scope").replaceChildren();
  el("inventory").hidden = true;
  render();
  el("disconnect").hidden = true;
  el("state").textContent = message;
}
function showSnapshot(data) {
  const changed =
    records.length !== data.events.length ||
    records[0]?.id !== data.events[0]?.id;
  records = data.events;
  if (changed || !records.length) render();
  const cards = ["ALLOW", "REVIEW", "BLOCK"].map((decision) => {
    const card = document.createElement("div"),
      count = document.createElement("strong");
    count.textContent = String(
      decision === "REVIEW"
        ? data.pending_reviews
        : records.filter((event) => event.decision === decision).length,
    );
    card.dataset.decision = decision;
    card.append(
      count,
      document.createTextNode(
        { ALLOW: "Allowed", REVIEW: "In review", BLOCK: "Blocked" }[decision],
      ),
    );
    return card;
  });
  el("totals").replaceChildren(...cards);
  el("inventory").hidden = false;
  const lines = data.access.agents.map(
    (a) => a.label + " · " + a.agent + " · " + a.status,
  );
  for (const g of data.access.grants) {
    const state = g.revoked
      ? "revoked"
      : g.expires <= Date.now() / 1000
        ? "expired"
        : "granted";
    lines.push(
      g.agent +
        " · " +
        g.task_id +
        " · " +
        g.tool +
        " · " +
        g.resource_id +
        " · " +
        state +
        " · ends " +
        new Date(g.expires * 1000).toLocaleString(),
    );
  }
  if (!data.access.grants.length)
    lines.push(
      "No temporary resource grants in this view. Base role and document permissions still apply.",
    );
  el("scope").replaceChildren(
    ...lines.map((line) => {
      const p = document.createElement("p");
      p.textContent = line;
      return p;
    }),
  );
}
async function poll() {
  const current = generation;
  if (!key) return;
  pending = new AbortController();
  try {
    const r = await fetch(origin + "/api/guard/activity", {
      headers: { Authorization: "Bearer " + key },
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.any([pending.signal, AbortSignal.timeout(5000)]),
    });
    if (current !== generation) return;
    if (r.status === 410)
      return stop("Guard session expired. Create a new pairing code.");
    if (r.status === 401 || r.status === 403)
      return stop(
        (await r.json()).detail || "Workspace authorization ended. Pair again.",
      );
    if (!r.ok) throw Error("gateway");
    const data = await r.json();
    if (current !== generation) return;
    el("pair").hidden = true;
    showSnapshot(data);
    const minutes = Math.max(
      0,
      Math.ceil((data.expires - Date.now() / 1000) / 60),
    );
    el("duration").textContent =
      minutes <= 3
        ? "Session expires soon · " + minutes + " min remaining"
        : "Read-only session · " + minutes + " min remaining";
    el("state").textContent =
      "Connected · " +
      data.role +
      " · project " +
      data.project +
      (data.agent ? " · agent " + data.agent : "") +
      " · pending reviews " +
      data.pending_reviews +
      " · checked " +
      new Date().toLocaleTimeString();
  } catch (error) {
    if (current !== generation) return;
    el("duration").textContent = "";
    records = [];
    el("scope").replaceChildren();
    el("inventory").hidden = true;
    el("totals").textContent = "Activity counts unavailable.";
    render();
    el("state").textContent =
      error.message === "gateway"
        ? "Gateway responded but activity is unavailable. Retrying."
        : "Network connection to the local gateway failed. Retrying.";
  }
  if (current === generation)
    timer = setTimeout(poll, document.hidden ? 15000 : 3500);
}
el("pair").onsubmit = async (e) => {
  e.preventDefault();
  stop("Connecting…");
  const current = generation,
    code = el("code").value.trim();
  el("code").value = "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(code))
    return stop("Enter the connection code from Browser Guard.");
  try {
    const granted = await chrome.permissions.request({
      origins: ["http://127.0.0.1/*"],
    });
    if (current !== generation) return;
    if (!granted) return stop("Local gateway access was declined.");
    const response = await fetch(origin + "/api/guard/connect", {
      method: "POST",
      headers: { Authorization: "Bearer " + code },
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    const body = await response.json();
    if (current !== generation) return;
    if (!response.ok) return stop(body.detail || "Pairing failed.");
    key = body.token;
    el("disconnect").hidden = false;
    void poll();
  } catch {
    if (current === generation)
      stop(
        "Gateway connection failed. Check local site permission and start the launcher.",
      );
  }
};
el("totals").textContent = "Activity counts unavailable.";
el("filter").onchange = render;
el("disconnect").onclick = () =>
  stop(
    "Disconnected. Revoke the code in the workspace to invalidate it everywhere.",
  );
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (
    sender.id !== chrome.runtime.id ||
    sender.url !== chrome.runtime.getURL("popup.html")
  )
    return;
  if (msg.type === "focus-connection") {
    (key ? el("disconnect") : el("code")).focus();
    return;
  }
  if (msg.type !== "guard-counts") return;
  if (!key) {
    reply({ message: "Gateway disconnected" });
    return;
  }
  const current = generation;
  fetch(origin + "/api/guard/activity", {
    headers: { Authorization: "Bearer " + key },
    credentials: "omit",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  })
    .then(async (r) => {
      if (!r.ok || generation !== current)
        return {
          message:
            r.status === 410 ? "Session expired" : "Connection unavailable",
        };
      const data = await r.json();
      if (generation !== current) return { message: "Gateway disconnected" };
      return {
        message: "Gateway connected",
        counts: [
          data.events.filter((e) => e.decision === "ALLOW").length,
          data.pending_reviews,
          data.events.filter((e) => e.decision === "BLOCK").length,
        ],
      };
    })
    .then(reply, () => reply({ message: "Gateway unreachable" }));
  return true;
});
window.addEventListener("pagehide", () => stop("Disconnected."));
