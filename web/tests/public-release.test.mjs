import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("../../", import.meta.url));

test(
  "Public gateway, evidence and responsive visitor navigation",
  { timeout: 240000 },
  async (t) => {
    let base = process.env.AGENTPERMIT_VERIFY_URL;
    const hosted = Boolean(base);
    if (hosted) {
      const url = new URL(base);
      assert.equal(url.origin, base);
      assert.equal(url.protocol, "https:");
    } else {
      const server = spawn(
        process.env.AGENTPERMIT_PYTHON || "python",
        ["-u", "-m", "web.tests.server", "--public", "--until-stdin-closes"],
        { cwd: root, windowsHide: true, stdio: ["pipe", "pipe", "inherit"] },
      );
      const stopped = once(server, "exit");
      t.after(async () => {
        server.stdin.end();
        await stopped;
      });
      const [line] = await Promise.race([
        once(createInterface({ input: server.stdout }), "line"),
        stopped.then(() => {
          throw Error("Public test server exited before binding a port");
        }),
      ]);
      assert.match(line, /^PORT \d+$/);
      base = "http://127.0.0.1:" + line.split(" ")[1];
      const deadline = Date.now() + 90000;
      while (Date.now() < deadline) {
        try {
          if (
            (
              await fetch(base + "/ready", {
                signal: AbortSignal.timeout(2000),
              })
            ).ok
          )
            break;
        } catch {}
        await delay(250);
      }
    }
    const out = path.join(
      root,
      "docs/evidence/deployment",
      hosted ? "hosted" : "local",
    );
    const capture = process.env.AGENTPERMIT_PUBLIC_CAPTURE === "1";
    if (capture) await mkdir(out, { recursive: true });
    const browser = await chromium.launch({
      executablePath:
        process.env.AGENTPERMIT_CHROME ||
        path.join(
          process.env["ProgramFiles(x86)"],
          "Google/Chrome/Application/chrome.exe",
        ),
    });
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const result = await page.request.get(base + "/api/health", {
      timeout: 120000,
    });
    assert.equal((await result.json()).mode, "restricted public demonstration");
    assert.equal((await page.request.get(base + "/ready")).status(), 200);
    assert.equal(
      (await page.request.get(base + "/api/governance")).status(),
      403,
    );
    await page.goto(base);
    for (const [scenario, decision] of [
      ["normal", "ALLOW"],
      ["suspicious", "REVIEW"],
      ["scope", "BLOCK"],
      ["forbidden", "BLOCK"],
    ]) {
      await page.locator('.choice[value="' + scenario + '"]').click();
      const response = page.waitForResponse(
        (r) => r.url() === base + "/api/explore/" + scenario,
      );
      const start = performance.now();
      await page.locator(".launch").click();
      const receipt = (await (await response).json()).receipt;
      assert.equal(receipt.decision, decision);
      await page
        .locator(".flow-verdict")
        .filter({ hasText: decision })
        .waitFor();
      console.log(
        scenario,
        decision,
        Math.round(performance.now() - start),
        "ms click to rendered result",
      );
    }
    for (const width of [320, 360, 390, 430, 768, 1440]) {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
      for (const url of ["/", "/about", "/console"]) {
        await page.goto(base + url);
        await page.locator("h1").first().waitFor();
        const overflowing = await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        );
        assert.equal(overflowing, false, url + " at " + width + "px");
      }
      await page
        .getByText("FunctionGemma · recorded local inference", { exact: false })
        .click();
      await page
        .getByText("brief · repetition 1 · COMPLETED", { exact: true })
        .first()
        .waitFor();
      if (capture && [390, 1440].includes(width)) {
        await page.locator("#laboratory").scrollIntoViewIfNeeded();
        await page.screenshot({
          path: path.join(out, "workspace-" + width + ".jpg"),
          type: "jpeg",
          quality: 82,
        });
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      hosted ? "Hosted HTTPS" : "Local restricted profile",
      browser.version(),
    );
  },
);
