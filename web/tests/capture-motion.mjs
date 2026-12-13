import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import os from "node:os";

// A separate, short browser session keeps the exported recording focused on the live decision.
export async function recordMotion(browser, base, filename) {
  const context = await browser.newContext({
    viewport: { width: 1120, height: 720 },
    reducedMotion: "no-preference",
    recordVideo: { dir: os.tmpdir(), size: { width: 896, height: 576 } },
  });
  const page = await context.newPage();
  const video = page.video();
  try {
    await page.goto(base + "/#live-flow");
    await page.locator(".flow-panel").scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Forbidden export" }).click();
    await page.getByRole("button", { name: "Launch request" }).click();
    await page
      .locator(".flow-status")
      .filter({ hasText: "Audit event #" })
      .waitFor();
    await page.waitForTimeout(650);
  } finally {
    await context.close();
  }
  try {
    await video.saveAs(filename);
  } finally {
    await video.delete();
  }
  await verifyVideo(browser, filename, [896, 576]);
}

export async function verifyVideo(browser, filename, expectedSize) {
  const bytes = await readFile(filename);
  assert.ok(
    bytes.length > 4096,
    "The recording must contain encoded video frames.",
  );
  const verifier = await browser.newPage();
  try {
    const dimensions = await verifier.evaluate(async (data) => {
      const player = document.createElement("video");
      return new Promise((resolve, reject) => {
        player.onloadeddata = () =>
          resolve([player.videoWidth, player.videoHeight]);
        player.onerror = () =>
          reject(Error("Chrome could not decode the recording"));
        player.src = "data:video/webm;base64," + data;
      });
    }, bytes.toString("base64"));
    assert.deepEqual(dimensions, expectedSize);
  } finally {
    await verifier.close();
  }
}
export async function recordShowcase(browser, base, filename) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "no-preference",
    recordVideo: { dir: os.tmpdir(), size: { width: 896, height: 560 } },
  });
  const page = await context.newPage();
  const video = page.video();
  const dwell = () => page.waitForTimeout(850);
  const center = (item) =>
    item.evaluate((el) =>
      el.scrollIntoView({ behavior: "instant", block: "center" }),
    );
  try {
    await page.goto(base, { waitUntil: "domcontentloaded" });
    for (const id of ["technology-ribbon", "provider-ribbon"]) {
      const ribbon = page.locator("#" + id);
      const track = ribbon.locator(".belt-track");
      await center(ribbon);
      await page.mouse.move(1, 1);
      await ribbon.locator(".belt-group").nth(1).waitFor({ state: "attached" });
      const groups = await track
        .locator(".belt-group")
        .evaluateAll((items) =>
          items.map((el) => getComputedStyle(el).width),
        );
      assert.equal(groups[0], groups[1]);
      const start = await track.evaluate(
        (el) => getComputedStyle(el).transform,
      );
      await dwell();
      assert.notEqual(
        await track.evaluate((el) => getComputedStyle(el).transform),
        start,
      );
      await ribbon.locator(".belt-mask").hover();
      assert.equal(
        await track.evaluate((el) => getComputedStyle(el).animationPlayState),
        "paused",
      );
      const toggle = ribbon.locator("button");
      await toggle.click();
      await page.mouse.move(1, 1);
      await toggle.evaluate((el) => el.blur());
      const frozen = await track.evaluate(
        (el) => getComputedStyle(el).transform,
      );
      await dwell();
      assert.equal(
        await track.evaluate((el) => getComputedStyle(el).transform),
        frozen,
      );
      await toggle.click();
    }
    const panel = page.locator(".people-stage");
    await center(panel);
    await dwell();
    for (const name of [
      "Muhammad Ajwaad",
      "Suman Ayaz",
      "Dujana Saeed",
      "Muhammad Faizan Khan",
      "Muhammad Qas",
    ]) {
      const member = page.getByRole("button", {
        name: "Show " + name,
        exact: true,
      });
      await member.focus();
      assert.equal(await panel.locator(".person-detail h3").innerText(), name);
      await dwell();
    }
  } finally {
    await context.close();
  }
  try {
    await video.saveAs(filename);
  } finally {
    await video.delete();
  }
  await verifyVideo(browser, filename, [896, 560]);
}
