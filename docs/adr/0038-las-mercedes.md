# ADR 0038 · Inspect possible diversions from Las Mercedes

Accepted · 2026-12-24

## Context

[0035](0035-incident-replay.md) ends its timing comparison at the river. A reported stop on 19 December has no verified hour. Earlier and later observations at BC7 cannot establish the flow through an intake. The [evidence ledger](../../FUENTES-LOS-BRONCES.md) records what the published sources support.

## Decision

Extend the incident dialog with an independent Las Mercedes view. Preserve the river simulation, the distinctions in [0022](0022-channel-monitoring.md) and the service evidence rules in [0024](0024-downstream-irrigation-and-works.md). Use the reviewed network release and the CNR code for Las Mercedes on the Mapocho. Restrict the Rust path results to paths through that first control. Reject cycles, truncation and missing references.

Show two conditional cases for new water. With entry, show potential connections assuming passage unless an imported logbook blocks it. With no entry, remove the highlights. Previously admitted water may still travel. The reference day selects the evidence and the local worksheet. Neither the order nor the press account selects a gate state. Keep the observed copper readings and the 19 December sampling time at BC7.

Reuse [0018](0018-timed-paths.md) and [0023](0023-private-route-logbooks.md) on one selected route from the river. Stop highlighting at the first control whose evaluated passage intervals are all closed. A missing travel time, order, conflict or partial closure cannot establish a full block. Discard private results on route or day changes and on leaving the view.

Draw complete inventory parts separately. Measure straight-line displacement from CIREN intake 191 to the most distant vertex of the selected canal in the projected grid. The marker has no hydraulic meaning. Keep nearby settlements and crop reports separate from deliveries and water samples.

## Alternatives and consequences

Joining nearby polylines would manufacture travel paths. Applying river speeds to canals would require measurements of diversions, gate operations and cross sections that this release lacks. Review the intake reference and monitoring association before accepting another network release. Switching views restarts the river replay.

## Checks

Run `pnpm test` and `node tests/mercedes.mjs` against the production build. Exercise both layouts, nested paths, day-only closure, private closure windows, reset behavior and map dimensions.
