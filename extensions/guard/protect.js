const get = (id) => document.getElementById(id);
function preview(text) {
  get("safe").hidden = !text;
  get("preview").value = text;
}
document.addEventListener("guard-preview", (event) => preview(event.detail));
function show(report) {
  preview("");
  if (report?.status !== "scanned") {
    const reasons = {
      empty: "No unsent text to inspect.",
      long: "Use a passage of 4,096 characters or fewer.",
      unsupported:
        "Draft scanning supports ChatGPT, Claude and Gemini. Use paste on other sites.",
    };
    get("result").textContent =
      reasons[report?.status] ||
      "No supported visible composer found. Use paste to inspect a passage.";
    return;
  }
  get("result").textContent =
    (report.findings.join(" · ") || "No configured indicators matched") +
    " (" +
    report.characters +
    " characters checked). Review before copying. Matches are advisory.";
  preview(report.redacted);
}
get("manual").onclick = () => {
  const text = get("paste").value;
  show(
    text.length > 4096
      ? { status: "long" }
      : text.trim()
        ? guardInspect(text)
        : { status: "empty" },
  );
};
get("paste").oninput = () => preview("");
get("companion").onclick = async () => {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["detect.js", "inspect.js", "companion.js"],
    });
    get("result").textContent =
      frame.result === "open"
        ? "Checker open. Select a passage, then choose Check selection. Dismiss it at any time."
        : "The on-page checker supports ChatGPT, Claude and Gemini.";
  } catch {
    get("result").textContent = "Checker unavailable on this tab.";
  }
};
get("draft").onclick = async () => {
  preview("");
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["detect.js", "draft.js"],
    });
    show(frame.result);
  } catch {
    show(null);
  }
};
get("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(get("preview").value);
    get("result").textContent = "Reviewed text copied. Nothing was submitted.";
  } catch {
    get("preview").select();
    get("result").textContent = "Copy the selected preview manually.";
  }
};
