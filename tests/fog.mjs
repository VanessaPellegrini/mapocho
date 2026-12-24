import assert from "node:assert/strict";
import { chromium } from "playwright";

// Sample the northern ocean edge, away from rivers, labels and controls.
async function ocean(page) {
  const map = await page.locator(".map").boundingBox();
  const clip = {
    x: Math.floor(map.x + map.width / 2 - 180),
    y: Math.floor(map.y + map.height / 2 - 10),
    width: 360,
    height: 200,
  };
  const png = await page.screenshot({ clip });
  return page.evaluate(async (base64) => {
    const img = new Image();
    img.src = "data:image/png;base64," + base64;
    await img.decode();
    const ctx = new OffscreenCanvas(img.width, img.height).getContext("2d");
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, img.width, img.height);
    const crossings = [];
    const sky = [];
    let jump = 0;
    for (let x = 0; x < img.width; x += 4) {
      const reds = Array.from(
        { length: img.height },
        (_, y) => data[(y * img.width + x) * 4],
      );
      sky.push(reds[0]);
      crossings.push(reds.findIndex((r) => r < 200));
      for (let y = 1; y < reds.length; y++)
        jump = Math.max(jump, Math.abs(reds[y] - reds[y - 1]));
    }
    return {
      jump,
      contrast: Math.max(...sky) - Math.min(...sky),
      first: Math.min(...crossings),
      last: Math.max(...crossings),
    };
  }, png.toString("base64"));
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1100 },
  });
  const url = process.env.MAPOCHO_URL || "http://localhost:4173/";
  await page.goto(url + "#x=112&y=0&k=2&tilt=0");
  await page.waitForSelector("[data-ready=true]");
  for (const mode of process.env.GPU ? ["2D", "3D"] : ["2D"]) {
    if (mode === "3D") await page.getByTitle("Cambiar relieve").click();
    await page.getByText(mode, { exact: true }).waitFor();
    const { jump, contrast, first, last } = await ocean(page);
    console.log(mode, { jump, contrast, first, last });
    assert.ok(jump < 10, "no hard sea-to-background seam");
    assert.ok(contrast > 3 && contrast < 45, "soft texture beyond the terrain");
    assert.ok(first > 15, "mist extends into the ocean");
    assert.ok(last - first > 12, "the fog boundary is irregular");
  }
} finally {
  await browser.close();
}
