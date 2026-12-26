import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      timezoneId: "Europe/Berlin",
    });
    page.setDefaultTimeout(9000);
    await page.goto(process.env.MAPOCHO_URL || "http://localhost:4173/");
    await page.getByRole("button", { name: "Laboratorio" }).click();
    const lab = page.getByRole("dialog");
    const button = (name) => lab.getByRole("button", { name, exact: true });
    assert.equal(
      await button("Ventana de paso").getAttribute("aria-pressed"),
      "true",
    );
    assert.doesNotMatch(
      await lab.innerText(),
      /Control G|De A a F|Datos sintéticos/,
    );
    for (const n of [42, 91, 107]) {
      const source = lab.locator('a[href$="1104458097#page=' + n + '"]');
      assert.equal(await source.count(), 1);
      assert.equal(await source.getAttribute("target"), "_blank");
    }
    assert.match(await lab.innerText(), /11:40.*13:40/);
    const slider = lab.getByLabel("Minutos desde el inicio del rebalse");
    await slider.fill("0");
    await lab.getByText("Sin ceses registrados en este intervalo.").waitFor();
    await button("Consultar San Enrique a las 14:37").click();
    assert.equal(await slider.inputValue(), "657");
    await slider.fill("704");
    await lab.getByText("Vitacura y El Bollo", { exact: false }).waitFor();
    const file = await lab
      .getByRole("link", { name: "Descargar registros y fuentes" })
      .evaluate(async (a) => (await fetch(a.href)).json());
    assert.equal(file.stops.length, 4);
    assert.equal(file.samples.rows[2].dissolvedMn, 1.824);
    assert.equal(file.discharge.start, "2026-11-25T03:40");
    assert.ok(await lab.evaluate((el) => el.scrollWidth <= el.clientWidth));
    if (process.env.SHOTS)
      await page.screenshot({
        path: process.env.SHOTS + "/records-" + width + ".png",
      });
    await button("Compuerta y transporte").click();
    assert.match(await lab.innerText(), /Las Mercedes.*hora sin verificar/is);
    assert.equal(await lab.locator('a[href*="Res-ex-2425"]').count(), 1);
    await button("Calidad por uso").click();
    assert.match(await lab.innerText(), /1,824/);
    assert.equal(await lab.locator('a[href$="1104458097#page=92"]').count(), 1);
    assert.match(await lab.innerText(), /Manganeso disuelto/);
    await lab.getByLabel("Fecha de muestreo").selectOption("2026-12-23");
    await lab.getByLabel("Estación ACHIPIA").selectOption("EBA");
    await lab.getByText(/Canal seco/).waitFor();
    await lab.getByLabel("Fecha de muestreo").selectOption("2026-12-21");
    for (const code of ["BC7", "LAG", "EBA", "MAL"]) {
      await lab.getByLabel("Estación ACHIPIA").selectOption(code);
      for (const n of [9, 10]) {
        assert.equal(
          await lab
            .locator('a[href*="achipia.gob.cl"][href$="#page=' + n + '"]')
            .count(),
          1,
        );
      }
      assert.ok(await lab.evaluate((el) => el.scrollWidth <= el.clientWidth));
    }
    assert.equal(await lab.locator('a[href*="achipia.gob.cl"]').count(), 2);
    await button("Ejemplo sintético").click();
    await lab.getByText("Experimental · Datos sintéticos").waitFor();
    await button("Ventana de paso").click();
    assert.equal(await slider.count(), 1);
    await page.close();
    console.log("Sourced lab passed", width);
  }
} finally {
  await browser.close();
}
