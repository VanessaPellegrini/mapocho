# ADR 0035 · Compare reported intake stops with experimental passage windows

Accepted · 2026-12-24

## Context

The dated observations in [0034](0034-sample-history.md) cannot locate an unobserved front. There are documented discharge windows and some time-stamped intake stops, but the release lacks a calibrated hydraulic history. An operator needs to inspect how the assumed travel time changes the comparison.

## Decision

Extend [0018](0018-timed-paths.md) with a separate, opt-in map of one main stem and one episode at a time. Preserve the separation required by [0016](0016-experimental-transport.md), [0025](0025-branch-routing.md) and [0033](0033-opt-in-river-flow.md). Leave the public calendar, measurement layers, topology, channel allocations and private route logs unchanged. Never draw a synthetic concentration on the observed map.

Use the directed San Francisco route from the Dolores junction through the Mapocho to the Pacific. Keep the [0020](0020-inspection-and-headwaters.md) camera anchor independent. Preserve plant, intake and route vertices separately. Require the reviewed landmarks in order. Compute plan distances from projected grid increments. Apply a user-visible upstream lag. In Rust, accumulate travel time across sectors from either bounded speed inputs or river discharge bounds divided by wetted cross-sectional area. The leading bound uses the earliest departure and maximum speeds. The trailing bound uses the last departure and minimum speeds. Clip the band at the modeled boundaries.

Preserve the distinction in [0022](0022-channel-monitoring.md) between orders, reported stops and confirmed operations. Compare stop instants to inclusive passage windows. A day-only record covers an unknown instant in the local civil day. Never turn it into a midnight closure. Never carry a stop into a claim about reopening. Use Santiago time for the pilot. Export inputs, results, release, sources and model version only on request.

## Alternatives

An order date for every gate would invent compliance. Equating a peak concentration with travel velocity would ignore sampling cadence and mixing. Coloring downstream diversions would require flow records that are unavailable.

## Consequences and checks

The [evidence ledger](../../FUENTES-LOS-BRONCES.md) identifies the disputed endpoint, assumptions and exclusions. Results support review of timing only. Compare [native and WASM](../../tests/parity.mjs) on [the reference fixture](../../fixtures/journey.json). Check [sector timing](../../tests/journey.rs), [civil time](../../tests/incident.test.mjs), [inventory positions](../../tests/verify.mjs) and [desktop and mobile playback](../../tests/incident.mjs).
