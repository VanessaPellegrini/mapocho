# Mapocho technical design

**Initial design · 24 December 2026** · [Glossary](glossary.md) · [Decision history](docs/adr/README.md)

A grower selects a field downstream of Santiago and a date. Mapocho should show which routes could have supplied that field, where the evidence stops, and what was measured along those routes. A journalist opening a shared view should be able to reconstruct the same answer using the same data release.

This document describes the target system. The initial repository at `72f1b29` contained a [project description](https://github.com/VanessaPellegrini/mapocho/blob/72f1b29ab7e8238a1b827c7d362d48a10b981d5d/README.md) and a [license](LICENSE). The [local pilot](https://github.com/VanessaPellegrini/mapocho/pull/3) now implements a subset of this target. See the [release criteria and remaining dependencies](docs/explorer/prd.md). No calibrated public risk model is available. Interface sketches and delivery slices below are proposals. Accepted decisions are recorded in the ADRs.

## Scope

Start at documented discharge locations in the Los Bronces area. Follow the San Francisco to its confluence with the Molina, then the Mapocho through Santiago and into the Maipo near El Monte. Continue down the Maipo to the Pacific. Include the wider Maipo basin to account for tributaries, transfers and dilution. The [basin plan](https://repositoriodirplan.mop.gob.cl/biblioteca/server/api/core/bitstreams/db579be1-b14b-46b7-962c-2987030908d0/content) provides geographic context. Individual incident locations and dates require source records.

Follow irrigation intakes, main canals, smaller branches and delivery points down to parcels where records support the connection. Start with surface water and irrigation. Track groundwater, soils, crops, drinking water, wildlife, wetlands, potential human exposure and economic impact as distinct research questions. Each needs evidence appropriate to the receptor.

## Implemented boundaries

The [operator guide](https://github.com/VanessaPellegrini/mapocho/blob/3611bbb602c735bd66552ff5ccda7d6e5abe53ca/RUNNING.md) describes the current build. The local viewer can inspect irrigation polygons and intakes. A private file can supply dated service records. The public network retains its original candidate links. A shared view restores public layers with version checks and omits local files.

The path query keeps parallel gates and partitions travel windows. Public map routes remain structural without verified gate logs. The quality query reconstructs document revisions and checks method, use and limit compatibility in a fictional case. San Enrique observations retain their individual source dates and have no assigned risk class. The flight begins near a georeferenced field sample on the Dolores branch. The inspection sites remain separate from the river geometry. The optional [local review service](https://github.com/VanessaPellegrini/mapocho/blob/3611bbb602c735bd66552ff5ccda7d6e5abe53ca/COMMUNITY.md) uses PostgreSQL and PostGIS. Private notes go to a separate queue. The public history records only structured decisions, independent of the scientific observations. The channel layer shows observation coverage by sample day. Three station names match candidate canal roots. A fourth remains unresolved. The coverage inventory records the document date separately. A reported interruption at Las Mercedes appears as upstream context without imposing a gate interval.

The route view accepts a private operating log for one selected path. Each log belongs to one release, date, direction and ordered set of controls. The WASM worker evaluates the selected window and leaves the public trace unchanged. The downstream irrigation view lists per-canal works and active service links. Each CNR work retains both coordinate references and the reasons for any withheld marker. Reported connections use the local file, without inference from point or polygon geometry. See decisions 0015 through 0024 in the [index](docs/adr/README.md).

### Local snapshot recovery

The production build pins the base map and all indexed detail tiles in a manifest. The worker verifies the base as one set before installation. A failed download leaves the installed worker active. Each optional tile must match the active build even if the server has already switched releases. After a successful update, closing the old clients lets the new worker activate. Users can inspect stored files, select a sector around the map center and retry missing downloads. Browser eviction can remove local data. Independent archives remain necessary for historical replay.

### Source sections

The [section decision](https://github.com/VanessaPellegrini/mapocho/blob/3611bbb602c735bd66552ff5ccda7d6e5abe53ca/docs/adr/0029-maipo-sections.md) splits the Maipo at the Mapocho outlet. The first two sections supply canals above this point. The third supplies canals below it. A trace from the San Francisco can reach the latter through the Mapocho. The reverse query from a lower intake can include both incoming rivers. Each section lookup resolves immediate parents independently. Unresolved records remain searchable outside the graph.

A distance warning compares the closest part endpoint with the declared parent linework. The user can inspect a disagreement without moving a feature or introducing an edge at a crossing. The smaller CIREN extract does not guarantee field coverage across the canal inventory.

### Branch review

One private log can cover the entire downstream selection when every destination has a unique path from the chosen origin. The worker propagates viable passage windows through the network. A blocked prefix explains why a later control was never evaluated. An order alone leaves the operation unresolved. The viewer rejects incomplete calculations and preserves conflicting records.

A local map filter can group channels by operation, monitoring or service evidence. It counts a shared area once while keeping delivery accounts separate by supplier. Neither a gate state nor a laboratory result establishes delivery. The review keeps the original network and public links unchanged. The public camera is still part of the shared view.

### Private historical comparison

The browser and CLI evaluate user-supplied concentration records for a single reach. An explicit event date defines the five previous years. A selected result sets the comparison month and protocol. Both discharges must fall in an interval justified by the operator. The map date determines which documents are eligible. A revision can withdraw a prior result at a later cutoff. Each compatible, quantified observation produces its own difference. Upper bounds, missing years and exclusions remain visible. Coverage counts alone cannot show whether sampling represents the river or whether an event caused a change.

### Experimental junctions

The downstream worksheet fixes the selected reach, release and directed links. It lists tributaries that join from outside the selection. The operator supplies all flows, loads, split fractions, delays and closure periods. The browser checks the worksheet against the active selection and runs the Rust solver in a worker. A separate CLI scenario can use an arbitrary bounded acyclic network.

At each junction the solver mixes arrivals and external inputs before splitting them. A gate controls departures. Any unallocated share continues through one designated outlet of that junction. A terminal station counts toward system outflow. Water en route at the cutoff counts toward storage. Per-station totals overlap along the route. The synthetic experiment tests conservation and sensitivity to travel delays. It does not infer channel operation or populate the observation layer.

## Worked example

**Synthetic fixture.** A river flows west from A to J and onward to B. A tributary joins at J. Gate G diverts some flow from J into canal C. A delivery record links C to field F. An unrelated pipe passes under C on its way to field P.

```text
tributary ──┐
            v
A ───────── J ───────── B
            |
            G ───────── C ───────── F

separate pipe ───────────────────── P
```

Assume one local clock, complete closure and no alternate route in this example.

| Evidence | Expected answer |
| --- | --- |
| Closure ordered at 09:00, no field confirmation yet | Display the order. Actual gate state remains unknown. |
| Independent records confirm G was open from 08:00 until 10:00 and closed from 10:00 to noon | Water reaching G at 09:45 could enter C. Water arriving at 10:15 cannot enter via G. Earlier water may still be moving in C. |
| Estimated arrival spans 09:50–10:10 | Preserve both possibilities. Display the overlap with the closure. |
| A laboratory sample at B exceeds an applicable irrigation limit | Mark B at the sampling time with the limit and source. F has no measurement. |
| F has a verified service connection but no delivery log for the selected day | Show the possible supply route and the missing delivery evidence. Leave actual irrigation unresolved. |
| P is closer to the river than F | Exclude P from this trace. The pipe crossing provides no hydraulic connection. |

A reverse trace from F should identify C, G and plausible upstream supplies. The downstream trace from A must never turn up the tributary by default. If an independent path reaches F, closing G only excludes the path through G.

## User experience

The planned entry points are a basin overview, Los Bronces, Santiago and a skippable guided flight to the coast. Preserve the same selection in a top-down map, isometric scene, free flight and automatic reach following. Offer touch and keyboard controls, zoom, tilt, full rotation and reduced motion. Use a restrained physical model with elevation, glaciers, infrastructure, bridges, vegetation, buildings, wetlands, fields and the estuary. Prioritize hydraulic structures over urban detail.

Selecting a reach highlights its upstream supplies and downstream branches separately. The detail panel shows controlling structures, measurements, flow, known service areas and missing evidence. A street search can locate nearby channels. Only a verified service record can identify a supply connection. Do not retain search history or identify parcel owners.

| View | Information shown |
| --- | --- |
| Citizen | Plain Spanish, dated evidence, uncertainty, accessible text alternative and links to official guidance |
| Scientific | Source records, analytical methods, units, comparable baselines, model inputs, differences between dates and permitted exports |
| Experimental | Explicit opt-in, persistent scenario label, uncertainty, assumptions, model limits and a return to observations |
| Subsurface, later | Cross sections for sediment, soil, aquifers and wells with measured and conceptual geometry labeled separately |

Use a shared time control for playback, speed, pause, date comparison and selection. Mark releases, samples, intake operations, precipitation and snowmelt when sourced. Show the distinction between the date of an event and when the evidence became available. A shared link restores public camera, time, branch, layers, parameter and release. Preview any location before sharing. Exclude raw queries and private records.

Use shapes and text with color. Give measured points, possible paths and unverified links distinct symbols. A missing sample must never look like a compliant sample. Water shaders can show the channel. Animated particles need a label indicating whether they illustrate direction or represent modeled transport. Always offer a motion-free view.

## Architecture

```text
source records -> review and geospatial processing -> versioned release
                                                        |
                         +------------------------------+----------------+
                         v                                               v
                 browser cache                                     CLI / batch
                         |                                               |
                WASM worker <------- shared Rust science core ----------+
                         |
         React controls and evidence panel -> Bevy scene or 2D map

moderated submissions -> optional Axum service -> PostGIS -> release review
```

| Owner | Proposed contract | Invariant |
| --- | --- | --- |
| Ingestion pipeline | Source revision → review outcome and normalized records | Record the original units, rights, provenance and transformation history. |
| Geospatial pipeline | Reviewed features → network version, tiles and coverage metadata | Rendering simplification cannot add or remove a graph connection. |
| Rust hydrology core | Network, selection, direction, time window and operations → per-path trace | Return evidence and uncertainty for each step. No dependency on the renderer. |
| Water quality core | Result, medium, use and reference revision → comparison or reason unavailable | Keep individual measurements intact. |
| Simulation core | Scenario and pinned inputs → outputs, uncertainty and mass ledger | Hypotheses cannot mutate observed data. |
| Web client | Selection and release → evidence panel, timeline and camera state | Reject stale worker replies after a new selection. Both views consume the same evidence. |
| Renderer | Camera, tile set and trace → scene | Changing detail or origin preserves scientific coordinates and object identities. |
| Native CLI | Release and scenario → reproducible run bundle | Compare numerical results against declared tolerances across targets. |
| Optional API | Published snapshots → paginated reads and permitted exports | Review queues and private attachments are inaccessible to public readers. |

A proposed first call is `trace(networkVersion, startReach, downstream, window, operationsRevision)`. Each returned path names the controlling structure, evidence references, time bounds and unresolved conditions. A request for an unknown reach or incompatible release fails explicitly. A successful trace with no downstream edges is a different result.

For branching routes, retain alternatives, including paths through different gates that rejoin later. Track traversal state by reach, direction and relevant time interval. Bound cycles and report any truncation. Reversing the search direction changes the question to possible sources. It must preserve the physical direction of flow. Never infer discharge fractions from the number of outgoing edges. A partial tile download must not make an incomplete trace appear complete.

## Persistence and review

There is no existing schema to migrate. Start with small versioned fixtures. Add durable services when online review or remote execution needs them. The following are logical records, not a final database schema.

| Record | Minimum information |
| --- | --- |
| Source revision | Stable source ID, revision, origin, retrieval and publication times, rights, permitted checksum, superseded revision and review outcome |
| Reach or control | Network version, endpoints, direction evidence, geometry, vertical reference, validity interval and operating records |
| Parcel link | Delivery point, service area or parcel geometry, provenance, validity and evidence of delivery when available |
| Sample and result | Medium, point, time precision, parameter, fraction, method, value or qualifier, units, detection limit and source revision |
| Reference | Issuer, document, validity, jurisdiction, intended use, medium, parameter, fraction, unit, threshold and comparison rule |
| Scenario and run | Input release, code version, assumptions, solver, parameter values, time step, seed if used, tolerances, output checksums and validation scope |

Time records preserve the supplied offset, precision and source zone when known. Never invent a midnight timestamp for a date-only report. Keep separate filters for the observation window and the information available by a historical cutoff. A late correction may change a later reconstruction while the earlier published view remains reproducible.

Automated ingestion validates schemas, units, coordinates, duplicate IDs and source changes. A new revision enters review. Flag anomalies for a moderator, publish approved records in a new snapshot and record rejections with a reason. A withdrawal adds a dated status and a public explanation where permissible. Minimize retained personal information. Citizen submissions stay private through moderation and redaction. A photo may document a visible observation without establishing chemical composition.

### Candidate sources

| Source | What to inspect before use |
| --- | --- |
| [CNR via IDE Minagri](https://ide.minagri.gob.cl/descarga-de-capas-shp/aguas-continentales/) | Canal hierarchy, controls and intakes. Check survey year, missing branches, direction, geometry and redistribution terms. |
| [DGA environmental laboratory](https://sniaqa.mop.gob.cl/informes-laboratorio-ambiental/) | Sample identifiers, time precision, detection limits, media, methods and units. |
| [SMA environmental records](https://snifa.sma.gob.cl/) | Incident evidence, operational reports and corrections. Verify the effective time of each action. |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Geographic context, attribution and data licensing. Verify hydraulic links separately. |
| Irrigation organizations, public providers and field surveys | Validate delivery areas and actual operation. Access, completeness and reuse rights remain open. |

## Scientific checks

Track manganese, copper, cadmium, arsenic, iron, lead, molybdenum, cobalt, zinc and sulfates. Include pH, electrical conductivity, turbidity, dissolved oxygen, temperature and discharge. A catalog entry makes no claim that the substance was detected. Distinguish total and dissolved measurements. Never replace a nondetect with zero. If its reported bound straddles a limit, the comparison is indeterminate.

Evaluate each permitted use separately. Match the medium, analytical fraction, unit, time and legal applicability before applying a cited comparison. Water at a river station cannot establish a household tap result. Keep conflicting samples visible. Show the available historical window, seasonal coverage and comparable flows when constructing the five-year baseline.

1. **Connectivity.** Verify direction, crossings, reversal evidence, splits, closures and missing operations.
2. **Flow and dilution.** Require boundary flows, withdrawals, travel times and source loads. Test junctions against water and mass budgets.
3. **Transport.** Add advection, dispersion, settling and resuspension. Track material transferred to the bed and test time-step sensitivity.
4. **Coupled research.** Validate chemical, infiltration, groundwater and bioaccumulation models independently before coupling. Record the evidence for each transfer.

For a conservative tracer in a closed test reach, the change in stored mass must match net external transfers within a declared tolerance. For a coupled test include every modeled storage compartment, source and sink. Publish residuals and the tolerance rationale. Separate calibration data from independent validation data. Record model limitations and specialist review for each use.

## Deployment and recovery

Use [Cargo workspaces](https://doc.rust-lang.org/cargo/reference/workspaces.html) and [pnpm workspaces](https://pnpm.io/workspaces). Create packages only as slices land. Keep [petgraph](https://docs.rs/petgraph/latest/petgraph/) behind the science core. The proposed web boundary uses [wasm-bindgen](https://wasm-bindgen.github.io/wasm-bindgen/), [Bevy](https://bevy.org/examples/), [WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API), [React](https://react.dev/learn), TypeScript and [Vite](https://vite.dev/guide/). Test target browsers and worker memory before pinning versions.

Use [GDAL](https://gdal.org/en/stable/) for input transformations. Preserve WGS 84 longitude/latitude order for [GeoJSON](https://www.rfc-editor.org/rfc/rfc7946). Test round trips through EPSG:32719 and check vertical data independently. Publish the graph separately from [PMTiles](https://docs.protomaps.com/pmtiles/) and camera-relative render assets. Keep the graph in metric coordinates.

When online writes are needed, describe the [Axum](https://docs.rs/axum/latest/axum/) and [PostGIS](https://postgis.net/docs/ST_Transform.html) service with [OpenAPI](https://spec.openapis.org/oas/latest.html). Candidate reads cover releases, reach traces, station series, references and run manifests. A future [MCP](https://modelcontextprotocol.io/specification/) adapter can query these same interfaces and request camera changes. Numerical calculations stay in the core.

| Failure | Recovery and verification |
| --- | --- |
| Interrupted ingestion or duplicate delivery | Stage by source and revision, retry transient reads with bounded backoff and verify one published revision. Quarantine conflicting payloads under the same ID. |
| Incomplete release or corrupt tile | Keep the previous manifest active. Mark unavailable coverage. Never mix versions silently. |
| Worker timeout, GPU loss or device memory pressure | Cancel stale work, lower detail and restore the selection in 2D. Explain incomplete computations. |
| Offline or expired share | Show the cached extent and date. Identify missing data or an unavailable version explicitly. |
| Duplicate remote run request | Reuse a request identifier bound to the same caller and inputs. Reconcile uncertain outcomes before resubmitting costly work. |
| Budget pressure | Measure transfer, storage and compute against the initial USD 10 monthly target. Prefer local runs and static releases. |

## Requirements and acceptance checks

The checks below describe the target system. The pilot acceptance criteria identify the subset available today. No scientific or performance result is claimed.

| Requirement | Decisions | Acceptance example |
| --- | --- | --- |
| Follow real branches through time | [Network](docs/adr/0001-river-network.md), [Operations](docs/adr/0002-operations.md) | Reproduce the worked example in both directions, including a cycle, an alternate path and an unknown gate. |
| Explain each result and its history | [Evidence](docs/adr/0003-evidence.md), [Provenance](docs/adr/0004-provenance.md) | A revised nondetect, conflicting report and unavailable reference remain distinguishable at two historical cutoffs. |
| Reproduce a staged model | [Science](docs/adr/0005-science.md), [Execution](docs/adr/0006-execution.md) | Compare a synthetic pulse on native and WASM targets against an analytical case. Verify mass and repeatability. |
| Explore the basin on mobile and desktop | [Coordinates](docs/adr/0007-coordinates.md), [Viewer](docs/adr/0008-viewer.md) | Follow a control point through a tile seam, a camera origin change and a switch to 2D without changing the trace. |
| Deliver a consistent release locally | [Geodata](docs/adr/0009-geodata.md), [Deployment](docs/adr/0010-local-first.md) | Open a small fixture without credentials, interrupt an update and recover the previous snapshot offline. |
| Share and export responsibly | [API](docs/adr/0011-api.md), [Privacy](docs/adr/0012-privacy.md) | A public export excludes private evidence and restricted assets. Search strings never appear in logs or links. |
| Make changes and views auditable | [Governance](docs/adr/0013-governance.md), [Exploration](docs/adr/0014-exploration.md) | Replay a pinned view after a correction, inspect the reviewed change and identify a hypothetical operation. |

Use test-first development, property tests for graph and mass invariants, mutation tests on scientific decisions and reproducible benchmarks. Require a new ADR for behavior changes. The project still needs to select and configure its quality tools.

## Proposed delivery slices

1. **Synthetic trace.** Implement the example and a local CLI. Verify timing, source attribution and the distinction between absent evidence and a blocked path.
2. **One surveyed branch.** Audit a real intake, one downstream branch and a station. Produce a versioned fixture only when reuse is permitted. Compare its routes with operating records.
3. **Interactive pilot.** Reproduce that trace in the browser, with 2D fallback, Spanish labels, dated evidence and a restorable link. Measure load time, memory and frame rate on named devices.
4. **Basin coverage.** Expand the network to the coast, publish a coverage inventory and add missing-data overlays before attempting quantitative transport.
5. **Research and participation.** Validate each model stage, add moderation and support remote runs when measured demand warrants them. Evaluate MCP afterward.

## Open questions

| Decision still needed | Evidence to collect |
| --- | --- |
| Which branch anchors the pilot, and what is the first release boundary? | Compare dated intake records, field evidence, sample coverage and permission to share the data. Confirm scope with maintainers. |
| Which models are defensible for each contaminant? | Obtain boundary conditions, independent measurements, specialist review and error criteria for each proposed application. |
| What can the lowest supported device handle? | Prototype a representative network tile and worker transfer. Measure 2D and 3D behavior, offline quota and bandwidth. |
| Which infrastructure and public interfaces should ship? | Benchmark release sizes, range requests and costs. Review geocoder privacy, API contracts and contributor permissions before enabling writes. |
