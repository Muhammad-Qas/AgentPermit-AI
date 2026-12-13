const scan = document.querySelector("#scan");
const result = document.querySelector("#result");
const messages = {
  empty: "Select a passage of page text first.",
  unsupported: "Open a regular HTTP or HTTPS page to scan a selection.",
  editable: "Select ordinary page text outside editable fields.",
};
scan.addEventListener("click", async () => {
  document.dispatchEvent(new CustomEvent("guard-preview", { detail: "" }));
  scan.disabled = true;
  result.textContent = "Checking the selected passage…";
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["detect.js", "inspect.js", "selection.js"],
    });
    const scanResult = frame?.result;
    document.dispatchEvent(
      new CustomEvent("guard-preview", { detail: scanResult?.redacted || "" }),
    );
    if (scanResult?.status === "scanned") {
      const findings = scanResult.findings.length
        ? scanResult.findings.join(" · ")
        : "No supported risk indicators detected";
      result.textContent =
        findings +
        " (" +
        scanResult.characters +
        " characters checked). " +
        scanResult.advice;
    } else {
      result.textContent = messages[scanResult?.status] ?? messages.unsupported;
    }
  } catch {
    result.textContent =
      "This tab cannot be inspected. Try a regular web page.";
  } finally {
    scan.disabled = false;
    result.scrollIntoView?.({block:"nearest"});
  }
});
