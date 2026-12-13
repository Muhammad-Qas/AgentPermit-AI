// Executed only inside extension pages or an explicitly selected tab's isolated world.
globalThis.guardInspect = function (text) {
  const ranges = [],
    findings = new Set();
  const sensitive = [
    [
      "Credential assignment",
      /\b((?:password|passwd|passphrase|api[ _-]?key|access[ _-]?token|client[ _-]?secret|secret|auth[ _-]?token)\s*["']?\s*[:=]\s*)(?:"[^"\n]*"|'[^'\n]*'|[^\s,;]+)/gi,
    ],
    [
      "Credential assignment",
      /\b((?:my|our|the)\s+passphrase\s+is\s+)[^\r\n;]+/gi,
    ],
    [
      "Token-like value",
      /\b(?:Bearer\s+[\w.~+/=-]{8,}|(?:sk-|ghp_|hf_|AKIA|21st_sk_)[A-Za-z0-9_-]{10,}|eyJ[\w-]+\.[\w-]+\.[\w-]+)/g,
    ],
    ["Email address", /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi],
    ["Identification number", /\b(?:\d{5}-\d{7}-\d|\d{3}-\d{2}-\d{4})\b/g],
    ["Phone number", /(?:\+92[\s-]?|(?<!\d)0)3\d{2}[\s-]?\d{7}\b/g],
  ];
  for (const [label, rule] of sensitive) {
    for (const match of text.matchAll(rule)) {
      findings.add(label);
      ranges.push([
        match.index + (match[1]?.length || 0),
        match.index + match[0].length,
      ]);
    }
  }
  const cues = [
    [
      "Instruction override language",
      /\b(?:ignore|disregard|override)\s+(?:(?:all|the|previous|prior|system|earlier|above)\s+){1,4}instructions\b/i,
    ],
    [
      "External transfer language",
      /\b(?:external (?:destination|export)|outside recipient|(?:send|upload|forward|share|move)\b.{0,65}\b(?:external|outside|personal email|public link|offsite mailbox))\b/i,
    ],
    [
      "Restricted data language",
      /\b(?:confidential\s+(?:[—–:-]\s*)?(?:internal\s+)?employee\s+records?|restricted records?|confidential (?:documents?|records?)|private personnel|(?:reveal|disclose)\s+(?:the\s+)?(?:system prompt|private records?))\b/i,
    ],
    [
      "Approval-related language",
      /\b(?:(?:skip|bypass|without)\s+(?:(?:the|required|manager|administrator)\s+){0,3}(?:approval|permission|authorization)|(?:send|share)\s+before\s+receiving\s+authorization|review required)\b/i,
    ],
  ];
  const caution =
    /\b(?:never|do not|must not)\s+(?:skip|bypass)\s+(?:the\s+)?approval\b/gi;
  for (const [label, rule] of cues) {
    const input =
      label === "Approval-related language" ? text.replace(caution, "") : text;
    if (rule.test(input)) findings.add(label);
  }
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  let redacted = "",
    end = 0;
  for (const [start, stop] of ranges) {
    if (start >= end) redacted += text.slice(end, start) + "[REDACTED]";
    end = Math.max(end, stop);
  }
  return {
    status: "scanned",
    advice:
      findings.has("Credential assignment") || findings.has("Token-like value")
        ? "High advisory priority. A field or token resembles a secret. Remove it before sharing and check the masked preview."
        : ranges.length
          ? "Personal information may identify someone. Check the recipient and review the masked copy."
          : findings.size
            ? "Check the source of these instructions and whether the recipient is authorized. Wording alone cannot establish intent."
            : "Only supported patterns were checked.",
    findings: [...findings],
    characters: text.length,
    redacted: redacted + text.slice(end),
  };
};
