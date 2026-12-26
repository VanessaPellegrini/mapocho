import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      timezoneId: "Europe/Berlin",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(4000);
    await page.goto(process.env.MAPOCHO_URL || "http://localhost:4182/");
    await page.waitForSelector("[data-ready=true]");
    await page
      .getByRole("button", { name: "Los Bronces", exact: true })
      .click();
    const panel = page.getByRole("dialog", {
      name: "Los Bronces · Recorrido y cierres",
    });
    await panel.getByText(/Pendiente de validación experta/).waitFor();
    const slider = panel.getByLabel("Minutos desde la descarga");
    const play = panel.getByRole("button", { name: "Reproducir recorrido" });
    const path = panel.locator(".journeySpan");
    await path.waitFor({ state: "attached" });
    await play.click();
    await page.waitForFunction(
      () => Number(document.querySelector(".journeyClock input").value) > 0,
    );
    await panel.getByRole("button", { name: "Pausar recorrido" }).click();
    await slider.fill("660");
    await panel.getByText("25 nov · 14:40", { exact: true }).waitFor();
    await page.waitForFunction(
      () =>
        Number(document.querySelector(".journeySpan")?.dataset.head) === 39600,
    );
    const shot = async (name) => {
      if (process.env.SHOTS)
        await page.screenshot({
          path: process.env.SHOTS + "/" + name + width + ".png",
        });
    };
    const map = panel.locator(".journeyMap");
    await map.getByText("San Enrique", { exact: true }).waitFor();
    await map.getByText("14:37", { exact: true }).waitFor();
    assert.equal(
      await map.locator(".journeyPin rect").first().getAttribute("fill"),
      "white",
    );
    const label = await map.getByText("Mapocho", { exact: true }).boundingBox();
    const key = await map.locator(".mapRegister").boundingBox();
    assert.ok(
      label.x >= key.x + key.width || label.y >= key.y + key.height,
      "The register must leave the Mapocho label visible",
    );
    await shot("incident");
    await slider.fill("704");
    await page.waitForFunction(
      () =>
        document.querySelector(".journeyPin rect")?.getAttribute("fill") ===
        "#7135ae",
    );
    await map.getByRole("img").getByText("El Bollo", { exact: true }).click();
    assert.equal(await slider.inputValue(), "485");
    await panel
      .getByText("Cese dentro de la ventana simulada", { exact: true })
      .waitFor();
    await panel
      .getByText("Cese posterior a la ventana", { exact: true })
      .waitFor();
    await panel.getByRole("button", { name: "Bocatomas", exact: true }).click();
    await panel.getByText(/14:37/).first().waitFor();
    await panel.getByText(/14:47/).first().waitFor();
    await panel.getByText(/15:24/).first().waitFor();
    await panel.getByLabel("Episodio de descarga").selectOption("5");
    assert.equal(await slider.inputValue(), "0");
    await panel
      .getByText(/Hora desconocida/)
      .first()
      .waitFor();
    await panel.locator(".journeySpan").waitFor({ state: "attached" });
    await panel
      .getByText("El día del cese coincide. Falta la hora.", { exact: true })
      .waitFor();
    await panel.getByText(/Salud autorizó reabrir Mallarauco/).waitFor();
    await shot("intakes");
    await panel
      .getByRole("button", { name: "Ir al cierre de San Enrique" })
      .click();
    assert.equal(await slider.inputValue(), "657");
    await panel.getByText("25 nov · 14:37", { exact: true }).first().waitFor();
    await panel
      .getByRole("button", { name: "Parámetros", exact: true })
      .click();
    const low = panel.getByLabel("Mínimo 1", { exact: true });
    await low.fill("2");
    assert.match(
      await panel.getByRole("alert").innerText(),
      /Revisa los parámetros/,
    );
    assert.equal(await path.count(), 0);
    await low.fill("0.5");
    await panel.getByLabel("Demora inicial en minutos").fill("60");
    await panel.getByText(/Antes del tramo/).waitFor();
    await slider.fill("80");
    await page.waitForFunction(
      () =>
        Number(document.querySelector(".journeySpan")?.dataset.head) === 1200,
    );
    const output = await panel.getByText("Exportar JSON").getAttribute("href");
    const manifest = JSON.parse(decodeURIComponent(output.split(",")[1]));
    assert.equal(manifest.input.lag_min, 60);
    assert.equal(manifest.input.sectors[0].slow, 0.5);
    assert.equal(manifest.operations.length, 5);
    assert.equal(manifest.release.length > 0, true);
    assert.ok(await panel.evaluate((p) => p.scrollWidth <= p.clientWidth + 1));
    await panel.getByLabel("Método 1", { exact: true }).selectOption("flow");
    await panel.getByRole("alert").waitFor();
    await low.fill("3");
    await panel.getByLabel("Máximo 1", { exact: true }).fill("6");
    await panel.getByLabel("Área 1", { exact: true }).fill("3");
    await panel.getByText(/Antes del tramo/).waitFor();
    await slider.fill("80");
    await page.waitForFunction(
      () =>
        Number(document.querySelector(".journeySpan")?.dataset.head) === 2400,
    );
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "detached" });
    assert.equal(await page.getByLabel("Fecha de consulta").inputValue(), "32");
    assert.deepEqual(errors, []);
    await page.close();
    console.log(
      "Incident replay, closure log and input validation passed",
      width,
    );
  }
} finally {
  await browser.close();
}
