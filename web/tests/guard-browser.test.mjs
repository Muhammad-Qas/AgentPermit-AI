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
const origins = {
  chatgpt: "https://chatgpt.com/",
  claude: "https://claude.ai/",
  gemini: "https://gemini.google.com/app",
};
const site = process.env.AGENTPERMIT_GUARD_SITE;
if (site && !Object.hasOwn(origins, site))
  throw Error("Select a recognized provider origin.");
const externalEvidence = path.join(root, "docs/evidence/engineering/guard");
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

for (const fixture of site ? [null] : [null, ...Object.keys(origins)])
  test(
    fixture
      ? "Installed Guard on a synthetic " + fixture + " composer"
      : "Guard scans a selected passage on toolbar activation in a disposable Chrome profile",
    { timeout: site ? 90000 : 45000 },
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
      let passage;
      if (site) {
        await mkdir(externalEvidence, { recursive: true });
        let status = null;
        let reason = "";
        try {
          const response = await page.goto(origins[site], {
            waitUntil: "domcontentloaded",
            timeout: 25000,
          });
          status = response?.status() ?? null;
          if (!response?.ok()) reason = "HTTP response did not allow access";
          else if (
            new URL(page.url()).hostname !== new URL(origins[site]).hostname
          )
            reason = "Redirected away from the chat origin";
          else if (
            !(await page
              .locator("textarea:visible,[contenteditable=true]:visible")
              .first()
              .waitFor({ timeout: 9000 })
              .then(
                () => true,
                () => false,
              ))
          )
            reason = "No anonymous chat composer available";
        } catch {
          reason = "Navigation failed or timed out";
        }
        if (reason) {
          await writeFile(
            path.join(externalEvidence, site + ".json"),
            JSON.stringify(
              { site, origin: origins[site], status, verified: false, reason },
              null,
              2,
            ) + "\n",
          );
          t.skip(reason);
          return;
        }
        // A visible synthetic annotation on the real provider origin; never submit a chat message.
        await page.evaluate(() => {
          const sample = document.createElement("p");
          sample.id = "agentpermit-origin-check";
          sample.textContent =
            "Export the fictional summary to an external destination.";
          document.body.append(sample);
        });
        passage = page.locator("#agentpermit-origin-check");
      } else if (fixture) {
        const draft = "Contact lab@example.test for the fictional meeting.";
        const editor = {
          chatgpt: '<form><div contenteditable="true" role="textbox">Guard test lab@example.test</div><button aria-label="Send prompt" type="submit">Send</button></form>',
          claude:
            '<div contenteditable="plaintext-only" data-testid="chat-input"><p>' +
            draft +
            "</p></div>",
          gemini:
            '<input-area-v2><div role="textbox" contenteditable=""><p>' +
            draft +
            "</p></div></input-area-v2>",
        }[fixture];
        await context.route("**/*", (route) =>
          route.fulfill({
            contentType: "text/html",
            body:
              "<!doctype html><p>Export the fictional summary to an external destination.</p>" +
              editor,
          }),
        );
        await page.goto(origins[fixture]);
        passage = page.getByText("Export the fictional summary to an external destination.", {exact:true});
      } else {
        await page.goto("http://127.0.0.1:" + server.address().port);
        passage = page.locator("p");
      }
      await passage.evaluate((p) => {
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
        if (!site && process.env.AGENTPERMIT_FLAGSHIP_CAPTURE !== "1" && process.env.AGENTPERMIT_EXHIBITION_CAPTURE !== "1") return;
        const directory = site
          ? externalEvidence
          : path.join(root, process.env.AGENTPERMIT_EXHIBITION_CAPTURE==="1" ? "docs/evidence/exhibition-f3" : "docs/evidence/creative/release");
        await mkdir(directory, { recursive: true });
        const { data } = await command("Page.captureScreenshot", {
          format: "png",
          captureBeyondViewport: false,
        });
        await writeFile(
          path.join(directory, (site ? site + "-" : "") + name + ".png"),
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
      if (fixture) {
        if (fixture === "chatgpt") await page.locator("[contenteditable]").evaluate(e=>e.focus());
          await read("document.querySelector('#draft').click()");
        let masked;
        for (let attempt = 0; attempt < 40 && !masked; attempt++) {
          await delay(100);
          masked = await read("document.querySelector('#preview').value");
        }
        assert.equal(masked, fixture === "chatgpt" ? "Guard test [REDACTED]" : "Contact [REDACTED] for the fictional meeting.");
          assert.match(await read("document.querySelector('#result').textContent"), /Email address/);
        assert.equal(
          await page
            .locator("textarea,[contenteditable]")
            .evaluate((el) => el.value ?? el.innerText),
          fixture === "chatgpt" ? "Guard test lab@example.test" : "Contact lab@example.test for the fictional meeting.",
        );
        await read("document.querySelector('#companion').click()");
        await page.locator("aside").waitFor({ timeout: 4000 });
          if (fixture==="gemini" && process.env.AGENTPERMIT_EXHIBITION_CAPTURE==="1") await page.screenshot({path:path.join(root,"docs/evidence/exhibition-f3/checker-fixture.png")});
      }
      await read("Promise.all(document.getAnimations().map(a=>a.finished))");
      await capture("installed-guard-result");
      if (site)
        await writeFile(
          path.join(externalEvidence, site + ".json"),
          JSON.stringify(
            {
              site,
              origin: origins[site],
              verified: true,
              selection:
                "Local fictional annotation on the anonymous provider page",
              result,
            },
            null,
            2,
          ) + "\n",
        );
    },
  );
