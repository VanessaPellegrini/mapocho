import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const site = process.env.MAPOCHO_URL;
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    page.setDefaultTimeout(5000);
    const failures = [];
    page.on("pageerror", (e) => failures.push(e.message));
    const role = (name) => page.getByRole("button", { name, exact: true });
    const note = "private-ui-check-" + width;
    const open = () => role("Aportes").click();
    async function login(key) {
      await page.getByLabel("Código de acceso").fill(key);
      await role("Ingresar").click();
      await role("Salir de la cuenta").waitFor();
    }
    await page.goto(site);
    await page.locator("[data-ready=true]").waitFor();
    await open();
    await page.getByText(/El piloto de aportes termina el 23 dic/).waitFor();
    await page.keyboard.press("Escape");
    await page.getByLabel("Fecha de consulta").fill("30");
    await open();
    await login(process.env.TEST_CONTRIBUTOR);
    await role("Enviar aporte").click();
    await page.getByLabel("Descripción privada").fill(note);
    await role("Enviar a revisión").click();
    await page.getByText("Pendiente", { exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await open();
    await page
      .getByText("Sin aportes publicados para este tramo y fecha.")
      .waitFor();
    assert.equal(await page.getByLabel("Código de acceso").inputValue(), "");
    await login(process.env.TEST_MODERATOR);
    const lines = await role("Publicados").evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getClientRects().length;
    });
    assert.equal(lines, 1);
    await role("Revisar").click();
    await page.getByText(note, { exact: true }).waitFor();
    await role("Aprobar ficha").click();
    await page.getByText("Sin aportes pendientes.").waitFor();
    await role("Publicados").click();
    await page
      .locator("dialog article strong")
      .filter({ hasText: "Cambio de color" })
      .waitFor();
    assert.ok(!(await page.locator("dialog").innerText()).includes(note));
    await page.getByLabel("Nueva categoría").selectOption("odor");
    await role("Corregir categoría").click();
    await page
      .locator("dialog article strong")
      .filter({ hasText: "Olor inusual" })
      .waitFor();
    if (process.env.SHOTS)
      await page.screenshot({
        path: process.env.SHOTS + "/review" + width + ".png",
      });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    assert.ok(
      await page
        .locator("dialog .sheet")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    await role("Retirar publicación").click();
    await page
      .getByText("Sin aportes publicados para este tramo y fecha.")
      .waitFor();
    await role("Salir de la cuenta").click();
    await page.route("**/api/release", (route) =>
      route.fulfill({ json: { community: false } }),
    );
    await role("Historial").click();
    await page.getByText("Retirado", { exact: true }).first().waitFor();
    await role("Ver revisiones").first().click();
    await page
      .getByText(/Categoría corregida/)
      .first()
      .waitFor();
    await page.keyboard.press("Escape");
    await open();
    await page.getByText(/Aportes no habilitados/).waitFor();
    assert.equal(await page.getByLabel("Código de acceso").count(), 0);
    const stored = await page.evaluate(() =>
      JSON.stringify([
        localStorage,
        sessionStorage,
        location.href,
        document.cookie,
      ]),
    );
    assert.ok(!stored.includes(note));
    assert.ok(!stored.includes(process.env.TEST_MODERATOR));
    assert.ok(!stored.includes(process.env.TEST_CONTRIBUTOR));
    assert.deepEqual(failures, []);
    console.log("Moderation, corrections and privacy passed", width);
    await page.close();
  }
} finally {
  await browser.close();
}
