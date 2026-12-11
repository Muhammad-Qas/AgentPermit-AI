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
    const server = spawn(python, ["-u", "-m", "web.tests.server", db], {
      cwd: root,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const stopped = once(server, "exit");
    t.after(async () => {
      server.kill();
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
    await page.goto(base);
    await page
      .getByRole("heading", { name: "Built for secure AI agents." })
      .waitFor();
    await fits();
    await capture("landing");
    await page.getByRole("link", { name: "Explore live demo" }).click();
    await page.getByRole("button", { name: "Enter workspace" }).click();
    await page.getByRole("heading", { name: "Mission lab" }).waitFor();
    const receipt = page.locator("#receipt");
    async function mission(name, decision) {
      await page.getByLabel("Scenario").selectOption({ label: name });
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
    await page.getByRole("link", { name: "Model evidence" }).click();
    await page.getByText("Held-out F1", { exact: true }).waitFor();
    await page.getByRole("link", { name: "Evaluation arena" }).click();
    await page.getByRole("button", { name: "Evaluate case" }).click();
    await page.getByRole("cell", { name: "simulated", exact: true }).waitFor();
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
    await fits();
    await capture("mobile-audit");
    await page
      .getByRole("link", { name: "AgentPermit AI", exact: true })
      .click();
    await fits();
    await capture("mobile-landing");
    assert.deepEqual(errors, []);
    console.log(
      "Chrome",
      browser.version(),
      "verified policy block, real-model hold, approval, audit and 390px layout.",
    );
  },
);
