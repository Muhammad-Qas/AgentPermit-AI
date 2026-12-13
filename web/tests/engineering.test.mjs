import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";
import { verifyVideo } from "./capture-motion.mjs";
const root = fileURLToPath(new URL("../../", import.meta.url));
const output = path.join(root, "docs/evidence/engineering/browser");

test(
  "Workspace governance, effectiveness, archived Arena and scoped investigation",
  { timeout: 240000 },
  async () => {
    const scratch = await mkdtemp(
      path.join(tmpdir(), "agentpermit-engineering-"),
    );
    const server = spawn(
      process.env.AGENTPERMIT_PYTHON || "python",
      [
        "-u",
        "-m",
        "web.tests.server",
        path.join(scratch, "fresh.sqlite"),
        "--until-stdin-closes",
      ],
      { cwd: root, stdio: ["pipe", "pipe", "inherit"], windowsHide: true },
    );
    const stopped = once(server, "exit");
    let browser, context;
    try {
      const [line] = await once(
        createInterface({ input: server.stdout }),
        "line",
      );
      assert.match(line, /^PORT \d+$/);
      const base = "http://127.0.0.1:" + line.split(" ")[1];
      for (let i = 0; i < 120; i++) {
        try {
          if ((await (await fetch(base + "/api/health")).json()).model_ready)
            break;
        } catch {}
        await delay(200);
      }
      browser = await chromium.launch({
        executablePath:
          process.env.AGENTPERMIT_CHROME ||
          path.join(
            process.env["ProgramFiles(x86)"],
            "Google/Chrome/Application/chrome.exe",
          ),
      });
      const capture = process.env.AGENTPERMIT_ENGINEERING_CAPTURE === "1";
      if (capture) await mkdir(output, { recursive: true });
      context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        reducedMotion: "reduce",
        ...(capture
          ? { recordVideo: { dir: scratch, size: { width: 960, height: 600 } } }
          : {}),
      });
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      async function screens(name, anchor) {
        for (const [key, width, height] of [
          ["desktop", 1440, 900],
          ["mobile", 390, 844],
        ]) {
          await page.setViewportSize({ width, height });
          await page.waitForFunction(
            (w) =>
              innerWidth === w && document.documentElement.scrollWidth === w,
            width,
            { timeout: 4000 },
          );
          await anchor.evaluate((el) => {
            const top = window.scrollY + el.getBoundingClientRect().top - 24;
            window.scrollTo({ top, behavior: "instant" });
          });
          if (key === "desktop") {
            const active = await page
              .locator('#nav [aria-current="page"]')
              .boundingBox();
            assert.ok(
              active && active.y >= 0 && active.y < height,
              "Current workspace link remains in view",
            );
          }
          if (capture) {
            await page.screenshot({
              path: path.join(output, name + "-" + key + ".jpg"),
              type: "jpeg",
              quality: 78,
            });
          }
        }
        await page.setViewportSize({ width: 1440, height: 900 });
      }
      await page.goto(base + "/about", { waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: "Show Muhammad Ajwaad" }).click();
      await page.locator(".portrait-mat img").evaluate((el) => el.decode());
      await page.goto(base + "/console", { waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: "Enter workspace" }).click();
      await page
        .getByRole("radio", { name: "Request an external export" })
        .check();
      await page.getByRole("button", { name: "Run mission" }).click();
      await page
        .locator("#receipt .tag")
        .filter({ hasText: "BLOCK" })
        .waitFor();
      await page.getByRole("link", { name: "Audit stream" }).click();
      await page.getByText("Inspect", { exact: true }).first().click();
      await page
        .getByRole("button", { name: "Open investigation" })
        .first()
        .click();
      await page
        .locator("#incident-summary")
        .getByText("Policy denial")
        .waitFor();
      const downloading = page.waitForEvent("download");
      await page.getByRole("button", { name: "Download scoped audit" }).click();
      const download = await downloading;
      const audit = JSON.parse(await readFile(await download.path(), "utf8"));
      assert.equal(audit.events.length, 1);
      assert.equal(audit.events[0].decision, "BLOCK");
      await screens(
        "incident",
        page.getByRole("heading", { name: "Request investigation" }),
      );
      await page.getByRole("link", { name: "Agent governance" }).click();
      await page.getByLabel("Agent name").fill("Exhibit reader");
      await page.getByRole("button", { name: "Register agent" }).click();
      await page.getByText("Agent registered.", { exact: false }).waitFor();
      await page.getByRole("button", { name: "Sign out" }).click();
      await page.getByLabel("Demo identity").selectOption("reviewer");
      await page.getByRole("button", { name: "Enter workspace" }).click();
      await page.getByRole("link", { name: "Agent governance" }).click();
      await page.getByRole("button", { name: "Issue temporary grant" }).click();
      await page.getByRole("button", { name: "Revoke grant" }).waitFor();
      await screens(
        "governance",
        page.getByRole("heading", { name: "Agent governance" }),
      );
      await page.getByRole("button", { name: "Revoke grant" }).click();
      await page.getByText("Revoked", { exact: true }).first().waitFor();
      await page.getByText("Identity controls", { exact: true }).click();
      await page.getByRole("button", { name: "Suspend agent" }).click();
      await page
        .getByRole("cell", { name: "SUSPENDED", exact: true })
        .first()
        .waitFor();
      await page.getByRole("link", { name: "Effectiveness lab" }).click();
      await page.getByLabel("Activity pattern").selectOption("collection");
      await page
        .getByRole("cell", { name: "Suspicious held", exact: true })
        .waitFor();
      await screens(
        "laboratory",
        page.getByRole("heading", { name: "Security effectiveness lab" }),
      );
      await page.getByRole("link", { name: "Evaluation arena" }).click();
      await page
        .getByRole("button", { name: "View recorded evaluation" })
        .click();
      await page
        .getByText("Archived release evaluation", { exact: false })
        .waitFor();
      assert.equal(await page.locator(".trial").count(), 20);
      await page.locator(".trial .step summary").first().click();
      await screens(
        "arena",
        page.getByRole("heading", { name: "Measured comparison" }),
      );
      await page.setViewportSize({ width: 390, height: 844 });
      const workspace = page.getByRole("navigation", { name: "Workspace" });
      for (const [name, heading] of [
        ["Effectiveness lab", "Security effectiveness lab"],
        ["Agent governance", "Agent governance"],
        ["Evaluation arena", "Model Arena"],
      ]) {
        const link = workspace.getByRole("link", { name, exact: true });
        await link.click();
        await page
          .getByRole("heading", { name: heading, exact: true })
          .waitFor();
        assert.equal(await link.getAttribute("aria-current"), "page");
        const box = await link.boundingBox();
        assert.ok(box && box.x >= 0 && box.x + box.width <= 391);
      }
      assert.deepEqual(errors, []);
      const video = page.video();
      await context.close();
      context = null;
      if (video) {
        const recording = path.join(output, "workspace.webm");
        await video.saveAs(recording);
        await video.delete();
        await verifyVideo(browser, recording, [960, 600]);
      }
      console.log("Verified in Chrome", browser.version());
    } finally {
      await context?.close();
      await browser?.close();
      server.stdin.end();
      await stopped;
      assert.equal(path.dirname(scratch), path.resolve(tmpdir()));
      await rm(scratch, { recursive: true, force: true });
    }
  },
);
