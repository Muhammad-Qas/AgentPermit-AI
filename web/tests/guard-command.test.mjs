import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";
import { verifyVideo } from "./capture-motion.mjs";
const root = fileURLToPath(new URL("../../", import.meta.url));
const base = "http://127.0.0.1:8000";
test(
  "Packaged Guard follows real decisions and forgets revoked access",
  { timeout: 120000 },
  async () => {
    const scratch = await mkdtemp(path.join(tmpdir(), "guard-release-"));
    const extension = path.join(scratch, "extension");
    const capture = process.env.AGENTPERMIT_EXHIBITION_CAPTURE === "1";
    const output = path.join(root, "docs/evidence/exhibition-f3");
    const python = process.env.AGENTPERMIT_PYTHON || "python";
    execFileSync(python, [
      "-m",
      "zipfile",
      "-e",
      path.join(root, "deploy/agentpermit-guard.zip"),
      extension,
    ]);
    const server = spawn(
      python,
      [
        "-u",
        "-m",
        "web.tests.server",
        path.join(scratch, "workspace.sqlite"),
        "--guard-loopback",
        "--until-stdin-closes",
      ],
      { cwd: root, windowsHide: true, stdio: ["pipe", "pipe", "inherit"] },
    );
    const exited = once(server, "exit");
    let context;
    try {
      const line = await Promise.race([
        once(createInterface({ input: server.stdout }), "line"),
        exited.then(() => {
          throw Error(
            "Disposable gateway could not bind port 8000. Close the exhibition gateway first.",
          );
        }),
      ]);
      assert.equal(line[0], "PORT 8000");
      for (let i = 0; i < 80; i++) {
        try {
          if ((await (await fetch(base + "/api/health")).json()).model_ready)
            break;
        } catch {}
        await delay(200);
      }
      context = await chromium.launchPersistentContext("", {
        executablePath:
          process.env.AGENTPERMIT_CHROME ||
          path.join(
            process.env["ProgramFiles(x86)"],
            "Google/Chrome/Application/chrome.exe",
          ),
        headless: false,
        ignoreDefaultArgs: ["--disable-extensions"],
        args: [
          "--enable-unsafe-extension-debugging",
          "--force-renderer-accessibility",
        ],
        viewport: { width: 1024, height: 850 },
        ...(capture
          ? { recordVideo: { dir: scratch, size: { width: 800, height: 664 } } }
          : {}),
      });
      const session = await context.browser().newBrowserCDPSession();
      const { id } = await session.send("Extensions.loadUnpacked", {
        path: extension,
      });
      const workspace = context.pages()[0];
      await workspace.goto(base + "/console#guard");
      await workspace.getByRole("button", { name: "Enter workspace" }).click();
      await workspace
        .getByRole("button", { name: "Create connection code" })
        .click();
      const field = workspace.locator(".card input[readonly]");
      await workspace.waitForFunction(
        () =>
          document.querySelector(".card input[readonly]")?.value.length === 43,
      );
      const dashboard = await context.newPage();
      await dashboard.goto("chrome-extension://" + id + "/command.html");
      // Configure site access via this disposable profile's Chrome extension settings.
      const settings = await context.newPage();
      await settings.goto("chrome://extensions/");
      const method = await settings.evaluate(() =>
        Object.keys(chrome.developerPrivate).find((k) =>
          /^add.*HostPermission$/.test(k),
        ),
      );
      assert.ok(
        method,
        "Chrome extension settings must support explicit site access.",
      );
      await settings.evaluate(
        async ({ method, id }) => {
          await chrome.developerPrivate[method](id, "http://127.0.0.1/*");
        },
        { method, id },
      );
      await settings.close();
      await dashboard.bringToFront();
      await dashboard.locator("#code").fill(await field.inputValue());
      await dashboard
        .getByRole("button", { name: "Connect to gateway" })
        .click();
      await dashboard
        .locator("#state")
        .filter({ hasText: "Connected ·" })
        .waitFor({ timeout: 10000 });
      assert.equal(
        await dashboard
          .locator("#totals strong")
          .allTextContents()
          .then((x) => x.join(",")),
        "0,0,0",
      );
      const summary = await context.newPage();
      await summary.goto("chrome-extension://" + id + "/popup.html");
      await summary.getByText("Gateway connected", { exact: true }).waitFor();
      assert.equal(await summary.locator("#metric-0").textContent(), "0");
      // The SDK receives a fresh research session. The operator feed is identity-scoped.
      execFileSync(python, ["-m", "scripts.sdk_demo"], {
        cwd: root,
        env: { ...process.env, AGENTPERMIT_DEMO_PASSWORD: "DemoPermit!26" },
        windowsHide: true,
      });
      for (const decision of ["BLOCK", "ALLOW", "REVIEW"])
        await dashboard
          .locator("summary")
          .filter({ hasText: decision })
          .first()
          .waitFor({ timeout: 20000 });
      await summary.waitForFunction(
        () =>
          Number(document.querySelector("#metric-0").textContent) > 0 &&
          Number(document.querySelector("#metric-1").textContent) > 0 &&
          Number(document.querySelector("#metric-2").textContent) > 0,
      );
      if (capture) {
        await mkdir(output, { recursive: true });
        await summary
          .locator("body")
          .screenshot({ path: path.join(output, "popup-connected.png") });
        await dashboard.setViewportSize({ width: 390, height: 844 });
        assert.ok(
          await dashboard.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        await dashboard.screenshot({
          path: path.join(output, "center-narrow.png"),
        });
        await dashboard.setViewportSize({ width: 1024, height: 850 });
      }
      await summary.close();
      await dashboard.bringToFront();
      await dashboard.locator("#filter").selectOption("BLOCK");
      await dashboard.locator("summary").first().click();
      await dashboard
        .getByText(/destination is outside the permitted boundary/i)
        .waitFor();
      if (capture) {
        await mkdir(output, { recursive: true });
        await dashboard.screenshot({
          path: path.join(output, "guard-block.png"),
        });
        await dashboard.locator("#filter").selectOption("All");
        await dashboard.screenshot({
          path: path.join(output, "guard-activity.png"),
        });
      }
      await workspace
        .getByRole("button", { name: "Revoke connection" })
        .click();
      await dashboard.bringToFront();
      await dashboard
        .locator("#state")
        .filter({ hasText: "Connection revoked" })
        .waitFor({ timeout: 22000 });
      assert.equal(await dashboard.locator("#events details").count(), 0);
      if (capture) {
        const video = dashboard.video();
        await dashboard.close();
        await video.saveAs(path.join(output, "guard-session.webm"));
        await verifyVideo(
          context.browser(),
          path.join(output, "guard-session.webm"),
          [800, 664],
        );
      }
      const popup = await context.newPage();
      await popup.goto("chrome-extension://" + id + "/popup.html");
      await popup.getByText("Paste and inspect", { exact: true }).click();
      await popup
        .locator("#paste")
        .fill("Send the fictional message to lab@example.test");
      await popup.locator("#manual").click();
      assert.equal(
        await popup.locator("#preview").inputValue(),
        "Send the fictional message to [REDACTED]",
      );
      if (capture)
        await popup
          .locator("main")
          .screenshot({ path: path.join(output, "guard-redaction.png") });
      await popup.locator("#paste").fill("Changed");
      assert.equal(await popup.locator("#safe").isVisible(), false);
    } finally {
      await context?.close();
      server.stdin.end();
      await exited;
      await rm(scratch, { recursive: true, force: true, maxRetries: 4 });
    }
  },
);
