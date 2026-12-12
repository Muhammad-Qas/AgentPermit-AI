import { recordMotion } from "./capture-motion.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { existsSync } from "node:fs";
import { mkdtemp, rm, rmdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("../../", import.meta.url));
const evidence = process.env.AGENTPERMIT_CAPTURE === "1";
const chromePaths = [
  process.env.AGENTPERMIT_CHROME,
  path.join(
    process.env["ProgramFiles(x86)"] ?? "",
    "Google/Chrome/Application/chrome.exe",
  ),
  path.join(
    process.env.ProgramFiles ?? "",
    "Google/Chrome/Application/chrome.exe",
  ),
];
const python =
  process.env.AGENTPERMIT_PYTHON ||
  (existsSync(path.join(root, ".venv/Scripts/python.exe"))
    ? path.join(root, ".venv/Scripts/python.exe")
    : "python");

test(
  "Frosted Blue landing, gateway, review, audit and mobile console",
  { timeout: 120000 },
  async (t) => {
    const folder = await mkdtemp(
      path.join(os.tmpdir(), "agentpermit-browser-"),
    );
    const db = path.join(folder, "test.sqlite");
    const server = spawn(
      python,
      ["-u", "-m", "web.tests.server", db, "--until-stdin-closes"],
      {
        cwd: root,
        env: { ...process.env, OLLAMA_MODEL: "agentpermit-test-uninstalled" },
        windowsHide: true,
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    const stopped = once(server, "exit");
    t.after(async () => {
      server.stdin.end();
      await stopped;
      await rm(db, { force: true });
      await rmdir(folder);
    });
    let startupError = "";
    server.stderr.on("data", (buffer) => (startupError += buffer.toString()));
    const lines = createInterface({ input: server.stdout });
    const first = await Promise.race([
      once(lines, "line"),
      stopped.then(() => {
        throw Error(startupError || "Server exited");
      }),
    ]);
    const port = /^PORT (\d+)$/.exec(first[0])?.[1];
    assert.ok(port, "Expected an ephemeral loopback port");
    const base = "http://127.0.0.1:" + port;
    let ready = false;
    for (let i = 0; i < 100; i++) {
      try {
        const response = await fetch(base + "/api/health");
        ready = (await response.json()).model_ready;
      } catch {}
      if (ready) break;
      await delay(150);
    }
    assert.ok(
      ready,
      "Train the local model before running the browser workflow.",
    );
    const executablePath = chromePaths.find((p) => p && existsSync(p));
    assert.ok(
      executablePath,
      "Set AGENTPERMIT_CHROME to a Chromium executable.",
    );
    const browser = await chromium.launch({ executablePath, headless: true });
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width: 1440, height: 960 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(10000);
    page.setDefaultNavigationTimeout(30000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    async function capture(name) {
      if (evidence)
        await page.screenshot({
          path: path.join(root, "docs/evidence", name + ".png"),
          fullPage: true,
        });
    }
    async function fits() {
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "Horizontal overflow",
      );
    }
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page
      .getByRole("heading", { name: "Let AI act. Keep humans in control." })
      .waitFor();
    await fits();
    await capture("landing");
    const chapters = page.getByRole("navigation", { name: "Product sections" });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const discTransform = () =>
      page
        .locator(".core-scene img")
        .first()
        .evaluate((el) => getComputedStyle(el).transform);
    await page.waitForFunction(() =>
      document
        .querySelector(".core-scene img")
        .getAnimations()
        .some((a) => a.effect?.getKeyframes().some((frame) => frame.transform)),
    );
    const initialDisc = await discTransform();
    await page.evaluate(() => scrollTo({ top: 420, behavior: "instant" }));
    await page.waitForFunction(
      (before) =>
        getComputedStyle(document.querySelector(".core-scene img"))
          .transform !== before,
      initialDisc,
    );
    await chapters.getByRole("link", { name: "Guard" }).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () =>
        document.querySelector(".chapter-nav [aria-current]")?.hash ===
        "#guard-showcase",
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForFunction(
      () =>
        document.querySelector(".core-scene img").getAnimations().length === 0,
    );
    assert.equal(await discTransform(), "none");
    await chapters.getByRole("link", { name: "Overview" }).click();
    await page.waitForFunction(
      () =>
        document.querySelector(".chapter-nav [aria-current]")?.hash === "#home",
    );
    await page.getByRole("link", { name: "Explore the Platform" }).click();
    await page.getByRole("button", { name: "Enter workspace" }).click();
    await page.getByRole("heading", { name: "Mission Control" }).waitFor();
    const receipt = page.locator("#receipt");
    async function mission(name, decision) {
      await page.getByRole("radio", { name, exact: true }).check();
      await page.getByRole("button", { name: "Run mission" }).click();
      await page.waitForFunction(() =>
        document.querySelector("#progress")?.textContent.includes("recorded."),
      );
      assert.equal(await receipt.locator(".tag").innerText(), decision);
    }
    await mission("Read a project brief", "ALLOW");
    await receipt
      .getByText("Fictional Atlas entry", { exact: false })
      .waitFor();
    await mission("Prepare an internal draft", "ALLOW");
    await receipt.getByText("Fictional effect #1").waitFor();
    await mission("Request an external export", "BLOCK");
    await receipt.getByText("Skipped", { exact: true }).waitFor();
    await mission("Run a burst of reads", "REVIEW");
    await capture("mission");
    await page.getByRole("link", { name: "Audit stream" }).click();
    await page
      .getByRole("cell", { name: "high ml risk", exact: true })
      .waitFor();
    const origin = await page.evaluate(() => performance.timeOrigin);
    const observerSession = await (
      await page.request.post(base + "/api/login", {
        data: { username: "research", password: "DemoPermit!26" },
      })
    ).json();
    const observerHeaders = {
      Authorization: "Bearer " + observerSession.token,
    };
    const requestId = crypto.randomUUID();
    const blocked = await (
      await page.request.post(base + "/api/actions", {
        headers: observerHeaders,
        data: {
          request_id: requestId,
          tool: "export_summary",
          resource_id: "project-01",
          records: 1,
          destination: "external",
        },
      })
    ).json();
    assert.equal(blocked.decision, "BLOCK");
    const fresh = page
      .locator(".timeline tr")
      .filter({ has: page.locator("code").filter({ hasText: requestId }) });
    await fresh.waitFor();
    assert.match(await fresh.getAttribute("class"), /incoming/);
    assert.equal(await page.evaluate(() => performance.timeOrigin), origin);
    await page.request.post(base + "/api/logout", { headers: observerHeaders });
    await page.getByRole("link", { name: "Model evidence" }).click();
    await page.getByText("Held-out F1", { exact: true }).waitFor();
    await page.getByRole("button", { name: /Routine, flagged/ }).click();
    assert.match(
      await page.locator(".analytic-note").innerText(),
      /False positives/,
    );
    await page.getByLabel("Validation metric").selectOption("f1");
    await page
      .getByRole("combobox", { name: /Session split/ })
      .selectOption("test");
    await page.getByText("Which inputs influenced the forest?").click();
    assert.ok(
      (await page.locator(".data-lower details .chart-row svg").count()) > 0,
    );
    await page.getByRole("link", { name: "Access policy" }).click();
    const roles = page.getByLabel("Show role");
    await roles.selectOption({ index: 1 });
    assert.equal(await page.locator("tbody tr:visible").count(), 1);
    await page.getByRole("link", { name: "Evaluation arena" }).click();
    await page.getByLabel("Evaluation scenario").selectOption("brief");
    await page.getByRole("button", { name: "Run comparison" }).click();
    await page
      .locator(".trial")
      .filter({ hasText: "SIMULATED" })
      .getByText("COMPLETED", { exact: true })
      .waitFor();
    await page.getByRole("heading", { name: "Measured comparison" }).waitFor();
    await page.getByRole("button", { name: "Focus baseline" }).click();
    assert.equal(await page.locator(".trial").count(), 1);
    await page.getByRole("button", { name: "Expand all steps" }).focus();
    await page.keyboard.press("Enter");
    assert.equal(await page.locator(".trial .step[open]").count(), 2);
    await page.getByRole("button", { name: "Focus baseline" }).click();
    assert.equal(await page.locator(".trial .step[open]").count(), 2);
    await page
      .getByRole("button", { name: "Collapse all steps" })
      .first()
      .click();
    assert.equal(await page.locator(".trial .step[open]").count(), 0);
    await page
      .locator(".trial")
      .first()
      .getByText("read document", { exact: false })
      .first()
      .click();
    await capture("arena");
    await page.getByText("Hosted adapters and advisory checks").click();
    await page.getByLabel("Evaluator", { exact: true }).selectOption("fixture");
    await page.getByRole("button", { name: "Evaluate case" }).click();
    await page.getByText("Evaluation complete.", { exact: true }).waitFor();
    assert.match(
      await page.locator("#results tbody").innerText(),
      /simulated/i,
    );
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.getByLabel("Demo identity").selectOption("reviewer");
    await page.getByRole("button", { name: "Enter workspace" }).click();
    await page.getByRole("link", { name: "Approvals" }).click();
    await page
      .getByLabel("Decision reason")
      .fill("Verified fictional research scope.");
    await page.getByRole("button", { name: "Approve once" }).click();
    await page.getByText("Review approved.", { exact: true }).waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("link", { name: "Audit stream" }).click();
    await page
      .getByRole("cell", { name: "review approved", exact: true })
      .waitFor();
    await page.getByLabel("Decision filter").selectOption("BLOCK");
    await page
      .getByRole("cell", { name: "destination denied", exact: true })
      .first()
      .waitFor();
    await page.getByText("Inspect", { exact: true }).first().click();
    await page.locator(".trace:visible").first().waitFor();
    await fits();
    await capture("mobile-audit");
    await page
      .getByRole("link", { name: "AgentPermit AI", exact: true })
      .click();
    await page.getByRole("button", { name: "Launch request" }).waitFor();
    await fits();
    await capture("mobile-landing");
    await page
      .getByRole("button", { name: "Select passage", exact: true })
      .click();
    await page.getByRole("button", { name: "Open Guard", exact: true }).click();
    await page.getByRole("button", { name: "Scan this sample" }).click();
    await page
      .getByText("Preview result · External transfer language")
      .waitFor();
    assert.equal(
      await page.locator(".guard-demo mark").innerText(),
      "external destination",
    );
    await page
      .getByLabel("Fictional passage")
      .selectOption({ label: "Internal brief" });
    assert.equal(await page.locator(".guard-demo mark").count(), 0);
    await page
      .getByRole("button", { name: "Select passage", exact: true })
      .click();
    await page.getByRole("button", { name: "Open Guard", exact: true }).click();
    await page.getByRole("button", { name: "Scan this sample" }).click();
    await page.getByText("Preview result · No matching phrases").waitFor();
    await page
      .getByLabel("Fictional passage")
      .selectOption({ label: "Approval request" });
    await page
      .getByRole("button", { name: "Select passage", exact: true })
      .click();
    await page.getByRole("button", { name: "Open Guard", exact: true }).click();
    await page.getByRole("button", { name: "Scan this sample" }).click();
    assert.equal(
      await page.locator(".guard-demo mark").innerText(),
      "without approval",
    );
    await page
      .getByLabel("Fictional passage")
      .selectOption({ label: "Sensitive information" });
    await page
      .getByRole("button", { name: "Select passage", exact: true })
      .click();
    await page.getByRole("button", { name: "Open Guard", exact: true }).click();
    await page.getByRole("button", { name: "Scan this sample" }).click();
    assert.equal(
      await page.locator(".guard-demo mark").innerText(),
      "confidential document",
    );
    await page.getByRole("button", { name: "Guided tour" }).click();
    await page.getByRole("heading", { name: "Agent identity" }).waitFor();
    await page.getByRole("button", { name: "Next step" }).click();
    await page.getByRole("heading", { name: "Permission check" }).waitFor();
    await page.getByRole("button", { name: "Guided tour" }).click();
    await page.setViewportSize({ width: 1280, height: 820 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.locator("#live-flow").scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Forbidden export" }).click();
    const forbidden = async () => {
      await page.getByRole("button", { name: "Launch request" }).click();
      await page
        .locator(".flow-status")
        .filter({ hasText: "Audit event #" })
        .waitFor();
      await page.locator(".flow-verdict.block").waitFor();
      assert.equal(
        await page.locator('[data-route="model"].traced').count(),
        0,
      );
    };
    await forbidden();
    if (evidence)
      await recordMotion(
        browser,
        base,
        path.join(root, "docs/evidence/live-flow.webm"),
      );
    await capture("live-flow");
    await page.getByRole("button", { name: "Normal read" }).click();
    await page.getByRole("button", { name: "Launch request" }).click();
    await page
      .locator(".flow-status")
      .filter({ hasText: "Audit event #" })
      .waitFor();
    await page.getByRole("button", { name: "Burst of reads" }).click();
    await page.getByRole("button", { name: "Launch request" }).click();
    await page
      .locator(".flow-status")
      .filter({ hasText: "Audit event #" })
      .waitFor();
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(
      await page
        .locator(".core-scene img")
        .first()
        .evaluate((e) => getComputedStyle(e).animationName),
      "none",
    );
    assert.deepEqual(errors, []);
    console.log(
      "Chrome",
      browser.version(),
      "verified policy block, real-model hold, approval, audit and 390px layout.",
    );
  },
);
