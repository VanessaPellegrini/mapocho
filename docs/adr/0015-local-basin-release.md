# ADR 0015 · Ship a dated local basin explorer

Accepted · 2026-12-24

## Context

[The design records in PR #1](https://github.com/VanessaPellegrini/mapocho/pull/1) define the water network (0001), evidence policy (0003), geographic release (0009) and local deployment (0010). The first extract has canal origins and river geometry. Gate logs and licensed parcel deliveries are missing. Intake coordinates and canal geometry can disagree even when their inventory codes match.

## Decision

Publish the source and preparation scripts. Build local map assets from the providers, using a UTM 19S grid. Compute a release identifier for the hydraulic snapshot and keep the terrain and context index with it. Use each declared canal origin as a candidate edge. An unresolved parent stays disconnected. A map intersection or nearby street never establishes water delivery.

The flight follows shared OpenStreetMap vertices from the first mapped San Francisco reach to the lower Maipo. Stop on missing geometry. Show Los Bronces as an approximate landmark. Keep the gap to the discharge site visible.

The first renderer uses Bevy Math in the Rust worker and a WebGPU terrain pipeline with WGSL. A separate canvas draws the selectable features. The fallback uses the same projected data and a hillshade. This implements the web boundary of ADR 0008 without the full Bevy application runtime.

## Alternatives

Bundling downloaded assets would require redistribution clearance. Snapping an intake to the nearest canal can create a false connection. A single full-resolution mesh would also load unrelated urban detail on mobile.

## Consequences

A local refresh requires network access to upstream providers. Offline mode covers the base release and visited detail tiles. Street searches return an approximate position without a house number. Verify both confluences, every declared branch, the UI in both projections, offline reload and failed release restoration before publishing. Recheck rights and the input inventory before distributing any built dataset.
