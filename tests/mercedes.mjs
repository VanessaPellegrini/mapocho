import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(4500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(process.env.MAPOCHO_URL || "http://localhost:4173/");
    await page
      .getByRole("button", { name: "Los Bronces", exact: true })
      .click();
    const panel = page.getByRole("dialog");
    await panel.getByRole("button", { name: "Explorar Las Mercedes" }).click();
    const select = panel.getByLabel("Canal o ramal");
    await select.waitFor();
    const map = await panel.locator(".mercedesMap svg").boundingBox();
    assert.ok(
      map.height > map.width * 0.45,
      "The full network must be visible",
    );
    assert.equal(await select.locator("option").count(), 20);
    assert.equal(await panel.locator("[data-canal]").count(), 20);
    assert.equal(
      await panel
        .locator('[data-canal="05753010001100000000000"] polyline')
        .count(),
      4,
    );
    await panel.getByText(/5,65 mg\/L/).waitFor();
    await panel.getByText(/41,6 km/).waitFor();
    await panel.getByText(/betarragas/).waitFor();
    if (process.env.SHOTS)
      await page.screenshot({
        path: process.env.SHOTS + "/trace" + width + ".png",
      });
    await panel.getByLabel("Fecha de referencia").fill("2026-12-18");
    await panel.getByText(/Sin medición puntual/).waitFor();
    await panel.getByRole("button", { name: "20 dic", exact: true }).click();
    await panel.getByText(/5,92 mg\/L/).waitFor();
    await select.selectOption({ label: "Sd El Bosque" });
    await panel
      .getByText("Mapocho → Las Mercedes → D El Rosario → Sd El Bosque")
      .waitFor();
    assert.equal(
      await panel.locator('[data-canal][data-route="true"]').count(),
      3,
    );
    await panel.getByRole("button", { name: "19 dic", exact: true }).click();
    await panel.getByText(/Hora de cierre desconocida/).waitFor();
    await panel.getByText(/Muestra de las 17:00/).waitFor();
    assert.equal(await panel.getByText(/5,65 mg\/L/).count(), 0);
    await panel.getByRole("button", { name: "21 dic", exact: true }).click();
    await panel.getByText(/4,032 mg\/L/).waitFor();
    await panel.getByText(/2,495 mg\/L/).waitFor();
    const plan = await panel
      .getByText("Descargar plantilla", { exact: true })
      .getAttribute("href");
    const log = JSON.parse(decodeURIComponent(plan.split(",")[1]));
    assert.equal(log.start, "mapocho");
    assert.equal(log.date, "2026-12-21");
    assert.equal(log.edges.length, 3);
    assert.equal(log.edges[0].to, "05753010001100000000000");
    await panel.getByText("Bitácora local de la ruta").click();
    log.revision = "mock-gate";
    log.window = [60, 65];
    log.edges[0].travel = [5, 10];
    log.edges[0].source = "test";
    log.edges[1].records = [
      { action: "closed", start: 65, end: 76, source: "test" },
    ];
    await panel.getByLabel("Abrir bitácora").setInputFiles({
      name: "test.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(log)),
    });
    await panel.getByText(/Paso cerrado en la bitácora local/).waitFor();
    assert.equal(
      await panel.locator('[data-canal][data-route="true"]').count(),
      1,
    );
    await panel.getByRole("button", { name: "Quitar bitácora" }).click();
    assert.equal(
      await panel.locator('[data-canal][data-route="true"]').count(),
      3,
    );
    await panel.getByLabel("Abrir bitácora").setInputFiles({
      name: "test.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(log)),
    });
    await panel.getByText(/Paso cerrado en la bitácora local/).waitFor();
    await panel.getByRole("button", { name: "4 dic", exact: true }).click();
    assert.equal(
      await panel.getByText(/Paso cerrado en la bitácora local/).count(),
      0,
    );
    assert.equal(
      await panel.locator('[data-canal][data-route="true"]').count(),
      3,
    );
    await panel.getByRole("button", { name: "Sin nueva entrada" }).click();
    assert.equal(
      await panel.locator('[data-canal][data-route="true"]').count(),
      0,
    );
    await panel.getByText(/agua que ya había ingresado/).waitFor();
    assert.ok(
      await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
    await panel.getByRole("button", { name: "Volver al río" }).click();
    await panel.getByLabel("Minutos desde la descarga").waitFor();
    assert.deepEqual(errors, []);
    console.log("Las Mercedes passed", width);
    await page.close();
  }
} finally {
  await browser.close();
}
