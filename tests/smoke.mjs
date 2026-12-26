import { readFileSync } from "node:fs";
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
    let offline = false;
    page.on("requestfailed", (request) => {
      if (offline && request.url().includes("/data/tiles/")) return;
      if (request.failure()?.errorText === "net::ERR_ABORTED") return;
      errors.push(request.url());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    await page.goto(process.env.MAPOCHO_URL || "http://localhost:4173/");
    await page
      .getByRole("button", { name: "Buscar tramo" })
      .waitFor({ timeout: 12000 });
    await page.waitForSelector("[data-ready=true]");
    assert.equal(
      await page
        .getByLabel(
          "Mapa interactivo. También puedes elegir un tramo desde el buscador.",
          { exact: true },
        )
        .count(),
      1,
    );
    assert.equal(
      await page
        .getByRole("button", {
          name: "Aportes",
          exact: true,
          includeHidden: true,
        })
        .count(),
      0,
      "Aportes should be absent from the default viewer",
    );
    await page.waitForFunction(() => document.fonts.status === "loaded");
    await page.getByRole("button", { name: "Informes DGA" }).click();
    const reports = page.getByRole("dialog");
    await reports.getByText(/0,83 mg\/L/).waitFor();
    await reports.getByText(/Maipo inferior/).waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Acerca del mapa" }).click();
    await page.getByText("Mapa base guardado", { exact: false }).waitFor();
    await page.evaluate(async () => {
      const res = await fetch("./data/tiles/19-15.json");
      if (!res.ok) throw Error("Missing fixture tile");
    });
    offline = true;
    await page.context().setOffline(true);
    await page.getByRole("button", { name: "Guardar sector" }).click();
    await page.getByText("Descarga incompleta", { exact: false }).waitFor();
    await page.getByText(/faltan 11 de 12 archivos/).waitFor();
    assert.equal(
      await page.getByText("Sector guardado", { exact: false }).count(),
      0,
    );
    await page.context().setOffline(false);
    offline = false;
    await page.getByRole("button", { name: "Guardar sector" }).click();
    await page
      .getByText("Sector guardado", { exact: false })
      .waitFor({ timeout: 12000 });
    await page.keyboard.press("Escape");
    if (process.env.GPU) {
      await page.getByText("3D", { exact: true }).waitFor();
      await page.getByTitle("Cambiar relieve").click();
      await page.getByText("2D", { exact: true }).waitFor();
      await page.getByTitle("Cambiar relieve").click();
    }
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + "/" + width + ".png" });
    await page.getByRole("button", { name: "Recorrer la cuenca" }).click();
    await page
      .getByRole("button", { name: "Los Bronces · Inspección SMA" })
      .click();
    await page
      .getByRole("heading", { name: "Estero Dolores", exact: true })
      .waitFor();
    await page.getByRole("button", { name: /P2 · San Francisco/ }).click();
    await page.getByText("pH 6,34", { exact: true }).waitFor();
    if (width === 390) {
      const scene = await page.locator(".map").boundingBox();
      const controls = await page.locator(".maptools").boundingBox();
      await page.getByRole("button", { name: "Compartir" }).click();
      const url = await page.getByLabel("Enlace a esta vista").inputValue();
      const params = new URLSearchParams(new URL(url).hash.slice(1));
      await page.keyboard.press("Escape");
      const y = await page.evaluate(async () => {
        const { inspection } = await (await fetch("./data/basin.json")).json();
        return inspection.sites[0].point[1];
      });
      const radius = 10;
      const space =
        scene.y +
        scene.height / 2 +
        (y - Number(params.get("y"))) *
          Math.min(scene.width / 780, scene.height / 570) *
          Number(params.get("k"));
      assert.ok(space - radius > controls.y + controls.height);
      await page.mouse.click(
        scene.x + scene.width / 2,
        scene.y +
          scene.height / 2 +
          0.55 *
            Math.min(scene.width / 780, scene.height / 570) *
            Number(params.get("k")),
      );
      const samples = page.getByRole("dialog", {
        name: "Muestras de la cuenca",
      });
      await samples.getByText("P2 · San Francisco", { exact: true }).waitFor();
      await samples.getByText("6,34", { exact: true }).waitFor();
      await page.keyboard.press("Escape");
    }
    if (process.env.SHOTS)
      await page.screenshot({
        path: process.env.SHOTS + "/headwater" + width + ".png",
      });
    await page.getByRole("button", { name: "Recorrer la cuenca" }).click();
    await page.getByText("Seguir el cauce hasta el Pacífico").click();
    await page.getByLabel("Recorrido cordillera a costa").fill("550");
    await page.getByRole("button", { name: "Salir del recorrido" }).click();
    assert.equal(await page.getByLabel("Fecha de consulta").inputValue(), "8");
    await page.getByLabel("Fecha de consulta").fill("30");
    await page
      .getByRole("button", { name: "Ver la fecha de inspección" })
      .click();
    assert.equal(await page.getByLabel("Fecha de consulta").inputValue(), "8");
    await page.getByLabel("Fecha de consulta").fill("30");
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
    await page.getByText("Explicar recorrido").click();
    await page.getByLabel("Extremo de la ruta").selectOption("sf");
    await page
      .getByText(/Río San Francisco → Río Mapocho → Las Mercedes/)
      .waitFor();
    await page.getByText(/Sin horario de paso/).waitFor();
    await verifyLogbook(page);
    await page.getByRole("button", { name: "Compartir" }).click();
    const link = await page.getByLabel("Enlace a esta vista").inputValue();
    await page.keyboard.press("Escape");
    assert.doesNotMatch(link, /private-hydro|private-travel|gate-file/);
    await page.goto(link);
    await page.reload();
    await page.getByRole("heading", { name: "Las Mercedes" }).waitFor();
    assert.equal(await page.getByText(/private-hydro/).count(), 0);
    await page.getByRole("button", { name: "Laboratorio" }).click();
    await page.getByRole("button", { name: "Ramal de prueba" }).click();
    await page.getByText("Las Mercedes", { exact: true }).last().waitFor();
    await page.getByText("Rutas interrumpidas", { exact: true }).waitFor();
    const entry = "05753020001010000000000";
    await page.getByLabel("Canal de entrada").selectOption(entry);
    await page
      .locator(".affected")
      .getByText("La Palomera", { exact: true })
      .waitFor();
    const scenario = await page
      .getByRole("link", { name: "Exportar escenario sintético" })
      .evaluate(async (a) => (await fetch(a.href)).json());
    assert.equal(scenario.origin, "sf");
    assert.deepEqual(
      scenario.removed.map((row) => row.id),
      [entry],
    );
    await page.getByRole("button", { name: "Ventana de paso" }).click();
    await page.getByRole("button", { name: "Ejemplo sintético" }).click();
    await page.getByText("09:50 a 09:59 · Abierta").waitFor();
    await page.getByText("10:00 a 10:10 · Cerrada").waitFor();
    await page.getByText("10:00 a 10:09 · Sin registro").waitFor();
    await page.getByLabel("Solo orden de cierre").check();
    await page
      .locator(".passage")
      .filter({ hasText: "Control G" })
      .getByText("09:50 a 10:10 · Sin registro")
      .waitFor();
    await page.getByRole("button", { name: "Calidad por uso" }).click();
    await page.getByRole("button", { name: "Ejemplo sintético" }).click();
    await page.getByText("Supera el límite del ejemplo").waitFor();
    await page.getByText("Bajo detección", { exact: true }).waitFor();
    await page.getByLabel("Uso del agua").selectOption("drinking");
    await page.getByText("Referencia incompatible").first().waitFor();
    await page.getByLabel("Día de corte").fill("9");
    await page.getByText("Retirado").waitFor();
    await page.getByRole("button", { name: "Balance de masa" }).click();
    await page.getByText("Masa en el lecho").waitFor();
    await page.getByRole("button", { name: "Compuerta y transporte" }).click();
    await page.getByRole("button", { name: "Ejemplo sintético" }).click();
    await page.getByText("Cerrada", { exact: true }).waitFor();
    await page.getByLabel("Minuto de llegada").fill("585");
    await page.getByText("Abierta", { exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Informes DGA" }).click();
    await page.getByText("Historial documental de San Enrique").click();
    assert.equal(
      await page
        .locator("dialog")
        .getByText(/Municipalidad de Pudahuel/)
        .count(),
      3,
    );
    await page
      .locator("dialog")
      .getByText(/Gobierno de Chile/)
      .waitFor();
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
    offline = true;
    await page.context().setOffline(true);
    await page.reload();
    await page.waitForSelector("[data-ready=true]", { timeout: 8000 });
    await page.getByText("Sin conexión", { exact: false }).first().waitFor();
    await page.getByRole("button", { name: "Acerca del mapa" }).click();
    await page.getByText("Mapa base guardado", { exact: false }).waitFor();
    await page.getByRole("link", { name: "Inventario de archivos" }).waitFor();
    await page.keyboard.press("Escape");
    await monitor(page, width);
    await inspectRouting(page, width);
    await baselineEvidence(page, width);
    await networkEvidence(page, width);
    await inspectBranch(page, width);
    await inspectIrrigation(page, width);
    assert.deepEqual(errors, []);
    await page.context().setOffline(false);
    console.log("Passed including offline reload", width);
    await page.close();
  }
} finally {
  await browser.close();
}
async function inspectIrrigation(page, width) {
  await page.getByTitle("Capas", { exact: true }).click();
  await page.getByLabel("Nombres", { exact: true }).uncheck();
  await page.getByLabel("Áreas de riego y bocatomas").click();
  const search = page.getByLabel("Buscar área o bocatoma");
  await search.fill("las mercedes");
  await page.getByRole("button", { name: /LAS MERCEDES · 191/ }).click();
  await page.getByText("Operación sin verificar").waitFor();
  await search.fill("1");
  await page.getByRole("button", { name: /Área 1 · MELIPILLA/ }).click();
  await page.getByText("Sin conexión documentada").waitFor();
  await page.getByText("Registros de riego locales").click();
  const file = page.getByLabel("Cargar registros locales");
  const input = await page.evaluate(async () => {
    const { release, canals } = await (await fetch("./data/basin.json")).json();
    const { version } = await (await fetch("./data/irrigation.json")).json();
    return {
      release,
      version,
      records: [
        {
          area: 1,
          canal: canals[0].id,
          from: "2026-11-23",
          until: "2026-12-23",
          kind: "connection",
          source: "https://example.org/private",
        },
      ],
    };
  });
  await file.setInputFiles({
    name: "record.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(input)),
  });
  await page.getByText("Entrega sin registro").waitFor();
  if (process.env.SHOTS)
    await page.screenshot({
      path: process.env.SHOTS + "/irrigation" + width + ".png",
    });
  await page.getByRole("button", { name: "Compartir" }).click();
  assert.doesNotMatch(
    await page.getByLabel("Enlace a esta vista").inputValue(),
    /private|example|area=|record/,
  );
  const url = await page.getByLabel("Enlace a esta vista").inputValue();
  const params = new URLSearchParams(new URL(url).hash.slice(1));
  assert.equal(params.get("irrigation"), input.version);
  assert.equal(params.get("labels"), "false");
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Rastrear canal aguas arriba" })
    .click();
  await page
    .locator('button[aria-pressed="true"]')
    .filter({ hasText: "Aguas arriba" })
    .waitFor();
  await page.goto(url);
  await page.reload();
  await page.getByLabel("Buscar área o bocatoma").waitFor();
  await page.getByTitle("Capas", { exact: true }).click();
  assert.equal(
    await page.getByLabel("Nombres", { exact: true }).isChecked(),
    false,
  );
  assert.equal(await page.getByText("Entrega sin registro").count(), 0);
  await page.goto(url.replace(input.version, "outdated"));
  await page.reload();
  await page.getByText(/Versión de riego no disponible/).waitFor();
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    width,
  );
}
async function monitor(page, width) {
  const date = page.getByLabel("Fecha de consulta");
  await date.fill("26");
  await page.getByText("Orden preventiva de la DGA · 19 dic").waitFor();
  assert.equal(await page.getByText("El Labrador · 21 dic").count(), 0);
  await date.fill("28");
  await page.getByText("El Labrador · 21 dic").waitFor();
  await page
    .getByRole("button", { name: "Comparar muestras de canales" })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("4,032", { exact: true }).waitFor();
  const download = JSON.parse(
    decodeURIComponent(
      (await dialog.getByText("Exportar JSON").getAttribute("href")).split(
        ",",
      )[1],
    ),
  );
  assert.equal(download.coverage.filter((row) => row.station).length, 3);
  assert.equal(download.monitoring.stations.MAL.canal, null);
  assert.ok(!JSON.stringify(download).includes("example.org/private"));
  await dialog.getByText(/Posterior al corte/).waitFor();
  await dialog.getByLabel("Punto de muestreo").selectOption("MAL");
  await dialog.getByText("<0,00004", { exact: true }).waitFor();
  assert.equal(
    await dialog.getByRole("button", { name: /Ver canal/ }).count(),
    0,
  );
  await dialog.getByText(/Contrastar el modelo/).click();
  await dialog.getByText("−0,3386", { exact: true }).waitFor();
  assert.ok(
    await dialog.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth &&
        el.querySelector(".sheet").scrollWidth <=
          el.querySelector(".sheet").clientWidth,
    ),
  );
  if (process.env.SHOTS)
    await page.screenshot({
      path: process.env.SHOTS + "/monitor" + width + ".png",
    });
  await dialog.getByLabel("Punto de muestreo").selectOption("LAG");
  await dialog.getByRole("button", { name: "Ver canal Lo Aguirre" }).click();
  await page
    .getByRole("heading", { name: "Lo Aguirre", exact: true })
    .waitFor();
  await page.getByText(/LAG · 06:35/).waitFor();
  await page.getByText("3 con muestra").waitFor();
  await page.getByText("392 sin muestra").waitFor();
  await page.getByRole("button", { name: "Compartir" }).click();
  const url = await page.getByLabel("Enlace a esta vista").inputValue();
  assert.equal(
    new URLSearchParams(new URL(url).hash.slice(1)).get("coverage"),
    "true",
  );
  await page.keyboard.press("Escape");
  await page.goto(url);
  await page.reload();
  await page.getByText("3 con muestra").waitFor();
  await date.fill("29");
  await page.getByText("3 con muestra").waitFor();
  await date.fill("30");
  await page.getByText("2 con muestra").waitFor();
  await date.fill("31");
  await page.getByText("395 sin muestra").waitFor();
  await page.getByTitle("Capas", { exact: true }).click();
  await page.getByLabel("Muestras por canal").uncheck();
  await page.getByTitle("Capas", { exact: true }).click();
  assert.equal(await page.getByText("El Labrador · 21 dic").count(), 0);
  await date.fill("30");
  await page.getByRole("button", { name: "Recorrer la cuenca" }).click();
  await page
    .getByRole("button", { name: "Muestras de canales · ACHIPIA" })
    .click();
  await dialog.getByText(/Incluida en el corte/).waitFor();
  await dialog.getByText("0,308", { exact: true }).waitFor();
  await dialog.getByLabel("Fecha de muestreo").selectOption("2026-12-22");
  await dialog.getByText("0,575", { exact: true }).waitFor();
  await dialog.getByText("0,4215", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
}
async function verifyLogbook(page) {
  await page.getByText("Bitácora local de la ruta").click();
  const href = await page.getByText("Descargar plantilla").getAttribute("href");
  const input = JSON.parse(decodeURIComponent(href.split(",")[1]));
  assert.equal(input.edges.length, 2);
  input.window = [620, 630];
  input.revision = "gate-file";
  const gate = input.edges[1];
  gate.travel = [10, 20];
  gate.source = "private-travel";
  gate.records = [
    { start: 600, end: 615, action: "closed", source: "private-hydro" },
  ];
  const upload = async (data) =>
    page.getByLabel("Abrir bitácora").setInputFiles({
      name: "log.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
  await upload({ ...input, release: "stale" });
  await page.getByText(/Bitácora incompatible/).waitFor();
  await upload(input);
  await page.getByText("10:00 a 10:14 · Cerrada").waitFor();
  await page.getByText("10:15 a 10:20 · Sin registro").waitFor();
  await page.getByText(/private-hydro/).waitFor();
  const publicPath = await page
    .getByText("Descargar recorridos")
    .getAttribute("href");
  assert.doesNotMatch(publicPath, /private-hydro|private-travel|gate-file/);
}

async function inspectBranch(page, width) {
  await page.getByRole("button", { name: "Buscar tramo" }).click();
  await page.getByRole("searchbox").fill("las mercedes");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Las Mercedes", exact: true })
    .click();
  await page.getByRole("button", { name: "Aguas arriba" }).click();
  await page.getByRole("button", { name: "Ver riego aguas abajo" }).click();
  await page.getByText("Desde Las Mercedes").waitFor();
  await page.getByText("20 canales en la ruta").waitFor();
  await page.getByText("Sin áreas vinculadas para esta fecha").waitFor();
  await page.getByText("Desglose por canal").click();
  const table = page.getByRole("table", { name: /201 obras · 70 compuertas/ });
  assert.equal(await table.locator("tbody tr").count(), 20);
  await table
    .getByRole("rowheader", { name: /^Las Mercedes.*2 sin marcador/ })
    .waitFor();
  assert.ok(
    await table.evaluate(
      (el) => el.scrollWidth <= el.parentElement.clientWidth,
    ),
  );
  await page.getByText("Desglose por canal").click();
  await page.getByText("Obras de la CNR").click();
  const search = page.getByLabel("Buscar obra de la ruta");
  await search.fill("0575301000110000000000001");
  await page
    .getByRole("button", { name: /Bocatoma Permanente · Las Mercedes/ })
    .click();
  await page.getByText(/Coordenadas en revisión/).waitFor();
  await page.getByText(/67.031 m/).waitFor();
  await page
    .getByText(/PSAD56/)
    .first()
    .waitFor();
  if (process.env.SHOTS)
    await page.screenshot({
      path: process.env.SHOTS + "/works" + width + ".png",
    });
  await page.getByLabel("Solo registros sin marcador").check();
  await search.fill("0575301000110000000000035");
  await page
    .getByRole("button", { name: /Compuerta · Las Mercedes · 35/ })
    .click();
  await page.getByText(/Sin marcador. La ubicación/).waitFor();
  const canvas = await page.locator("canvas").last().boundingBox();
  await page.mouse.click(
    canvas.x + canvas.width / 2,
    canvas.y + canvas.height / 2,
  );
  await page
    .getByRole("heading", { name: "Bocatoma Permanente · Las Mercedes" })
    .waitFor();
  await page.getByText("Registros de riego locales").click();
  const input = await page.evaluate(async () => {
    const { release, canals } = await (await fetch("./data/basin.json")).json();
    const { version, zones } = await (
      await fetch("./data/irrigation.json")
    ).json();
    const id = canals.find((c) => c.name === "Las Mercedes").id;
    const canal = canals.find((c) => c.parent === id).id;
    const row = {
      canal,
      area: 1,
      from: "2026-12-23",
      until: "2026-12-23",
      source: "https://example.org/private-branch",
    };
    return {
      release,
      version,
      records: [
        { ...row, kind: "connection" },
        { ...row, kind: "delivered" },
        { ...row, kind: "withheld" },
        {
          ...row,
          area: zones.find((z) => z.id !== 1).id,
          kind: "connection",
          canal: canals.find((c) => c.name === "Lo Aguirre").id,
        },
      ],
    };
  });
  const file = page.getByLabel("Cargar registros locales");
  const load = (data) =>
    file.setInputFiles({
      name: "private.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
  await load({
    ...input,
    records: [...input.records, { ...input.records[0], area: -1 }],
  });
  await page
    .getByRole("alert")
    .filter({ hasText: "Archivo incompatible" })
    .waitFor();
  await page.getByText("Sin áreas vinculadas para esta fecha").waitFor();
  await load(input);
  await page.getByText("Áreas vinculadas · 1", { exact: true }).waitFor();
  const link = page.getByRole("button", {
    name: /Área 1 · Registros en conflicto/,
  });
  await link.waitFor();
  await page.getByLabel("Fecha de consulta").fill("29");
  await page.getByText("Sin áreas vinculadas para esta fecha").waitFor();
  await page.getByLabel("Fecha de consulta").fill("30");
  await link.click();
  await page
    .getByText("Registros en conflicto", { exact: true })
    .first()
    .waitFor();
  await page.getByRole("button", { name: "Compartir" }).click();
  assert.doesNotMatch(
    await page.getByLabel("Enlace a esta vista").inputValue(),
    /area=|private-branch|example.org|0575301000110000000000001/,
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Descartar 4 registros" }).click();
  await page.getByText("Sin conexión documentada").waitFor();
  await page.getByRole("button", { name: /Volver a los tramos/ }).click();
  await page
    .locator('button[aria-pressed="true"]')
    .filter({ hasText: "Aguas arriba" })
    .waitFor();
}
async function inspectRouting(page, width) {
  await page.getByRole("button", { name: "Laboratorio" }).click();
  await page.getByRole("button", { name: "Mezcla y desvíos" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("0,18 kg", { exact: true }).first().waitFor();
  await dialog.getByText("0,6 mg/L", { exact: true }).first().waitFor();
  const read = async (name) =>
    dialog
      .getByRole("link", { name })
      .evaluate(async (el) => (await fetch(el.href)).json());
  await dialog.getByRole("button", { name: "Ver Norte" }).click();
  assert.equal(await dialog.getByLabel("Consultar nodo").inputValue(), "north");
  await dialog.getByRole("button", { name: "Ver Canal" }).click();
  const original = await read("Descargar cálculo");
  assert.equal(original.query.solver, "mix-delay-v1");
  assert.equal(original.result.output_sha256.length, 64);
  assert.equal(original.variants.length, 2);
  assert.equal(original.result.nodes.divider.series[7].mg_l, null);
  assert.ok(
    original.variants[0].result.nodes.divider.total.kg >
      original.variants[1].result.nodes.divider.total.kg,
  );
  await dialog.getByLabel("Minuto de consulta").fill("7");
  await dialog.getByText("Sin agua", { exact: true }).first().waitFor();
  await dialog.getByLabel("Inicio del cierre").fill("7");
  await dialog.getByText("0,36 kg", { exact: true }).first().waitFor();
  assert.equal(await dialog.getByLabel("Minuto de consulta").inputValue(), "7");
  await dialog.getByLabel("Desvío hacia el canal").fill("50");
  await dialog.getByText("0,72 kg", { exact: true }).first().waitFor();
  await dialog.getByLabel("Aporte limpio").fill("6");
  await dialog.getByText("0,5 mg/L", { exact: true }).first().waitFor();
  assert.ok(
    await dialog
      .locator(".sheet")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  if (process.env.SHOTS)
    await page.screenshot({
      path: process.env.SHOTS + "/routing" + width + ".png",
    });
  await dialog.getByRole("button", { name: "Ver Sur" }).click();
  await dialog.getByText("Probar otra red sintética").click();
  const upload = async (data) =>
    dialog.getByLabel("Archivo de escenario").setInputFiles({
      name: "basin.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
  const plan = await read("Plantilla desde Lo Aguirre");
  assert.equal(plan.query.links.length, 1);
  assert.equal(plan.query.sources[0].m3_s, null);
  await upload(plan);
  await dialog.getByText(/El motor rechazó/).waitFor();
  Object.assign(plan.query, { seconds: 60, steps: 3 });
  Object.assign(plan.query.sources[0], { m3_s: 1, kg_s: 0.01, pulse: [0, 1] });
  Object.assign(plan.query.links[0], {
    allocation: "remainder",
    lag: 1,
    closed: [],
  });
  await upload({ ...plan, release: "stale" });
  await dialog.getByText(/Archivo incompatible/).waitFor();
  await upload(plan);
  await dialog.getByText("Red local · 2 nodos").waitFor();
  await dialog
    .getByRole("option", { name: /D Santa Adriana/ })
    .waitFor({ state: "attached" });
  const linked = await read("Descargar cálculo");
  assert.equal(linked.context.release, plan.release);
  assert.equal(linked.result.balance.out.kg, 0.6);
  await upload({ ...original.query, kind: "trace" });
  await dialog
    .getByText("Archivo incompatible. Usa un escenario de mezcla y desvíos.")
    .waitFor();
  await upload({ ...original.query, steps: 999999 });
  await dialog
    .getByText(
      "El motor rechazó el escenario. Revisa los tiempos, caudales y desvíos.",
    )
    .waitFor();
  const failed = await read("Descargar entrada rechazada");
  assert.equal(failed.query.steps, 999999);
  assert.equal(failed.status, "rejected");
  await upload(original.query);
  await dialog.getByText("Red local · 6 nodos").waitFor();
  assert.deepEqual((await read("Descargar cálculo")).result, original.result);
  await dialog.getByRole("button", { name: "Volver al ejemplo" }).click();
  await dialog
    .getByRole("button", { name: "Ver Sur", pressed: true })
    .waitFor();
  assert.equal(await dialog.getByLabel("Minuto de consulta").inputValue(), "7");
  await dialog.getByText("0,72 kg", { exact: true }).first().waitFor();
  await page.keyboard.press("Escape");
}

async function networkEvidence(page, width) {
  const date = page.getByLabel("Fecha de consulta");
  await date.fill("28");
  await page.getByRole("button", { name: "Buscar tramo" }).click();
  await page.getByRole("searchbox").fill("paine");
  await page.getByText(/Paine · sin conexión verificada/).waitFor();
  await page.getByRole("searchbox").fill("santa cruz");
  await page
    .getByRole("button", { name: "Santa Cruz · Río Maipo · 1ª sección" })
    .waitFor();
  await page
    .getByRole("button", { name: "Santa Cruz · Río Mapocho" })
    .waitFor();
  await page.getByRole("searchbox").fill("rio san francisco");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Río San Francisco", exact: true })
    .click();
  await page.getByRole("button", { name: "Ver riego aguas abajo" }).click();
  await page.getByText("142 canales en la ruta").waitFor();
  await page.getByText("Revisar ramales").click();
  const panel = page.getByRole("region", { name: "Evidencia por ramal" });
  const selection = panel.getByLabel("Canal de la consulta");
  const group = panel.getByLabel("Filtrar ramales");
  const source = panel.getByLabel("Fuente de agua");
  await source.selectOption("rio san francisco");
  await panel.getByText("6 de 142 canales").waitFor();
  await source.selectOption("rio maipo 3a seccion");
  await panel.getByText("49 de 142 canales").waitFor();
  await selection.selectOption("05700010031010300000000");
  await panel.getByText(/Revisar trazado.*40,2 km/).waitFor();
  await source.selectOption("");
  await group.selectOption("samples");
  await panel.getByText("3 de 142 canales").waitFor();
  const blank = panel.getByRole("link", { name: "Plantilla de los ramales" });
  const log = await blank.evaluate(async (a) => (await fetch(a.href)).json());
  assert.equal(log.edges.length, 144);
  assert.equal(log.date, "2026-12-21");
  assert.equal(log.start, "sf");
  const gate = log.edges.find((e) => e.toName === "Las Mercedes");
  const child = log.edges.find((e) => e.from === gate.to);
  await selection.selectOption(gate.to);
  await panel.getByText(/BC7 · 05:45 y 17:20/).waitFor();
  await panel.getByText("4,032", { exact: true }).waitFor();
  await panel.getByLabel("Parámetro del canal").selectOption("Cu");
  await panel.getByText("0,930", { exact: true }).waitFor();
  log.window = [560, 570];
  log.revision = "private-shift";
  const river = log.edges.find((e) => e.to === "mapocho");
  river.travel = [10, 10];
  river.source = "private-travel";
  gate.records = [
    { action: "closed", start: 570, end: 581, source: "private-gate" },
  ];
  const load = (data) =>
    panel.getByLabel("Cargar bitácora de ramales").setInputFiles({
      name: "local.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
  await load(log);
  await panel.getByText(/private-shift/).waitFor();
  await group.selectOption("closed");
  await panel.getByText("20 de 142 canales").waitFor();
  await panel.getByRole("button", { name: "Ver grupo en el mapa" }).click();
  await page.getByText("Filtro local · 20 canales · 0 áreas").waitFor();
  await visibleCanals(page);
  if (process.env.SHOTS)
    await page.screenshot({
      path: process.env.SHOTS + "/group" + width + ".png",
    });
  await selection.selectOption(child.to);
  assert.equal(await page.getByText(/Filtro local ·/).count(), 0);
  await panel.getByText(/Interrupción en Las Mercedes/).waitFor();
  await panel.getByText(/Sin muestra asignada/).waitFor();
  await panel.getByText(/private-gate/).waitFor();
  await panel.getByRole("button", { name: "Centrar ramal" }).click();
  await panel.getByText(/Trazo destacado/).waitFor();
  await visibleCanals(page);
  assert.ok(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  if (process.env.SHOTS)
    await page.screenshot({
      path: process.env.SHOTS + "/network" + width + ".png",
    });
  await page.getByText("Registros de riego locales").click();
  const version = await page.evaluate(
    async () => (await (await fetch("./data/irrigation.json")).json()).version,
  );
  const row = {
    canal: child.to,
    area: 1,
    from: log.date,
    until: log.date,
    source: "https://example.org/private-service",
  };
  await page.getByLabel("Cargar registros locales").setInputFiles({
    name: "service.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version,
        release: log.release,
        records: ["connection", "delivered"].map((kind) => ({
          ...row,
          kind,
        })),
      }),
    ),
  });
  await panel.getByText(/Área 1 · Entrega declarada/).waitFor();
  await panel.getByRole("button", { name: "Ver grupo en el mapa" }).click();
  await page
    .getByText("Filtro local · 20 canales · 1 área", { exact: true })
    .waitFor();
  await panel.getByText(/Interrupción en Las Mercedes/).waitFor();
  await page.getByRole("button", { name: "Compartir" }).click();
  assert.doesNotMatch(
    await page.getByLabel("Enlace a esta vista").inputValue(),
    /private-|area=|example.org/,
  );
  await page.keyboard.press("Escape");
  assert.doesNotMatch(await blank.getAttribute("href"), /private-/);
  await load({ ...log, date: "2026-12-20" });
  await panel.getByRole("alert").waitFor();
  assert.equal(await page.getByText(/Filtro local ·/).count(), 0);
  assert.doesNotMatch(await panel.innerText(), /private-gate|private-shift/);
  await load(log);
  await panel.getByText(/private-shift/).waitFor();
  await date.fill("30");
  assert.doesNotMatch(
    await panel.innerText(),
    /private-gate|private-shift|Entrega declarada/,
  );
  await page.getByRole("button", { name: "Descartar 2 registros" }).click();
  await page.getByRole("button", { name: /Volver a los tramos/ }).click();
}

async function visibleCanals(page) {
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector("canvas[aria-label]");
      const box = canvas.getBoundingClientRect();
      const y1 = document
        .querySelector(".terrain")
        .getBoundingClientRect().bottom;
      const y2 = document.querySelector(".legend").getBoundingClientRect().top;
      const pixels = canvas
        .getContext("2d")
        .getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let p = 0; p < pixels.length; p += 4) {
        if (pixels[p] !== 83 || pixels[p + 1] !== 36 || pixels[p + 2] !== 163)
          continue;
        const y =
          box.top +
          (Math.floor(p / 4 / canvas.width) * box.height) / canvas.height;
        if (y < y1 || y > y2) return false;
        count++;
      }
      return count > 5;
    },
    null,
    { timeout: 3200 },
  );
}

async function baselineEvidence(page, width) {
  const date = page.getByLabel("Fecha de consulta");
  await date.fill("30");
  await page.getByText("Línea de base local", { exact: true }).click();
  const panel = page.getByRole("region", { name: "Serie histórica" });
  const link = panel.getByRole("link", { name: "Plantilla de mediciones" });
  const blank = await link.evaluate(async (a) => (await fetch(a.href)).json());
  assert.equal(blank.kind, "baseline");
  assert.equal(blank.as_of, "2026-12-23");
  assert.equal(blank.records[0].result, "missing");
  const series = JSON.parse(readFileSync("fixtures/baseline.json"));
  const data = { ...series, release: blank.release, reach: blank.reach };
  const upload = (source) =>
    panel.getByLabel("Abrir serie local").setInputFiles({
      name: "private-history.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(source)),
    });
  await upload({ ...data, release: "stale" });
  await panel.getByRole("alert").waitFor();
  await upload({ ...data, reach: "elsewhere" });
  await panel.getByRole("alert").waitFor();
  await upload(data);
  await panel.getByText("2 diferencias · 1 bajo límite").waitFor();
  await panel.getByText("fictional-lab-revised-2", { exact: false }).waitFor();
  await panel.getByText(/\+0,25 mg\/L/).waitFor();
  await panel.getByText(/<0,05 mg\/L/).waitFor();
  await panel
    .getByText("Fuera del intervalo de caudal", { exact: true })
    .waitFor();
  await panel.getByText("Cobertura previa").scrollIntoViewIfNeeded();
  assert.ok(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  if (process.env.SHOTS)
    await page.screenshot({
      path: process.env.SHOTS + "/baseline" + width + ".png",
    });
  const raw = await page
    .locator('aside a[download="mapocho.json"]')
    .getAttribute("href");
  assert.doesNotMatch(raw, /fictional-|test-station/);
  await page.getByRole("button", { name: "Compartir" }).click();
  assert.doesNotMatch(
    await page.getByLabel("Enlace a esta vista").inputValue(),
    /fictional-|test-station/,
  );
  await page.keyboard.press("Escape");
  await date.fill("29");
  await panel.getByText("3 diferencias · 1 bajo límite").waitFor();
  assert.doesNotMatch(await panel.innerText(), /fictional-lab-revised-2/);
  await date.fill("28");
  await panel
    .getByText("Sin resultado objetivo al corte", { exact: true })
    .waitFor();
  assert.doesNotMatch(
    await panel.innerText(),
    /fictional-lab-current|Cobertura previa/,
  );
  await date.fill("30");
  await panel.getByText("2 diferencias · 1 bajo límite").waitFor();
  await upload({ ...data, flow_range: [20, 1] });
  await panel.getByRole("alert").waitFor();
  assert.doesNotMatch(await panel.innerText(), /fictional-/);
  await upload(data);
  await panel.getByText("2 diferencias · 1 bajo límite").waitFor();
  await page.getByText("Línea de base local", { exact: true }).click();
  await page.getByText("Línea de base local", { exact: true }).click();
  assert.doesNotMatch(await panel.innerText(), /fictional-/);
  await page.getByText("Línea de base local", { exact: true }).click();
}
