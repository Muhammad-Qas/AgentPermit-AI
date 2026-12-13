(() => {
  const composers = {
    "chatgpt.com": "#prompt-textarea",
    "claude.ai": "[contenteditable=true].ProseMirror",
    "gemini.google.com": "rich-textarea [contenteditable=true]",
  };
  const selector = composers[location.hostname];
  if (location.protocol !== "https:" || !selector)
    return { status: "unsupported" };
  const editors = [...document.querySelectorAll(selector)].filter(
    (e) =>
      e.getClientRects().length &&
      (e instanceof HTMLTextAreaElement || e.isContentEditable),
  );
  if (editors.length !== 1) return { status: "unavailable" };
  const editor = editors[0],
    value =
      editor instanceof HTMLTextAreaElement ? editor.value : editor.innerText;
  if (!value.trim()) return { status: "empty" };
  if (value.length > 4096) return { status: "long" };
  return guardInspect(value);
})();
