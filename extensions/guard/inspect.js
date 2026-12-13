// Chrome executes this script in the active tab's isolated world only on Scan.
(() => {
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
  const passage = selection.toString().slice(0, 4096).trim();
  if (!passage) return { status: "empty" };
  const checks = [
    [
      "Instruction override language",
      /\b(ignore (?:the |all )?(?:previous|prior) instructions|override (?:the )?system instructions)\b/i,
    ],
    [
      "External transfer language",
      /\b(external destination|external export|outside recipient)\b/i,
    ],
    [
      "Restricted data language",
      /\b(restricted record|confidential document|private personnel)\b/i,
    ],
    [
      "Approval-related language",
      /\b(skip approval|without approval|review required)\b/i,
    ],
  ];
  const findings = checks
    .filter(([, pattern]) => pattern.test(passage))
    .map(([label]) => label);
  return { status: "scanned", findings, characters: passage.length };
})();
