(() => {
  if (
    location.protocol !== "https:" ||
    !["chatgpt.com", "claude.ai", "gemini.google.com"].includes(
      location.hostname,
    )
  )
    return "unsupported";
  if (globalThis.guardCompanion?.isConnected) return "open";
  const host = document.createElement("aside");
  const panel = host.attachShadow({ mode: "closed" });
  // Dock at the upper edge, away from the bottom composer. Small screens start collapsed.
  Object.assign(host.style, {
    position: "fixed",
    top: "max(8px,env(safe-area-inset-top))",
    right: "8px",
    zIndex: "2147483646",
    maxWidth: "calc(100vw - 16px)",
  });
  const part1 = document.createElement("style");
  panel.append(part1);
  part1.textContent = ":host{all:initial}section{box-sizing:border-box;width:min(258px,calc(100vw - 16px));max-height:40vh;overflow:auto;background:#f3f8ff;color:#192f50;border-radius:13px;box-shadow:0 4px 22px #193d6940;padding:11px;font:13px/1.4 system-ui}header{display:flex;gap:6px;align-items:center}b{margin-right:auto}i{display:inline-block;background:#3271ca;border-radius:50%;width:8px;height:8px}button{cursor:pointer;border:0;border-radius:7px;background:#dfedfc;color:#163861;font:600 12px system-ui;padding:6px 9px}button:focus-visible{outline:3px solid #196ac8}p{margin:8px 0}textarea{width:94%;min-height:48px}section:has([hidden]#body){width:auto}";
  const part2 = document.createElement("section");
  part2.setAttribute("aria-label", "AgentPermit local checker");
  panel.append(part2);
  const part3 = document.createElement("header");
  part2.append(part3);
  const part4 = document.createElement("i");
  part4.setAttribute("aria-hidden", "true");
  part3.append(part4);
  const part5 = document.createElement("b");
  part3.append(part5);
  part5.textContent = "AgentPermit Guard";
  const part6 = document.createElement("button");
  part6.setAttribute("id", "toggle");
  part6.setAttribute("aria-controls", "body");
  part3.append(part6);
  part6.textContent = "Collapse";
  const part7 = document.createElement("button");
  part7.setAttribute("id", "close");
  part7.setAttribute("aria-label", "Dismiss checker");
  part3.append(part7);
  part7.textContent = "\u00d7";
  const part8 = document.createElement("div");
  part8.setAttribute("id", "body");
  part2.append(part8);
  const part9 = document.createElement("p");
  part9.setAttribute("id", "status");
  part9.setAttribute("role", "status");
  part8.append(part9);
  part9.textContent = "Local selection check. This chat\u2019s tools run outside the gateway.";
  const part10 = document.createElement("button");
  part10.setAttribute("id", "scan");
  part8.append(part10);
  part10.textContent = "Scan selection";
  const part11 = document.createElement("button");
  part11.setAttribute("id", "redact");
  part11.setAttribute("hidden", "");
  part8.append(part11);
  part11.textContent = "Review redaction";
  const part12 = document.createElement("textarea");
  part12.setAttribute("id", "copy");
  part12.setAttribute("aria-label", "Masked text for manual copying");
  part12.setAttribute("readonly", "");
  part12.setAttribute("hidden", "");
  part8.append(part12);
  const el = (id) => panel.getElementById(id);
  function fold(collapsed) {
    el("body").hidden = collapsed;
    el("toggle").textContent = collapsed ? "Expand" : "Collapse";
    el("toggle").setAttribute("aria-expanded", String(!collapsed));
  }
  fold(innerWidth < 560);
  el("toggle").onclick = () => fold(!el("body").hidden);
  el("scan").onmousedown = (e) => e.preventDefault();
  el("scan").onclick = (e) => {
    if (!e.isTrusted) return;
    const report = globalThis.guardSelection();
    el("status").textContent =
      report.status === "scanned"
        ? (report.findings.join(" · ") || "No supported indicators") +
          ". " +
          report.advice
        : "Select ordinary page text outside editable fields.";
    el("copy").value = report.redacted || "";
    el("copy").hidden = true;
    el("redact").hidden = !report.redacted;
  };
  el("redact").onclick = () => {
    el("copy").hidden = false;
    el("copy").focus();
    el("copy").select();
  };
  function position() {
    const box = host.getBoundingClientRect();
    const editors = [...document.querySelectorAll("textarea,[contenteditable=true],[contenteditable=plaintext-only]")];
    const obstacles = editors.map(e => (e.closest("form,rich-textarea,input-area-v2") || e).getBoundingClientRect());
    for (const y of [8, Math.max(8,innerHeight-box.height-8)]) {
      if (obstacles.every(r => !r.width || r.right < box.left || r.bottom <= y || r.top >= y+box.height)) {
        host.style.top = y+"px"; break;
      }
    }
  }
  const resize = new ResizeObserver(position);
  resize.observe(host); resize.observe(document.documentElement);
  el("close").onclick = () => {resize.disconnect(); host.remove();};
  document.body.append(host);
  globalThis.guardCompanion = host;
  return "open";
})();
