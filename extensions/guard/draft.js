(() => {
  // Search only explicitly identified composers on the active provider's top-level page.
  const adapters = {
    "chatgpt.com": [
      "#prompt-textarea",
      "[data-testid='composer-text-input']",
      "form[data-type='unified-composer']",
    ],
    "gemini.google.com": [
      "rich-textarea",
      "input-area-v2",
      ".ql-editor[role='textbox']",
      "[data-test-id='prompt-input']",
    ],
    "claude.ai": [
      "[data-testid='chat-input']",
      "[data-testid='chat-input-container']",
      ".ProseMirror[contenteditable]",
    ],
  };
  const selectors = adapters[location.hostname];
  if (location.protocol !== "https:" || !selectors)
    return { status: "unsupported" };
  const editable =
    "textarea,[contenteditable='true'],[contenteditable=''],[contenteditable='plaintext-only']";
  function locate() {
    const candidates = new Set();
    function add(editor) {
      if (
        !editor.matches(editable) ||
        editor.disabled ||
        editor.readOnly ||
        editor.closest(
          "[hidden],[inert],[aria-hidden='true'],[role='log'],[role='search'],article,[data-message-author-role]",
        )
      )
        return;
      if (
        !editor.checkVisibility({
          checkOpacity: true,
          checkVisibilityCSS: true,
        }) ||
        !editor.getClientRects().length
      )
        return;
      candidates.add(editor);
    }
    for (const node of document.querySelectorAll(selectors.join(","))) {
      add(node);
      for (const editor of node.querySelectorAll(editable)) add(editor);
      if (node.shadowRoot)
        for (const editor of node.shadowRoot.querySelectorAll(editable))
          add(editor);
    }
    if (!candidates.size && location.hostname === "chatgpt.com") {
      // The user may have a provider variant without stable composer selectors.
      // Corroborate the focused editing host with its local send control.
      const focus = document.activeElement;
      if (focus?.tagName === "DIV" && focus.isContentEditable &&
          !focus.closest("dialog,[role=dialog],nav,aside,[role=search]")) {
        let group = focus.parentElement;
        const send = 'button[data-testid="send-button"],button[aria-label="Send prompt" i],button[aria-label="Send message" i],button[aria-label="Send" i]';
        for (let depth = 0; group && depth < 7; depth++, group = group.parentElement) {
          if (group.matches("main,body,html,article,[role=main],[role=log],[data-message-author-role]")) break;
          const buttons = [...group.querySelectorAll(send)].filter(b => b.checkVisibility());
          if (buttons.length === 1 && !focus.contains(buttons[0])) {
            const peers = [...group.querySelectorAll(editable)].filter(e =>
              e !== focus && !focus.contains(e) && e.checkVisibility());
            if (!peers.length) add(focus);
            break;
          }
        }
      }
    }
    if (!candidates.size) {
      for (const editor of document.querySelectorAll(editable)) {
        const hint = [
          "aria-label",
          "placeholder",
          "data-placeholder",
          "aria-placeholder",
        ]
          .map((a) => editor.getAttribute(a) || "")
          .join(" ");
        if (
          /\b(?:send a message|message (?:chatgpt|claude|gemini)|ask (?:anything|gemini|claude)|enter (?:a |your )?prompt|reply to claude)\b/i.test(
            hint,
          )
        )
          add(editor);
      }
    }
    const roots = [...candidates].filter(
      (e) => ![...candidates].some((other) => other !== e && other.contains(e)),
    );
    return roots.length === 1 ? roots[0] : roots.length ? "ambiguous" : null;
  }
  function inspect(editor) {
    if (!editor || editor === "ambiguous")
      return { status: "unavailable", cause: editor || "missing" };
    const text =
      editor instanceof HTMLTextAreaElement ? editor.value : editor.innerText;
    if (!text.trim()) return { status: "empty" };
    return text.length > 4096 ? { status: "long" } : guardInspect(text);
  }
  const editor = locate();
  return editor
    ? inspect(editor)
    : new Promise((resolve) =>
        setTimeout(() => resolve(inspect(locate())), 250),
      );
})();
