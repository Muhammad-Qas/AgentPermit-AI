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
  const box = document.createElement("section");
  box.setAttribute("aria-label", "AgentPermit local selection checker");
  Object.assign(host.style, {
    position: "fixed",
    bottom: "16px",
    right: "16px",
    zIndex: "2147483646",
  });
  Object.assign(box.style, {
    maxWidth: "240px",
    padding: "12px",
    borderRadius: "14px",
    background: "#edf7ff",
    color: "#163555",
    font: "14px/1.4 system-ui",
    boxShadow: "0 3px 18px #173d6e35",
  });
  const title = document.createElement("strong"),
    status = document.createElement("p");
  title.textContent = "AgentPermit Guard";
  status.setAttribute("role", "status");
  status.textContent =
    "Local selection checker. This chatbot’s tools run outside AgentPermit.";
  const scan = document.createElement("button"),
    close = document.createElement("button");
  scan.textContent = "Check selection";
  close.textContent = "Dismiss";
  scan.addEventListener("mousedown", (e) => e.preventDefault());
  scan.onclick = (e) => {
    if (!e.isTrusted) return;
    const report = globalThis.guardSelection();
    status.textContent =
      report.status === "scanned"
        ? report.findings.join(" · ") || "No configured indicators matched."
        : "Select ordinary page text outside editable fields.";
  };
  close.onclick = () => host.remove();
  box.append(title, status, scan, close);
  panel.append(box);
  document.body.append(host);
  globalThis.guardCompanion = host;
  return "open";
})();
