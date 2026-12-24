import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "chrome", headless: true });
const url = process.env.MAPOCHO_URL || "http://localhost:4173/";
async function frame(page) {
  return page
    .locator(".map canvas:not(:first-child)")
    .evaluateAll((canvases) =>
      canvases.map((canvas) => canvas.toDataURL()).join(""),
    );
}

async function expectPurpleMark(page) {
  const marked = await page.locator(".flowArrows").evaluate((canvas) => {
    const pixels = canvas
      .getContext("2d")
      .getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 0; i < pixels.length; i += 4) {
      if (
        pixels[i] === 102 &&
        pixels[i + 1] === 52 &&
        pixels[i + 2] === 165 &&
        pixels[i + 3] === 255
      )
        return true;
    }
    return false;
  });
  assert.ok(
    marked,
    "A day with mapped evidence should mark an observed location or named canal",
  );
}

async function timeline(page, reduced) {
  const button = (name) => page.getByRole("button", { name, exact: true });
  const slider = page.getByLabel("Fecha de consulta");
  await button("Reproducir").click();
  await page.clock.runFor(100);
  assert.equal(await slider.inputValue(), "0");
  const start = await frame(page);
  await page.clock.runFor(370);
  assert.equal(
    (await frame(page)) !== start,
    !reduced,
    "The map should illustrate river direction before the date changes unless motion is reduced",
  );
  await page.getByText(/Sentido ilustrativo/).waitFor();
  await page.getByText(/San Enrique · Mn disuelto/).waitFor();
  if (process.env.SHOTS)
    await page.screenshot({
      path:
        process.env.SHOTS + "/playback" + page.viewportSize().width + ".png",
    });
  await page.clock.runFor(1800);
  assert.equal(await slider.inputValue(), "1");
  await page.getByText(/Sin muestras en la cronología/).waitFor();
  await button("Pausar").click();
  await page.clock.runFor(1000);
  assert.equal(await slider.inputValue(), "1");
  assert.equal(await page.getByText(/Sentido ilustrativo/).count(), 0);
  await slider.fill("8");
  await button("Reproducir").click();
  await page.clock.runFor(100);
  await page.getByText(/Los Bronces · Inspección y muestras de pH/).waitFor();
  await expectPurpleMark(page);
  await slider.fill("28");
  await button("Reproducir").click();
  await page.clock.runFor(100);
  await page.getByText(/3 canales asociados por nombre/).waitFor();
  await expectPurpleMark(page);
  await slider.fill("29");
  await page.clock.runFor(1000);
  assert.equal(await slider.inputValue(), "29");
  await button("Reproducir").click();
  await page.clock.runFor(900);
  await page.getByText(/San Enrique · Mn sin fracción indicada/).waitFor();
  await page.clock.runFor(2150);
  assert.equal(await slider.inputValue(), "30");
  await button("Reproducir").waitFor();
}

async function replayFlight(page) {
  await page.getByRole("button", { name: "Recorrer la cuenca" }).click();
  await page.getByText("Seguir el cauce hasta el Pacífico").click();
  const progress = page.getByLabel("Recorrido cordillera a costa");
  await progress.fill("600");
  await page.getByRole("button", { name: "Repetir vuelo" }).click();
  await page.clock.runFor(200);
  const value = Number(await progress.inputValue());
  assert.ok(
    value > 0 && value < 600,
    "Flight should restart from the headwaters",
  );
}
try {
  for (const width of [1440, 390]) {
    const reduced = width === 390;
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    page.setDefaultTimeout(4000);
    await page.goto(url);
    await page.waitForSelector("[data-ready=true]");
    await page.evaluate(() => document.fonts.ready);
    await page.clock.install({ time: new Date("2026-12-24T12:00:00Z") });
    await page.clock.pauseAt(new Date("2026-12-24T12:00:01Z"));
    if (reduced && (await page.getByTitle("Cambiar relieve").count())) {
      await page.getByTitle("Cambiar relieve").click();
      await page.getByText("2D", { exact: true }).waitFor();
    }
    await timeline(page, reduced);
    await replayFlight(page);
    console.log("Calendar and flight replay passed", width);
    await page.close();
  }
} finally {
  await browser.close();
}
