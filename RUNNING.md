# Run Mapocho

Mapocho is a local basin explorer for Chile. Choose a river or irrigation canal, follow its possible upstream or downstream connections and inspect dated evidence. The laboratory is isolated from the map. A possible connection gives no information about water quality or parcel exposure.

## Quick start

Install a stable Rust toolchain with Cargo, Node.js 24 or newer, pnpm 10, uv and curl. The checked toolchain was Rust 1.100.1, Node 26 and pnpm 10.34.10. The wasm-bindgen CLI and Rust dependency must match.

```sh
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.130 --locked
pnpm install --frozen-lockfile
pnpm data
pnpm build
cargo run --locked --features server --bin explorer
```

Open [the local explorer](http://127.0.0.1:4182/). The server binds to loopback by default. Restart it after changing the release. Use a dedicated directory of public assets for `MAPOCHO_DIST`. Everything under it is served. Keep the API on loopback. The default build serves anonymous snapshot reads and local calculations. The default interface hides **Aportes**. Follow the [optional review setup](COMMUNITY.md) for authenticated submissions, private moderation and a public revision log. External hosting requires separate access and traffic controls.

The first preparation downloads a Chile OpenStreetMap extract (about 354 MB in the tested snapshot), elevation tiles, the irrigation inventory, three ACHIPIA reports and a DGA report index. Allow several GB of free space for dependencies and working files. Downloaded inputs stay in `target/sources`. To create a new snapshot without deleting the previous inputs, run `pnpm data --cache target/sources-next`. Verify it before rebuilding. Archive the previous build separately if you need to replay its links. Local caches are not a long-term archive.

For web development, run `pnpm dev` after data preparation. For static hosting on your own computer, use `docker compose up` after building and open [port 4183](http://127.0.0.1:4183/). Static mode uses the browser worker and omits the HTTP API. Offline mode requires a production build, a secure context such as localhost and a successful initial visit. Visited tiles can be evicted by the browser. External reports need network access.

## Save a sector offline

On the production build, center the area of interest. Open **Acerca del mapa** and wait for **Mapa base guardado**. Choose **Guardar sector** to save nearby streets, fields, parks and buildings. The selection uses the tile grid around the map center, independent of zoom. The count reflects the available coverage. It does not guarantee detail at every location. Move the center and repeat for another sector. Retry after an interruption to request only missing files.

**Inventario de archivos** downloads `snapshot.json`. In the reviewed build, the 16 base assets total about 7.16 MiB before compression. Another 175 indexed detail files total about 22.62 MiB. The displayed sizes exclude cache overhead and the manifest itself. The inventory includes the EPSG 32719 sample grid, the DGA catalog date, credits and file integrity values. Consult [sources and limits](#sources-and-limits) before distributing inputs.

Publish a complete build as one unit. An installed browser checks each base file before activating a new snapshot. Close all tabs for that installation to let a successful update activate. Save detail again after the change. An interrupted update leaves the installed version active. Browser eviction and first visits still require a network connection. See [ADR 0026](docs/adr/0026-offline-snapshots.md).

## Reproduce a calculation without map downloads

After fetching Rust dependencies, run any fixture through standard input. The CLI does not need a browser, an account or geographic files.

```sh
cargo run --locked --quiet < fixtures/trace.json
cargo run --locked --quiet < fixtures/gate.json
cargo run --locked --quiet < fixtures/paths.json
cargo run --locked --quiet < fixtures/quality.json
cargo run --locked --quiet < fixtures/baseline.json
cargo run --locked --quiet < fixtures/pulse.json
cargo run --locked --quiet < fixtures/transport.json
cargo run --locked --quiet < fixtures/routing.json
```

The trace starts at A and reaches B via J. The route to F through G is uncertain. The tributary T and the unrelated pipe P are absent. The gate example spans a closure and returns `unknown`. Operating intervals exclude their end, while a passage window includes both endpoints.

The pulse uses equal cells with an outflow collector. In the transport experiment, distance is in metres, time in seconds, mass in kilograms, dispersion in m²/s and transfer rates in inverse seconds. The explicit step requires the Courant number plus twice the diffusive number plus the outgoing storage fractions to be at most one. Bed and biota return fractions must also be at most one. The mass residual includes both collectors and all stores. A stable calculation can still be scientifically inappropriate.

## Play the calendar

Use **Reproducir** beside the date. **Pausar** holds the date. Dragging the slider stops playback. At the last date, play starts again from 23 November. The default build omits river arrows and their controls.

Choose a mode in **Muestras**. Shared views retain the mode and date.

- **Acumulado** starts selected. Samples stay visible after collection, including when paused. Rewind to remove later observations. Stronger violet marks the latest collection date. Earlier marks fade.
- **Diario** shows only samples collected on the selected date.
- **Oculto** hides the sample marks and summary. Reach details and reports remain available.

Select the summary to pause and open the list with original dates, ages at the selected date, values and sources. Select a mark to inspect matching records. The three field points have coordinates. Three canals match by name when the canal layer is visible. San Enrique and the unassigned Mallarauco station remain in the list. A historical reading describes its sampling date and location only. See [ADR 0034](docs/adr/0034-sample-history.md).

To restore the optional direction illustration, build with `VITE_SHOW_RIVER_FLOW=true pnpm build`. Use the same environment variable when running `node tests/playback.mjs` against that build. The arrows illustrate direction independently of time. **Pausar flujo** and **Reanudar flujo** operate on those arrows alone. Reduced motion keeps them static and hides the control. See [ADR 0033](docs/adr/0033-opt-in-river-flow.md).

For camera movement choose **Recorrer la cuenca → Seguir el cauce hasta el Pacífico**. Use **Repetir vuelo** at the coast. See [ADR 0030](docs/adr/0030-calendar-playback.md).

## Replay the Los Bronces incidents

Choose **Los Bronces** on the map or open `/?view=los-bronces`. Select an episode and press **Reproducir recorrido**. The orange interval follows the river by elapsed minutes from the reported start. Select a landmark for its earliest modeled passage. Select a November stop time to jump to the first episode at that minute. **Bocatomas** compares the dated stops and passage bounds. The day-only report for Las Mercedes retains its uncertainty.

In **Parámetros**, edit the upstream delay and either the speed range in m/s or discharge bounds in m³/s and positive wetted area in m² per sector. Allowed speeds range from 0.05 to 10 m/s. The input limits are software bounds. The defaults are uncalibrated. Closing the map discards edits. **Exportar JSON** includes the selected episode, source references, projected stations, scenario and output. Feed its `input` object to the CLI to reproduce the calculation. For a two-sector example run `cargo run --quiet < fixtures/journey.json`.

See [the Spanish source ledger](FUENTES-LOS-BRONCES.md) and [ADR 0035](docs/adr/0035-incident-replay.md). The boundaries describe possible travel timing only. No concentration or channel entry is inferred.

## Route a synthetic pulse

Open **Laboratorio → Mezcla y desvíos**. In [the six-node example](fixtures/routing.json), the upper source releases 0.006 kg/s for four minutes. At the junction, 4 m³/s of clean water joins 6 m³/s from upstream. A quarter of the mixture can enter the canal. It closes at minute 5 and reopens at minute 7. Water that entered before the closure continues downstream.

| Outlet | Tracer after 16 minutes |
| --- | ---: |
| North | 0.072 kg |
| South | 0.108 kg |
| River | 1.260 kg |

Of 9,600 m³ supplied, 6,540 m³ exit and 3,060 m³ remain in transit. Summing all stations would count the same water repeatedly. Changing the first travel time illustrates sensitivity. These runs give neither a probability nor an estimate for the real river.

Select a reach and open **Probar otra red sintética**. Download its worksheet, fill in the null fields in `query` and reopen the file on the same reach and release. Keep the order and endpoints. The worksheet identifies outside inflows separately. Supply their rates at the receiving nodes. Use a bare CLI input for a different network. The browser accepts 256 KiB worksheets. The HTTP limit for a bare scenario is 64 KiB. The browser computes locally. Experiment downloads include private input values, so inspect them before sharing.

* Use `mix-delay-v1`, 1–720 steps of 1–3,600 whole seconds each, up to 512 nodes, 1–512 links and 1–32 sources. Keep nodes × steps at most 69,120 and links × steps at most 92,160. Use 1–64 ASCII letters, digits, underscores or hyphens per ID. Avoid cycles. Supply every root.
* Each source supplies `m3_s` throughout (0.000001–1,000,000). Apply `kg_s` (0–1,000,000) only over `pulse`. All intervals use zero-based step indices and exclude their end.
* Set `lag` to 1–720 steps. At each split use exactly one `"allocation":"remainder"` with `"closed":[]`. Set the other allocations to `{"share":0.25}` or another explicit fraction. Their sum cannot exceed one. Supply up to 32 closure intervals per branch. A closed share goes to the remainder.
* For CLI replay pass the complete `query`, including `kind`. For `POST /api/routing` remove `kind`. Each station reports m³/s, kg per step and mg/L (null when dry). SHA-256 covers compact Rust serde_json encodings of the typed scenario without `kind` and the pair `[balance,nodes]` in sorted node order. See [ADR 0025](docs/adr/0025-branch-routing.md) for conservation checks.

## Try the map

1. Choose **Buscar tramo**, select **Las Mercedes**, then **Aguas arriba**. The named canal origin is a candidate connection. An open route label for natural channels denotes graph traversal only.
2. Choose **Laboratorio → Ramal de prueba** and inspect which branches lose a route when that intake is closed hypothetically. This never edits the observed network.
3. Choose the Mapocho and compare the dissolved manganese observations from 3 and 10 December. The 23 December report omits the analytical fraction, so comparison is unavailable. The timeline uses sample dates for measurements and issuance dates for document links.
4. Search **Avenida Andrés Bello**. Street matching uses the first indexed segment of a name inside the local corridor. Verify the location visually. The selected water reach is unchanged. A shared camera can disclose a location even though query text is omitted.
5. Choose **Recorrer la cuenca → Los Bronces · Inspección SMA** to inspect the plant and the three field samples from 1 December. The marker codes are local to the map. P2 is a downstream sample. Its original name in the inspection report differs from the nearby OpenStreetMap label.
6. Choose **Recorrer la cuenca → Seguir el cauce hasta el Pacífico**. The camera starts at the mapped Dolores vertex nearest P2. The flight follows shared vertices through the San Francisco, Mapocho and lower Maipo. Its speed is illustrative. The exact entry point remains unresolved. See [ADR 0020](docs/adr/0020-inspection-and-headwaters.md).

## Inspect channel coverage

Open **Recorrer la cuenca → Muestras de canales · ACHIPIA**. Choose an ANAM station and a collection day from 21–23 December. The five rounds cover 19 samples. Esperanza Bajo was dry at 05:43 on 23 December. The viewer keeps that visit separate from water samples. Each report has an issue date. The two later files also show their 24 December upload date. Times follow the report. The link on each time opens the relevant table. On 21 December, **Contrastar el modelo de ACHIPIA** shows observed minus median for the shared morning prediction. The two sites were sampled at different times. This is a check of the published table, with no validation of the Mapocho simulator.

**Ver canal** selects the sampling day and enables **Capas → Muestras por canal**. This layer uses **Diario**. Selecting **Acumulado** or **Oculto** disables it. Solid purple lines indicate name associations. Dashed lines indicate missing observations on that day. Turn off the irrigation layer to inspect coverage. The tested extract has 395 connected canals, including 24 direct origins on the Mapocho. Three roots match station names. MAL remains unassigned. The coverage download includes the selected collection day, calendar cutoff, all rounds with per-sample source revisions, units and the canal inventory without geometry. Values are decimal strings. A leading less-than sign preserves a reported bound. See [ADR 0022](docs/adr/0022-channel-monitoring.md).

## Review dated observations

The calendar ends on 25 December. The community submission pilot still ends on 23 December. **Informes DGA** shows government updates separately from the DGA catalog and includes a press summary for the lower Maipo. The 24 December San Enrique report lacks a collection date. See [ADR 0039](docs/adr/0039-monitoring-rounds.md).

**Informes DGA → Historial documental de San Enrique** filters the four observations by the date of the cited document. The main map continues to use the sampling date. The municipality's filing is dated 18 December. It cites earlier readings. Public availability times are unresolved.

**Laboratorio → Calidad por uso** opens the San Enrique self-monitoring table and ACHIPIA station selector. Each ACHIPIA sampling time links to the original report page. These measurements are not classified by use.

**Calidad por uso → Ejemplo sintético** uses fictional records with a common integer day origin. Choose the intended use and move the cutoff from day 5 through day 9. Day 7 includes results from two labs. A subsequent revision supersedes one result and the other lab withdraws its result. Download or run [the query](fixtures/quality.json) through the CLI.

For a custom `quality` query, assign a stable ID to each independent result and append its revisions in ascending order. Keep site and sample day stable. Use `{"value": 0.8}`, `{"below": 0.2}`, `"missing"` or `"withdrawn"`. A nondetection above the comparison limit is indeterminate. A quantified result equal to the maximum is within that limit. Reference validity includes both endpoints. The method fields must use reviewed identifiers. Omit the reference if applicability is unknown. External identifiers and source quality require independent review. This tool has no regulatory catalog or health classifications. See [ADR 0019](docs/adr/0019-document-clock-and-comparisons.md).

## Compare a local history

Open **Modo científico → Ficha técnica → Línea de base local** on a reach. Download **Plantilla de mediciones**. Retain its `reach`, `release` and `kind`. Use only authorized, non-personal records. This panel accepts a JSON file up to 2 MiB and 4,096 rows. It runs in memory and clears the file on removal, replacement, closing the local series or leaving the reach. The shared view and public JSON omit the series. The CLI prints private results to standard output.

Use [the fictional example](fixtures/baseline.json) to inspect the schema or exercise the CLI. Its reach and release are deliberately fictional. Supply ISO calendar dates (YYYY-MM-DD) in the same civil clock. The CLI uses `as_of` for document eligibility. In the browser the map date overrides that field. Set the CLI cutoff to the same date for replay.

* Set `event` to the first excluded baseline date and `target` to an observation ID sampled on or after that date. Give `flow_range` as a positive inclusive pair in m³/s and `flow_basis` as the source of the choice.
* Each row needs an ID, a positive integer revision, `source`, `site`, `sampled`, `issued`, `medium`, `parameter`, `unit`, `method`, `fraction`, `flow` and `result`. Treat each independent sample or analysis as a separate ID. Use increasing revisions and nondecreasing issue dates within an ID. A revision preserves site, sampled date and parameter. Keep identifiers and citations within 256 UTF-8 bytes each.
* Use `{"m3_s":12,"source":"gauge-record"}` for a documented flow. Use null for unknown flow, method or fraction. Report a nonnegative concentration as `{"value":1.25}`, a positive upper bound as `{"below":0.05}` or the literal string `"missing"` or `"withdrawn"`. Preserve the reported unit.

The example yields three differences at the 22 December cutoff. A withdrawal on 23 December leaves two differences and one upper bound. On 21 December the target is still unavailable. Each difference is the target minus one earlier measurement. Coverage counts rows in the same month with matching analytical details and comparable flows for each of five years before the event. No counts establish exposure or representative sampling. See [ADR 0028](docs/adr/0028-private-baselines.md).

## Explain a route

Select **Las Mercedes → Aguas arriba → Explicar recorrido**. Choose **Río San Francisco** as the endpoint. The arrows follow physical flow. The link into the canal is a declared origin with unresolved operation. Download the paths to inspect the input and the per-edge steps. The export contains the query, result, date and chosen endpoint. Send its `query` member to the CLI for replay.

### Private operating log

Under **Explicar recorrido → Bitácora local de la ruta**, download the JSON template for one route and day. Keep the release, direction, date, start, edge order, endpoints and controls unchanged. Use Santiago time for the pilot dates.

- Supply a nonempty `revision` and an inclusive `window` of two integer minutes from 0 to 1439. This is departure at the selected start downstream and arrival at the selected start upstream.
- Set each edge's `travel` to a minimum and maximum number of minutes from 0 to 1440 and identify its `source`. Leave `travel` null if unknown. A missing duration stops time propagation.
- On controlled edges only, add up to 64 entries in `records`. A fictional example is `{"start":600,"end":615,"action":"closed","source":"example-log"}`. The end is exclusive and may be 1440. Other actions are `open` and `order`. Use identifiers up to 256 UTF-8 bytes. Avoid personal information.

Choose **Abrir bitácora** for a file up to 512 KiB. Inspect the separate local result. Use **Quitar bitácora** to discard it. Changing date or route also resets it. Public exports and links omit the file. See [ADR 0023](docs/adr/0023-private-route-logbooks.md).

**Laboratorio → Ventana de paso** opens the [25 November records](FUENTES-LOS-BRONCES.md). The approximate change interval is relative to the reported start. Tap a stop time or move the slider to find stops within ten minutes of the selected time. This filter has no hydraulic meaning. Download the records with their source links. **Compuerta y transporte** separates reported stops from the December order.

**Ventana de paso → Ejemplo sintético** uses [the synthetic fixture](fixtures/paths.json). At 09:50 through 10:10, the first gate admits water through 09:59. Adding ten minutes makes the next possible window 10:00 through 10:09. Enable **Solo orden de cierre** and compare both routes. The download in this tab is a direct CLI input.

For custom `paths` queries, supply a release and operations revision, a start node, direction and links. Use a common integer minute origin. Each link has a physical `from` and `to`. A control sits at its upstream end. The optional `travel` pair gives minimum and maximum minutes after that control. A missing travel time stops temporal propagation. Missing `window` means structural search only. Passage windows are inclusive. Each record uses a half-open interval and an action of `open`, `closed` or `order` with a source identifier. The CLI echoes the revision labels. It cannot independently authenticate a file.

Each step references a zero-based input link and an optional parent step. Empty intervals mean unresolved timing. Closed intervals end that portion of the path. Unknown and conflicting intervals remain possible. Inspect `cycles` and `truncated` before drawing conclusions. See [ADR 0018](docs/adr/0018-timed-paths.md).

## Review operating windows across canals

Select **Río San Francisco → Ver riego aguas abajo → Revisar ramales**. On 21 December, **Con muestra del día** lists three name matches. Choose Las Mercedes and switch parameters to inspect the two reported values, units, times and source pages. A named station only applies to that canal. It does not describe its descendants.

Filter **Fuente de agua** to see six San Francisco canals, 87 Mapocho canals or 49 in the third Maipo section. A trace from the San Francisco excludes 251 connected canals on the two upstream Maipo sections and two on the Molina. All distances and links are candidates for review. The CIREN polygons cover a smaller area than the canal inventory. An empty area count cannot establish absence of irrigation.

Search by name or full canal code. Try Santa Cruz to see two separate sources. Paine is listed as unresolved. Select D San Jose (05700010031010300000000) to inspect the 40.2 km discrepancy between its closest mapped endpoint and the declared parent's geometry. See [ADR 0029](docs/adr/0029-maipo-sections.md).

Use **Plantilla de los ramales** to create a private file for the selected day. In the reviewed network this produces 144 links, including 142 canals. A selection inside Las Mercedes starts after its intake and covers only the 19 downstream links. The file uses the [single-route log format](#private-operating-log) with all internal edges in their original order. The `fromName` and `toName` fields help identify reaches. The engine uses the IDs. Leave unknown travel times null and unknown records empty. The file limit is 1 MiB.

To reproduce the fictional closure check on 21 December, start at the San Francisco and fill the exported file as follows.

1. Set `revision` to `"example"` and `window` to `[560,570]`. This covers 09:20 through 09:30 in Santiago.
2. On the link from `sf` to `mapocho`, set `travel` to `[10,10]` and `source` to `"example-travel"`.
3. On the link from `mapocho` to Las Mercedes, set `records` to `[{"action":"closed","start":570,"end":581,"source":"example-gate"}]`. This excludes arrivals through 09:40 inclusive.
4. Open **Cargar bitácora de ramales**, filter by **Recorrido interrumpido** and choose **Ver grupo en el mapa**. The 20 routes share the same obstruction. Select a descendant and check the recorded step. Replace the action with `"order"` to remove the interruption. An order supplies no observation of operation.

**Centrar ramal** highlights a single channel. Violet dashed borders identify areas with a current link in the [local service records](#inspect-irrigation-evidence). The group count deduplicates shared areas. Delivery statements remain separate from gate records and samples. Service links alone cannot establish exposure. Closing the review removes its private log. Changing the date also clears the analysis. Inspect the camera preview before sharing. See [ADR 0027](docs/adr/0027-downstream-review.md).

## Inspect irrigation evidence

Open **Capas → Áreas de riego y bocatomas**. Select a green area or square intake. Search by area number or intake name. CIREN polygons show irrigation areas. The hectares are the reported values, independent of the rendered geometry. The selected day uses the local civil date. The [DGA order](https://dga.mop.gob.cl/dga-ordena-el-cierre-de-bocatomas-del-rio-san-francisco-y-de-cauces-canales-o-sistemas-que-reciben-sus-aportes/) appears from 19 December. Individual gate operation remains unresolved.

Select **Las Mercedes → Ver riego aguas abajo → Desglose por canal**. Inspect the 20 possible canals including the start, 201 works and 70 gates in the tested extract. Totals include rows held for review. Each area counts once per supplying canal and once in the branch total. The blue outline requires a dated local service link. Click an area in the list to inspect the sources and follow a supply upstream. Leaving the layer restores the previous direction.

Under **Obras de la CNR**, search for code `0575301000110000000000001`. The diamond is a candidate location from the separate PSAD56 fields. The returned service geometry differs by about 67 km. Open **Ver ambas referencias**. Enable **Solo registros sin marcador** to inspect disputed names and offsets over 100 m. A work inventory does not establish which gates operated. The 131 CIREN intakes remain an independent layer of squares. See [ADR 0024](docs/adr/0024-downstream-irrigation-and-works.md).

For private service evidence, open **Registros de riego locales** and choose a JSON file of at most 1 MiB. Include no personal data. Files stay in browser memory until replaced, discarded or reloaded. Links to external sources open only on request. The share preview includes the camera, which may pinpoint a field. It omits the selection and file. See [ADR 0017](docs/adr/0017-irrigation-evidence.md).

The following example uses fictional identifiers. Replace the two version values with the ones shown in the panel. Use the area ID from the inventory and a canal ID from the local `web/public/data/basin.json`. Include a source for every assertion.

```json
{
  "release": "network-revision",
  "version": "irrigation-revision",
  "records": [
    {"area": 123, "canal": "sample", "kind": "connection", "from": "2026-12-01", "until": "2026-12-22", "source": "https://example.org/service"},
    {"area": 123, "canal": "sample", "kind": "delivered", "from": "2026-12-10", "until": "2026-12-10", "source": "https://example.org/log"}
  ]
}
```

Connection dates include both endpoints. Use equal dates for a daily delivery statement. Use `withheld` for an explicit record of no delivery. Missing statements leave delivery unknown. Conflicting records remain visible together. **Rastrear canal aguas arriba** opens the possible supply network for that canal. Files do not change public observations or establish water quality.

## Sources and limits

| Source | Use and limits |
| --- | --- |
| [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via [Geofabrik](https://download.geofabrik.de/south-america/chile.html) | Directed river ways and local context under ODbL. Tiles near the network include roads, bridges, footprints, parks and fields. Names and geometry can change. |
| [CNR / IDE Minagri](https://ide.minagri.gob.cl/descarga-de-capas-shp/aguas-continentales/) | [Canal inventory](https://esri.ciren.cl/server/rest/services/IDEMINAGRI/INFRAESTRUCTURA_RIEGO_DESCARGA/MapServer/2). Match the declared origin within the same source section. No inferred parcel deliveries or gate histories. |
| [CNR intakes](https://esri.ciren.cl/server/rest/services/IDEMINAGRI/INFRAESTRUCTURA_RIEGO_DESCARGA/MapServer/0) and [other works](https://esri.ciren.cl/server/rest/services/IDEMINAGRI/INFRAESTRUCTURA_RIEGO_DESCARGA/MapServer/1) | The six prefixes return 61 intakes and 3,388 other works. Of these, 3,231 pass the marker check, including seven on the unresolved Paine record outside route selection. Review 216 name differences and two offsets over 100 m separately. Keep both positions and check the local irrigation digest when preparing evidence. |
| [CIREN 2025](https://esri.ciren.cl/server/rest/services/IDEMINAGRI/INFRAESTRUCTURA_DE_RIEGO_CIREN/MapServer) | Layers 4 and 12. Features intersecting the WGS84 envelope from 71.35° W, 33.76° S to 70.38° W, 33.29° S. Projected to EPSG 32719. Verify usage terms before redistributing. |
| [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) | Terrarium zoom 9, sampled onto a 200 m grid with vertically exaggerated relief. Review upstream source-specific attribution before distribution. |
| [SMA field inspection DFZ-2026-3207-XIII-RCA](https://snifa.sma.gob.cl/General/Descargar/1104458097#page=26) | Plant and sample locations, DGA field pH measurements. Visit date on PDF page 25, observation details on page 26. Coordinates preserved in WGS84 UTM 19S. |
| [ACHIPIA technical report 12](https://www.achipia.gob.cl/wp-content/uploads/2026/12/Minuta-Tecnica-de-Evaluacion-de-Riesgo-N%C2%B012-1.pdf#page=9) | Tables on pp. 9, 10 and 37. The importer verifies SHA-256 in [monitoring.py](scripts/monitoring.py) before reading the source. A revised or missing PDF requires the reviewed original in `target/sources/achipia-12.pdf` or a new source review. |
| [ACHIPIA reports 13 and 14](FUENTES-LOS-BRONCES.md#actualización-del-25-de-diciembre) | Tables on pp. 9–10 and p. 8 respectively. Keep the verified originals as `achipia-13.pdf` and `achipia-14.pdf` in the source cache. |
| [El Labrador, 21 December](https://diarioellabrador.cl/index.php/2026/12/21/tras-cierre-de-la-bocatoma-del-canal-las-mercedes-gobierno-anuncia-monitoreo-de-aguas-de-riego-y-cultivos/) | Reports cessation at Las Mercedes on 19 December. The tested inventory contains 19 descendants. No time or verified gate interval is inferred. |
| [DGA laboratory](https://sniaqa.mop.gob.cl/informes-laboratorio-ambiental/) | Index of complete signed incident reports. Preserve their original scope. The panel lists reports for the incident across the basin. |
| [Pudahuel filing hosted by SMA, p. 4](https://snifa.sma.gob.cl/General/Descargar/2061200101740#page=4) and [government update](https://www.gob.cl/noticias/actualizacion-los-bronces-autoridades-impulsan-acciones-legales/) | Four dated San Enrique observations. They are a retrospective selection, independent of the live DGA catalog. The release hash covers the network, terrain and report index. Use the Git revision as well to reproduce the curated series. |

The source code is AGPLv3. Downloaded material remains subject to its own terms. Keep generated data out of Git. Check permissions and attribution before any public deployment.

## Verification

```sh
cargo fmt --check
cargo clippy --locked --all-features --all-targets -- -D warnings
pnpm test
pnpm parity
python3 tests/data_test.py
python3 tests/context_test.py
python3 tests/irrigation_test.py
uv run --no-project --with "pyproj>=3.7,<4" python tests/works_test.py
uv run --no-project --with pypdf==6.21.4 python tests/monitoring_test.py
node --experimental-strip-types tests/verify.mjs
```

With the built server running, use the following checks. The smoke suite expects the default build with **Aportes** hidden and a local Chrome installation. Set `GPU=1` to require a WebGPU adapter and exercise switching between views.

```sh
cargo build --locked --bin mapocho
python3 tests/api_test.py
python3 tests/routing_api_test.py
MAPOCHO_URL=http://127.0.0.1:4182/ pnpm smoke
MAPOCHO_URL=http://127.0.0.1:4182/ node tests/fog.mjs
MAPOCHO_URL=http://127.0.0.1:4182/ node tests/playback.mjs
MAPOCHO_URL=http://127.0.0.1:4182/ node tests/incident.mjs
MAPOCHO_URL=http://127.0.0.1:4182/ node tests/records.mjs
# Uses a separate loopback fixture server, Chrome and Node 24.4+
node tests/recovery.mjs
```

[OpenAPI](server/openapi.json) describes the snapshot, experimental POST and optional review endpoints. Omit the CLI's `kind` discriminator from the HTTP experiment body. [Release decision](docs/adr/0015-local-basin-release.md) · [Scientific boundary](docs/adr/0016-experimental-transport.md) · [Product scope](PRODUCT.md).
