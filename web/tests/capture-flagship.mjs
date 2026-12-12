// Capture real UI states from a disposable SQLite backup. The live workspace stays untouched.
import assert from "node:assert/strict";
import { recordMotion, recordShowcase } from "./capture-motion.mjs";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { mkdir, mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("../../", import.meta.url));
const output = path.join(root, "docs/evidence/creative/release");
const python = process.env.AGENTPERMIT_PYTHON || "python";
const executablePath =
  process.env.AGENTPERMIT_CHROME ||
  path.join(
    process.env["ProgramFiles(x86)"],
    "Google/Chrome/Application/chrome.exe",
  );
const scratch = await mkdtemp(path.join(tmpdir(), "agentpermit-evidence-"));
const db = path.join(scratch, "snapshot.sqlite");
await mkdir(output, { recursive: true });
execFileSync(
  python,
  [
    "-c",
    "import sqlite3,sys; src=sqlite3.connect(sys.argv[1], uri=True); dst=sqlite3.connect(sys.argv[2]); src.backup(dst); dst.close(); src.close()",
    "file:instance/atlas.sqlite?mode=ro",
    db,
  ],
  { cwd: root, windowsHide: true },
);
const server = spawn(
  python,
  ["-u", "-m", "web.tests.server", db, "--until-stdin-closes"],
  {
    cwd: root,
    stdio: ["pipe", "pipe", "inherit"],
    windowsHide: true,
  },
);
const stopped = once(server, "exit");
let browser;
try {
  const [line] = await Promise.race([
    once(createInterface({ input: server.stdout }), "line"),
    stopped.then(() => {
      throw Error("Fixture failed to start");
    }),
  ]);
  assert.match(line, /^PORT \d+$/);
  const base = "http://127.0.0.1:" + line.split(" ")[1];
  for (let i = 0; i < 120; i++) {
    try {
      if ((await (await fetch(base + "/api/health")).json()).model_ready) break;
    } catch {}
    await delay(250);
  }
  browser = await chromium.launch({ executablePath });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(30000);
  page.setDefaultNavigationTimeout(60000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  async function pair(name) {
    for (const width of [320, 768, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      );
      // Chrome applies its screenshot viewport restoration and responsive layout asynchronously.
      // Report the offending rendered elements if horizontal overflow persists.
      await page
        .waitForFunction(
          (target) =>
            innerWidth === target &&
            document.documentElement.scrollWidth === target,
          width,
          { timeout: 2000 },
        )
        .catch(() => {});
      const overflow = await page.evaluate(() => {
        if (document.documentElement.scrollWidth <= innerWidth) return [];
        return [
          String(document.documentElement.scrollWidth),
          ...[...document.querySelectorAll("body *")]
            .filter(
              (el) =>
                el.getBoundingClientRect().right > innerWidth + 0.5 &&
                el.getBoundingClientRect().width > 0,
            )
            .slice(0, 15)
            .map(
              (el) =>
                el.tagName +
                "." +
                el.className +
                " @ " +
                Math.round(el.getBoundingClientRect().right),
            ),
        ];
      });
      assert.deepEqual(overflow, [], name + " overflow at " + width);
    }
    for (const [device, width, height] of [
      ["desktop", 1440, 900],
      ["wide", 1920, 1080],
      ["mobile", 390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      );
      const box = await page.evaluate(() => {
        const e = document.querySelector(".frame") ?? document.documentElement;
        const s = getComputedStyle(e);
        return [
          document.documentElement.scrollWidth,
          innerWidth,
          e.offsetLeft ?? 0,
          e.getBoundingClientRect().width,
          parseFloat(s.borderLeftWidth),
          parseFloat(s.borderRadius),
        ];
      });
      assert.deepEqual(
        box,
        [width, width, 0, width, 0, 0],
        name + " " + device + " canvas",
      );
      await page.screenshot({
        path: path.join(output, name + "-" + device + ".jpg"),
        fullPage: true,
        type: "jpeg",
        quality: 78,
      });
    }
    await page.setViewportSize({ width: 1440, height: 960 });
    console.log("Captured", name);
  }
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.getByRole("navigation", { name: "Journey chapters" }).waitFor();
  await pair("explore");
  await page
    .getByRole("button", { name: "Show Suman Ayaz", exact: true })
    .focus();
  await page.getByRole("link", { name: "Suman Ayaz on LinkedIn" }).waitFor();
  assert.match(await page.locator(".person-detail").innerText(), /24BSCS125/);
  await page
    .getByRole("button", { name: "Show Muhammad Ajwaad", exact: true })
    .click();
  assert.match(
    await page.locator(".portrait-mat img").getAttribute("src"),
    /ajwaad.jpg$/,
  );
  await page
    .getByRole("button", { name: "Show Dujana Saeed", exact: true })
    .click();
  assert.equal(await page.locator(".initial-portrait").innerText(), "DS");
  await page
    .getByRole("button", { name: "Show Muhammad Qas", exact: true })
    .click();
  assert.equal(
    await page
      .getByRole("link", { name: "Muhammad Qas on GitHub" })
      .getAttribute("href"),
    "https://github.com/Muhammad-Qas",
  );
  await page
    .locator(".people-stage")
    .screenshot({ path: path.join(output, "team-spotlight.jpg") });
  await page.getByRole("link", { name: "About the project" }).click();
  await page.getByRole("heading", { name: "Meet the innovators." }).waitFor();
  await pair("about");
  const mobile = await browser.newContext({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  try {
    const touchPage = await mobile.newPage();
    await touchPage.goto(base + "/about");
    for (const [name, roll, photo] of [
      ["Muhammad Qas", "103", true],
      ["Muhammad Ajwaad", "106", true],
      ["Suman Ayaz", "125", false],
      ["Dujana Saeed", "105", false],
      ["Muhammad Faizan Khan", "128", false],
    ]) {
      await touchPage
        .getByRole("button", { name: "Show " + name, exact: true })
        .tap();
      assert.ok(
        (await touchPage.locator(".person-detail").innerText()).includes(
          "24BSCS" + roll,
        ),
      );
      if (photo)
        await touchPage
          .locator(".portrait-mat img")
          .evaluate((img) => img.decode());
      else await touchPage.locator(".initial-portrait").waitFor();
    }
    await touchPage
      .getByRole("button", { name: "Show Muhammad Ajwaad", exact: true })
      .tap();
    await touchPage
      .locator(".people-stage")
      .screenshot({ path: path.join(output, "team-touch.jpg") });
  } finally {
    await mobile.close();
  }
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const id of ["technology-ribbon", "provider-ribbon"]) {
    const ribbon = page.locator("#" + id),
      button = ribbon.locator(".belt-toggle");
    await ribbon.locator(".belt-group").nth(1).waitFor({ state: "attached" });
    assert.equal(
      await ribbon.locator(".belt-group").nth(1).getAttribute("aria-hidden"),
      "true",
    );
    const direction = await ribbon
      .locator(".belt-track")
      .evaluate((e) => getComputedStyle(e).animationDirection);
    assert.equal(direction, id === "provider-ribbon" ? "reverse" : "normal");
    await button.focus();
    await page.keyboard.press("Enter");
    assert.equal(await ribbon.getAttribute("data-paused"), "true");
    await page.keyboard.press("Tab");
    await page.mouse.move(2, 2);
    assert.equal(
      await ribbon
        .locator(".belt-track")
        .evaluate((e) => getComputedStyle(e).animationPlayState),
      "paused",
    );
    await button.click();
    assert.equal(await ribbon.getAttribute("data-paused"), "false");
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(
    () => document.querySelectorAll(".belt-group").length === 2,
  );
  assert.equal(
    await page.locator("#technology-ribbon .belt-group li").count(),
    8,
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Normal read" }).click();
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Launch request" }).click();
    await page
      .locator(".flow-status")
      .filter({ hasText: "Audit event #" })
      .waitFor();
  }
  await page
    .getByRole("navigation", { name: "Journey chapters" })
    .getByRole("link", { name: "Trust is verified" })
    .focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(
    () =>
      document
        .querySelector('.journey-stage [aria-current="step"]')
        ?.getAttribute("aria-label") === "Trust is verified",
  );
  await page
    .locator(".journey-stage")
    .screenshot({ path: path.join(output, "journey-stage.jpg") });
  await page.getByRole("button", { name: "Another team's brief" }).click();
  await page.getByRole("button", { name: "Launch request" }).click();
  await page
    .locator(".flow-status")
    .filter({ hasText: "Audit event #" })
    .waitFor();
  await page.locator(".flow-verdict.block").waitFor();
  await page
    .locator(".flow-panel")
    .screenshot({ path: path.join(output, "cross-project-block.jpg") });
  await page
    .getByLabel("Fictional passage")
    .selectOption({ label: "Sensitive information" });
  await page
    .getByRole("button", { name: "Select passage", exact: true })
    .click();
  await page.getByRole("button", { name: "Open Guard", exact: true }).click();
  await page.getByRole("button", { name: "Scan this sample" }).click();
  await page.locator(".guard-demo mark").waitFor();
  await page
    .locator(".guard-demo")
    .screenshot({ path: path.join(output, "selection-preview.jpg") });
  await page.goto(base + "/console", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Demo identity").waitFor();
  await pair("sign-in");
  await page.getByRole("button", { name: "Enter workspace" }).click();
  await page.getByRole("heading", { name: "Mission Control" }).waitFor();
  await pair("mission-control");
  async function mission(name, decision) {
    await page.getByRole("radio", { name, exact: true }).check();
    await page.getByRole("button", { name: "Run mission" }).click();
    await page.locator("#progress").filter({ hasText: "recorded." }).waitFor();
    assert.equal(await page.locator("#receipt .tag").innerText(), decision);
  }
  await mission("Request an external export", "BLOCK");
  await page
    .locator("#receipt")
    .screenshot({ path: path.join(output, "mission-receipt.jpg") });
  await mission("Run a burst of reads", "REVIEW");
  await page.getByRole("link", { name: "Audit stream" }).click();
  await page.getByText("Connected", { exact: true }).waitFor();
  await page.locator("#risk-trend svg").waitFor();
  await pair("audit");
  await page.getByRole("link", { name: "Access policy" }).click();
  await page.getByLabel("Show role").waitFor();
  await pair("policy");
  await page.getByRole("link", { name: "Model evidence" }).click();
  await page.getByRole("button", { name: /Routine, flagged/ }).click();
  await page
    .getByRole("combobox", { name: /Session split/ })
    .selectOption("test");
  assert.equal(await page.locator("table.heatmap tbody td").count(), 4);
  assert.equal(await page.locator("#comparison-chart meter").count(), 0);
  await pair("behavior");
  await page.getByRole("link", { name: "Evaluation arena" }).click();
  await page.locator(".scorecard").first().waitFor();
  await page.getByRole("button", { name: "Focus local" }).click();
  await page.locator(".trial .step summary").first().click();
  await pair("arena");
  await page.getByRole("link", { name: "Browser Guard" }).click();
  await page.getByRole("heading", { name: "AgentPermit Guard" }).waitFor();
  await page
    .getByLabel("Fictional passage")
    .selectOption({ label: "Approval request" });
  await page
    .getByRole("button", { name: "Select passage", exact: true })
    .click();
  await page.getByRole("button", { name: "Open Guard", exact: true }).click();
  await page.getByRole("button", { name: "Scan this sample" }).click();
  await page.locator(".guard-demo mark").waitFor();
  await pair("guard");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByLabel("Demo identity").selectOption("reviewer");
  await page.getByRole("button", { name: "Enter workspace" }).click();
  await page.getByRole("link", { name: "Approvals" }).click();
  const pending = page
    .locator("#queue article")
    .filter({ has: page.getByRole("button", { name: "Reject" }) })
    .first();
  await pending.waitFor();
  await pair("approvals");
  await pending
    .getByLabel("Decision reason")
    .fill("Fictional burst requires narrower resource scope.");
  await pending.getByRole("button", { name: "Reject" }).click();
  await page.getByText("Review rejected.", { exact: true }).waitFor();
  await page.getByRole("link", { name: "Audit stream" }).click();
  await page
    .getByRole("cell", { name: "review rejected", exact: true })
    .first()
    .waitFor();
  assert.deepEqual(errors, []);
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "no-preference",
    recordVideo: { dir: scratch, size: { width: 896, height: 560 } },
  });
  const film = await context.newPage();
  const video = film.video();
  try {
    await film.goto(base);
    await film.locator(".journey-stage").waitFor({ state: "attached" });
    await delay(750);
    const reached = await film.evaluate(async () => {
      const chapters = new Set();
      const start = performance.now(),
        distance = document.documentElement.scrollHeight - innerHeight;
      await new Promise((resolve) => {
        function frame(now) {
          const t = Math.min(1, (now - start) / 23000);
          scrollTo({ top: t * distance, behavior: "instant" });
          chapters.add(
            document.querySelector(".journey-stage [aria-current]")
              ?.textContent,
          );
          if (t < 1) requestAnimationFrame(frame);
          else resolve();
        }
        requestAnimationFrame(frame);
      });
      return {
        count: chapters.size,
        bottom:
          scrollY + innerHeight >= document.documentElement.scrollHeight - 2,
      };
    });
    assert.deepEqual(reached, { count: 5, bottom: true });
    await delay(700);
  } finally {
    await context.close();
  }
  const file = path.join(output, "complete-scroll.webm");
  await video.saveAs(file);
  await video.delete();
  const viewer = await browser.newPage();
  const dimensions = await viewer.evaluate(
    (data) =>
      new Promise((resolve, reject) => {
        const v = document.createElement("video");
        v.onloadeddata = () => resolve([v.videoWidth, v.videoHeight]);
        v.onerror = () => reject(Error("Undecodable video"));
        v.src = "data:video/webm;base64," + data;
      }),
    (await readFile(file)).toString("base64"),
  );
  assert.deepEqual(dimensions, [896, 560]);
  await viewer.close();
  await recordMotion(browser, base, path.join(output, "gateway-block.webm"));
  await recordShowcase(
    browser,
    base,
    path.join(output, "team-and-marquees.webm"),
  );
  console.log(
    "Verified",
    browser.version(),
    "full-page captures, gateway review rejection and five-chapter scroll.",
  );
} finally {
  await browser?.close();
  if (server.exitCode === null) server.stdin.end();
  await stopped;
  assert.equal(path.dirname(path.resolve(scratch)), path.resolve(tmpdir()));
  assert.ok(path.basename(scratch).startsWith("agentpermit-evidence-"));
  await rm(scratch, { recursive: true, force: true });
}
