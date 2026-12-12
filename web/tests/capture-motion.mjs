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
    assert.deepEqual(dimensions, [896, 576]);
  } finally {
    await verifier.close();
  }
}
