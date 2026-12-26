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
      ) {
        const rect = canvas.getBoundingClientRect();
        const pixel = i / 4;
        return [
          rect.left +
            (((pixel % canvas.width) + 0.5) * rect.width) / canvas.width,
          rect.top +
            ((Math.floor(pixel / canvas.width) + 0.5) * rect.height) /
              canvas.height,
        ];
      }
    }
    return false;
  });
  assert.ok(
    marked,
    "A day with mapped evidence should mark an observed location or named canal",
  );
  return marked;
}

async function pauseFlow(page) {
  const toolbar = page.locator(".maptools");
  const pause = toolbar.getByRole("button", { name: "Pausar flujo" });
  const resume = toolbar.getByRole("button", { name: "Reanudar flujo" });
  const arrows = () =>
    page.locator(".flowArrows").evaluate((canvas) => canvas.toDataURL());
  const lastMovingFrame = await arrows();
  await pause.click();
  const frozen = await arrows();
  assert.ok(frozen === lastMovingFrame, "Pause holds the current position");
  await page.clock.runFor(1800);
  assert.equal(await page.getByLabel("Fecha de consulta").inputValue(), "1");
  assert.ok(
    (await arrows()) === frozen,
    "Arrows must retain their positions across calendar updates",
  );
  if (process.env.SHOTS)
    await page.screenshot({
      path: process.env.SHOTS + "/paused" + page.viewportSize().width + ".png",
    });
  await resume.click();
  assert.ok(
    (await arrows()) === frozen,
    "Resuming should start from the paused frame",
  );
  await page.clock.runFor(170);
  assert.ok(
    (await arrows()) !== frozen,
    "Flow can resume without restarting the calendar",
  );
  await pause.waitFor();
}

async function expectStaticCalendar(page, start) {
  assert.ok(
    (await frame(page)) === start,
    "Default playback should not animate the river",
  );
  assert.equal(
    await page
      .getByRole("button", { name: /Pausar flujo|Reanudar flujo/ })
      .count(),
    0,
  );
  assert.equal(await page.getByText(/Sentido ilustrativo/).count(), 0);
  const empty = await page.locator(".flowArrows").evaluate((canvas) => {
    const ctx = canvas.getContext("2d");
    return ctx
      .getImageData(0, 0, canvas.width, canvas.height)
      .data.every((value) => value === 0);
  });
  assert.ok(
    empty,
    "A day without geolocated observations should have no arrows or markers",
  );
  await page.clock.runFor(1800);
}

async function expectRiverFlow(page, start, reduced) {
  assert.equal(
    (await frame(page)) !== start,
    !reduced,
    "Opt-in arrows should move unless motion is reduced",
  );
  await page.getByText(/Sentido ilustrativo/).waitFor();
  if (reduced) {
    assert.equal(
      await page.getByRole("button", { name: "Pausar flujo" }).count(),
      0,
    );
    await page.clock.runFor(1800);
  } else await pauseFlow(page);
}

async function sampleControls(page) {
  const mode = page.getByLabel("Mostrar muestras");
  const slider = page.getByLabel("Fecha de consulta");
  const button = page.getByRole("button", {
    name: "Ver muestras de la cuenca",
  });
  const dialog = page.getByRole("dialog", { name: "Muestras de la cuenca" });
  const layer = page.locator(".flowArrows");
  assert.equal(await mode.inputValue(), "cumulative");
  await slider.fill("17");
  await page.clock.runFor(80);
  const historicalInk = await layer.evaluate((c) => {
    const data = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let max = 0;
    for (let i = 3; i < data.length; i += 4) max = Math.max(max, data[i]);
    return max;
  });
  assert.ok(
    historicalInk > 0 && historicalInk < 255,
    "Earlier map marks fade when an unmapped reading is the latest",
  );
  await slider.fill("32");
  await page.clock.runFor(80);
  await button.click();
  assert.equal(
    await dialog.getByText("Mallarauco", { exact: true }).count(),
    3,
  );
  await dialog.getByText("Hace 24 días", { exact: true }).first().waitFor();
  await dialog.getByText("Las Mercedes", { exact: true }).first().click();
  await dialog.getByText("0,564", { exact: true }).waitFor();
  await dialog.getByText("Las Mercedes", { exact: true }).last().click();
  await dialog.getByText("4,032", { exact: true }).waitFor();
  await dialog.getByText("2,495", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await slider.fill("9");
  await page.clock.runFor(80);
  await button.click();
  assert.equal(
    await dialog.getByText("Las Mercedes", { exact: true }).count(),
    0,
  );
  assert.equal(await dialog.getByText(/0,95 mg/).count(), 0);
  await dialog.getByText("Hace 1 día", { exact: true }).first().waitFor();
  await page.keyboard.press("Escape");
  await mode.selectOption("daily");
  await page.getByText(/Sin muestras en la cronología/).waitFor();
  await page.clock.runFor(60);
  assert.ok(
    await layer.evaluate(
      (c) =>
        !c
          .getContext("2d")
          .getImageData(0, 0, c.width, c.height)
          .data.some(Boolean),
    ),
  );
  await slider.fill("28");
  await page.clock.runFor(80);
  const channel = await expectPurpleMark(page);
  await page.mouse.click(...channel);
  await dialog
    .getByText(/Coincidencia por nombre/)
    .first()
    .waitFor();
  await page.keyboard.press("Escape");
  await page.getByTitle("Capas").click();
  const coverage = page.getByLabel("Muestras por canal");
  await coverage.check();
  await page.getByTitle("Capas").click();
  await mode.selectOption("hidden");
  await page.getByTitle("Capas").click();
  assert.equal(await coverage.isChecked(), false);
  await page.getByTitle("Capas").click();
  assert.equal(await button.count(), 0);
  assert.equal(await layer.count(), 0);
  await page.getByRole("button", { name: "Compartir" }).click();
  const shared = await page.getByLabel("Enlace a esta vista").inputValue();
  assert.equal(
    new URLSearchParams(new URL(shared).hash.slice(1)).get("samples"),
    "hidden",
  );
  await page.keyboard.press("Escape");
  const restored = await browser.newPage({ viewport: page.viewportSize() });
  await restored.goto(shared);
  await restored.waitForSelector("[data-ready=true]");
  assert.equal(
    await restored.getByLabel("Mostrar muestras").inputValue(),
    "hidden",
  );
  assert.equal(
    await restored.getByLabel("Fecha de consulta").inputValue(),
    "28",
  );
  await restored.close();
  await mode.selectOption("cumulative");
  await slider.fill("32");
}

async function timeline(page, reduced) {
  const button = (name) => page.getByRole("button", { name, exact: true });
  const slider = page.getByLabel("Fecha de consulta");
  await button("Reproducir").click();
  await page.clock.runFor(100);
  assert.equal(await slider.inputValue(), "0");
  const start = await frame(page);
  await page.clock.runFor(370);
  await page.getByText(/San Enrique · Mn disuelto/).waitFor();
  if (process.env.SHOTS)
    await page.screenshot({
      path:
        process.env.SHOTS + "/playback" + page.viewportSize().width + ".png",
    });
  if (process.env.VITE_SHOW_RIVER_FLOW === "true")
    await expectRiverFlow(page, start, reduced);
  else await expectStaticCalendar(page, start);
  assert.equal(await slider.inputValue(), "1");
  await page.getByText(/Hace 1 día/).waitFor();
  await button("Pausar").click();
  await page.clock.runFor(1000);
  assert.equal(await slider.inputValue(), "1");
  assert.equal(await page.getByText(/Sentido ilustrativo/).count(), 0);
  await slider.fill("8");
  await button("Reproducir").click();
  await page.clock.runFor(100);
  await page.getByText(/Los Bronces · Inspección y muestras de pH/).waitFor();
  const point = await expectPurpleMark(page);
  await page.mouse.click(...point);
  const samples = page.getByRole("dialog", { name: "Muestras de la cuenca" });
  await samples
    .getByText(/pH de terreno/)
    .first()
    .waitFor();
  await samples.getByRole("link", { name: /SMA/ }).first().waitFor();
  await page.keyboard.press("Escape");
  await page.clock.runFor(2200);
  assert.equal(await slider.inputValue(), "8");
  await button("Reproducir").click();
  await page.clock.runFor(2180);
  assert.equal(await slider.inputValue(), "9");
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
  await page.clock.runFor(2200);
  await page.getByText(/San Enrique · Mn sin fracción indicada/).waitFor();
  await page.clock.runFor(4200);
  assert.equal(await slider.inputValue(), "32");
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
  for (const [width, reduced] of [
    [1440, false],
    [390, false],
    [390, true],
  ]) {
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
    if (width === 390 && (await page.getByTitle("Cambiar relieve").count())) {
      await page.getByTitle("Cambiar relieve").click();
      await page.getByText("2D", { exact: true }).waitFor();
    }
    await sampleControls(page);
    await timeline(page, reduced);
    await replayFlight(page);
    console.log("Calendar and flight replay passed", width, { reduced });
    await page.close();
  }
} finally {
  await browser.close();
}
