import { test } from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import path from "node:path";
import {chromium} from "playwright-core";

test("Checker supports a full local review with Trusted Types enforced", async () => {
  const browser=await chromium.launch({executablePath:process.env.AGENTPERMIT_CHROME ||
    path.join(process.env["ProgramFiles(x86)"],"Google/Chrome/Application/chrome.exe")});
  try {
    const page=await browser.newPage();
    await page.route("**/*",r=>r.fulfill({contentType:"text/html",headers:{"Content-Security-Policy":"require-trusted-types-for 'script'"},
      body:"<p>Contact lab@example.test</p><textarea aria-label='Message ChatGPT'></textarea>"}));
    await page.goto("https://chatgpt.com/");
    // Retain a test-only handle to inspect the fixture's closed shadow tree.
    await page.evaluate(()=>{const attach=Element.prototype.attachShadow; Element.prototype.attachShadow=function(options){
      const root=attach.call(this,options);window.fixtureRoot=root;return root;
    };});
    const run=async file=>page.evaluate(await readFile(new URL("../../extensions/guard/"+file,import.meta.url),"utf8"));
    await run("detect.js");await run("inspect.js");await run("companion.js");await run("companion.js");
    assert.equal(await page.locator("aside").count(),1);
    await page.locator("p").evaluate(p=>{const range=document.createRange();range.selectNodeContents(p);getSelection().removeAllRanges();getSelection().addRange(range);});
    async function press(id){
      const point=await page.evaluate(id=>{const r=window.fixtureRoot.getElementById(id).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];},id);
      await page.mouse.click(...point);
    }
    await press("scan");await press("redact");
    assert.equal(await page.evaluate(()=>window.fixtureRoot.getElementById("copy").value),"Contact [REDACTED]");
    await press("toggle");assert.ok(await page.evaluate(()=>window.fixtureRoot.getElementById("body").hidden));
    await press("toggle");await press("close");assert.equal(await page.locator("aside").count(),0);
    await run("companion.js");assert.equal(await page.locator("aside").count(),1);
  } finally {await browser.close();}
});
