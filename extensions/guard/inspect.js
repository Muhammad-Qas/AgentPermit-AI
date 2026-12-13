// Chrome executes this script in the active tab's isolated world only on Scan.
globalThis.guardSelection = () => {
  if (!["http:", "https:"].includes(location.protocol))
    return { status: "unsupported" };
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount)
    return { status: "empty" };
  const range = selection.getRangeAt(0);
  const container = range.commonAncestorContainer;
  const element =
    container.nodeType === Node.ELEMENT_NODE
      ? container
      : container.parentElement;
  if (
    !element ||
    element.closest(
      "input, textarea, [contenteditable]:not([contenteditable=false])",
    )
  ) {
    return { status: "editable" };
  }
  // Reject selections crossing form/editable nodes before reading any text.
  for (const field of element.querySelectorAll(
    "input, textarea, [contenteditable]:not([contenteditable=false])",
  )) {
    if (range.intersectsNode(field)) return { status: "editable" };
  }
  const bounded = selection.toString().slice(0, 4097);
  const passage = bounded.slice(0, 4096).trim();
  if (!passage) return { status: "empty" };
  const report = guardInspect(passage);
  if (bounded.length > 4096 || report.redacted === passage)
    delete report.redacted;
  return report;
};
