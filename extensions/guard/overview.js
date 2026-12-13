const centerUrl = chrome.runtime.getURL("command.html");
const contexts = () =>
  chrome.runtime.getContexts({ documentUrls: [centerUrl] });
async function openCenter(settings) {
  const [center] = await contexts();
  if (center && center.tabId >= 0) {
    await chrome.tabs.update(center.tabId, { active: true });
    await chrome.windows.update(center.windowId, { focused: true });
    if (settings)
      await chrome.runtime
        .sendMessage({ type: "focus-connection" })
        .catch(() => {});
  } else
    await chrome.tabs.create({ url: centerUrl + (settings ? "#pair" : "") });
  window.close();
}
document.querySelector("#settings").onclick = () => openCenter(true);
document.querySelector(".open-center").onclick = (e) => {
  e.preventDefault();
  void openCenter(false);
};
async function refresh() {
  let snapshot;
  try {
    const centers = await contexts();
    if (centers.length === 1)
      snapshot = await chrome.runtime.sendMessage({ type: "guard-counts" });
    if (centers.length > 1)
      snapshot = { message: "Open one security center to view counts" };
  } catch {
    /* A closed center has no live connection. */
  }
  const state = document.getElementById("connection");
  state.textContent = snapshot?.message || "Gateway disconnected";
  state.dataset.online = String(Boolean(snapshot?.counts));
  for (let i = 0; i < 3; i++)
    document.getElementById("metric-" + i).textContent =
      snapshot?.counts?.[i] ?? "—";
}
void refresh();
const timer = setInterval(refresh, 3500);
window.addEventListener("pagehide", () => clearInterval(timer));
