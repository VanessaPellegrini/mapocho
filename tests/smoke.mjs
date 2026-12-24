import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: width > 500 ? 900 : 844 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    await page.goto(process.env.MAPOCHO_URL || "http://localhost:4173/");
    await page
      .getByRole("button", { name: "Buscar tramo" })
      .waitFor({ timeout: 12000 });
    await page.waitForSelector("[data-ready=true]");
    await page.waitForFunction(() => document.fonts.status === "loaded");
    if (process.env.GPU) {
      await page.getByText("3D", { exact: true }).waitFor();
      await page.getByTitle("Cambiar relieve").click();
      await page.getByText("2D", { exact: true }).waitFor();
      await page.getByTitle("Cambiar relieve").click();
    }
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + "/" + width + ".png" });
    await page.getByRole("button", { name: "Recorrer la cuenca" }).click();
    await page.getByText("Seguir el cauce hasta el Pacífico").click();
    await page.getByLabel("Recorrido cordillera a costa").fill("550");
    await page.getByRole("button", { name: "Salir del recorrido" }).click();
    await page.getByRole("button", { name: "Modo científico" }).click();
    await page.getByText("Ficha técnica").waitFor();
    await page.getByRole("button", { name: "Buscar tramo" }).click();
    const fetched = page.waitForResponse(
      (r) => r.url().includes("/data/tiles/") && r.ok(),
    );
    await page.getByRole("searchbox").fill("avenida andres bello");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Calle Avenida Andrés Bello", exact: true })
      .click();
    await fetched;
    await page.waitForSelector('[data-detail="loaded"]');
    await page.locator(".street").waitFor();
    if (process.env.SHOTS)
      await page.screenshot({
        path: process.env.SHOTS + "/street" + width + ".png",
      });
    await page.getByRole("button", { name: "Buscar tramo" }).click();
    await page.getByRole("searchbox").fill("mercedes");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Las Mercedes", exact: true })
      .click();
    await page.getByRole("heading", { name: "Las Mercedes" }).waitFor();
    await page.getByRole("button", { name: "Aguas arriba" }).click();
    await page
      .getByText("Río San Francisco", { exact: true })
      .first()
      .waitFor();
    await page.getByRole("button", { name: "Compartir" }).click();
    const link = await page.getByLabel("Enlace a esta vista").inputValue();
    await page.keyboard.press("Escape");
    await page.goto(link);
    await page.reload();
    await page.getByRole("heading", { name: "Las Mercedes" }).waitFor();
    await page.getByRole("button", { name: "Laboratorio" }).click();
    await page.getByRole("button", { name: "Ramal de prueba" }).click();
    await page.getByText("Las Mercedes", { exact: true }).last().waitFor();
    await page.getByText("Rutas interrumpidas", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Balance de masa" }).click();
    await page.getByText("Masa en el lecho").waitFor();
    await page.getByRole("button", { name: "Compuerta y transporte" }).click();
    await page.getByText("Cerrada", { exact: true }).waitFor();
    await page.getByLabel("Minuto de llegada").fill("585");
    await page.getByText("Abierta", { exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Informes DGA" }).click();
    assert.ok(
      (await page.locator('a[href^="https://firmador.mop.gob.cl/"]').count()) >
        0,
    );
    await page.keyboard.press("Escape");
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    assert.deepEqual(errors, []);
    await page.waitForFunction(
      () => navigator.serviceWorker.controller?.state === "activated",
    );
    await page.context().setOffline(true);
    await page.reload();
    await page.waitForSelector("[data-ready=true]", { timeout: 8000 });
    await page.getByText("Sin conexión", { exact: false }).first().waitFor();
    await page.context().setOffline(false);
    console.log("Passed including offline reload", width);
    await page.close();
  }
} finally {
  await browser.close();
}
