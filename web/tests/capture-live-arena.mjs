import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const evidence = fileURLToPath(
  new URL("../../docs/evidence/", import.meta.url),
);
const { run } = JSON.parse(
  await readFile(path.join(evidence, "local-comparison.json"), "utf8"),
);
assert.equal(run.status, "FINISHED");
assert.equal(run.local.state, "LIVE");
const executablePath =
  process.env.AGENTPERMIT_CHROME ??
  path.join(
    process.env["ProgramFiles(x86)"],
    "Google/Chrome/Application/chrome.exe",
  );
const browser = await chromium.launch({ executablePath });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    reducedMotion: "reduce",
  });
  await page.goto("http://127.0.0.1:8000/console");
  await page.getByLabel("Demo identity").selectOption("research");
  await page.getByRole("button", { name: "Enter workspace" }).click();
  const latest = page.waitForResponse((r) =>
    r.url().endsWith("/api/comparisons/latest"),
  );
  await page.getByRole("link", { name: "Evaluation arena" }).click();
  assert.equal(
    (await (await latest).json()).id,
    run.id,
    "Displayed run must match the exported evidence",
  );
  await page
    .locator("#local-card")
    .getByText("LIVE", { exact: true })
    .waitFor();
  const report = page.locator(".scorecard");
  await report.waitFor();
  await page.screenshot({ path: path.join(evidence, "arena-live.png") });
  await report.screenshot({ path: path.join(evidence, "arena-results.png") });
  await page.getByRole("button", { name: "Focus local" }).click();
  assert.equal(await page.locator(".trial").count(), run.cases.length);
  await page.locator(".trial .step summary").first().click();
  assert.match(
    await page.locator(".trial .step[open]").first().innerText(),
    /function|assistant/i,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.getByRole("link", { name: "Browser Guard" }).click();
  await page.getByRole("heading", { name: "AgentPermit Guard" }).waitFor();
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.screenshot({ path: path.join(evidence, "guard.png") });
  await page.getByRole("button", { name: "Sign out" }).click();
  console.log(
    "Chrome verified live run",
    run.id,
    "and its desktop and mobile presentation.",
  );
} finally {
  await browser.close();
}
