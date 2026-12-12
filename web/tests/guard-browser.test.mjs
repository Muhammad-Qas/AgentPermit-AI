import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { once } from "node:events";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("../../", import.meta.url));
const executablePath = [
  process.env.AGENTPERMIT_CHROME,
  path.join(
    process.env["ProgramFiles(x86)"] || "",
    "Google/Chrome/Application/chrome.exe",
  ),
  path.join(
    process.env.ProgramFiles || "",
    "Google/Chrome/Application/chrome.exe",
  ),
].find((p) => p && existsSync(p));

test(
  "Guard scans a selected passage on toolbar activation in a disposable Chrome profile",
  { timeout: 45000 },
  async (t) => {
    const server = http
      .createServer((req, res) => {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(
          "<!doctype html><p>Export the fictional summary to an external destination.</p>",
        );
      })
      .listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => server.close());
    assert.ok(
      executablePath,
      "Set AGENTPERMIT_CHROME to a Chromium executable with extension test support.",
    );
    const context = await chromium.launchPersistentContext("", {
      executablePath,
      headless: true,
      ignoreDefaultArgs: ["--disable-extensions"],
      args: ["--enable-unsafe-extension-debugging"],
    });
    t.after(() => context.close());
    const page = context.pages()[0] ?? (await context.newPage());
    const session = await context.browser().newBrowserCDPSession();
    const { id } = await session.send("Extensions.loadUnpacked", {
      path: path.join(root, "extensions/guard"),
    });
    await page.goto("http://127.0.0.1:" + server.address().port);
    await page.locator("p").evaluate((p) => {
      const range = document.createRange();
      range.selectNodeContents(p);
      const selected = window.getSelection();
      selected.removeAllRanges();
      selected.addRange(range);
    });
    const { targetInfos: tabs } = await session.send("Target.getTargets", {
      filter: [{ type: "tab" }],
    });
    assert.equal(
      tabs.length,
      1,
      "The test profile must have exactly one open tab.",
    );
    await session.send("Extensions.triggerAction", {
      id,
      targetId: tabs[0].targetId,
    });
    let popup;
    for (let attempt = 0; attempt < 50 && !popup; attempt++) {
      const targets = await session.send("Target.getTargets");
      popup = targets.targetInfos.find(
        (i) => i.url === "chrome-extension://" + id + "/popup.html",
      );
      if (!popup) await delay(100);
    }
    assert.ok(popup, "The toolbar action should open the extension popup.");
    // Extension popups can be CDP targets of type 'other', outside Playwright's page collection.
    const { sessionId } = await session.send("Target.attachToTarget", {
      targetId: popup.targetId,
    });
    let sequence = 0;
    async function command(method, params) {
      const requestId = ++sequence;
      const result = new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          session.off("Target.receivedMessageFromTarget", listener);
          reject(new Error("Popup response timed out"));
        }, 4000);
        function listener(event) {
          if (event.sessionId !== sessionId) return;
          const reply = JSON.parse(event.message);
          if (reply.id !== requestId) return;
          clearTimeout(timer);
          session.off("Target.receivedMessageFromTarget", listener);
          if (reply.error || reply.result.exceptionDetails)
            reject(
              new Error(
                reply.error?.message ||
                  reply.result.exceptionDetails.exception?.description ||
                  "Popup evaluation failed",
              ),
            );
          else resolve(reply.result);
        }
        session.on("Target.receivedMessageFromTarget", listener);
      });
      await session.send("Target.sendMessageToTarget", {
        sessionId,
        message: JSON.stringify({
          id: requestId,
          method,
          params,
        }),
      });
      return result;
    }
    async function read(expression) {
      const reply = await command("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      return reply.result.value;
    }
    async function capture(name) {
      if (process.env.AGENTPERMIT_FLAGSHIP_CAPTURE !== "1") return;
      const directory = path.join(root, "docs/evidence/creative/release");
      await mkdir(directory, { recursive: true });
      const { data } = await command("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: false,
      });
      await writeFile(
        path.join(directory, name + ".png"),
        Buffer.from(data, "base64"),
      );
    }
    await read(
      "new Promise(resolve => { if (document.readyState === 'complete') resolve(); else window.addEventListener('load',resolve,{once:true}); })",
    );
    assert.equal(
      await read("document.querySelector('#result').textContent"),
      "",
    );
    await capture("installed-guard-ready");
    await read("document.querySelector('#scan').click()");
    let result = "";
    for (let attempt = 0; attempt < 40 && !result; attempt++) {
      await delay(100);
      result = await read("document.querySelector('#result').textContent");
    }
    assert.match(result, /External transfer language/);
    assert.ok(!result.includes("fictional summary"));
    await read("Promise.all(document.getAnimations().map(a=>a.finished))");
    await capture("installed-guard-result");
  },
);
