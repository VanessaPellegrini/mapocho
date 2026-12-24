# ADR 0036 · Fade terrain boundaries into stationary mist

Accepted · 2026-12-24

## Context

The elevation grid ends in straight lines across ocean and land. At low zoom the edge can look like a geographic feature. This extends the display decisions in [0008](0008-viewer.md) and [0035](0035-incident-replay.md).

## Decision

Fade the outer terrain cells into a static cloud background. Compute visibility from grid coordinates once when preparing the relief. Use the same values for Canvas opacity and WebGPU vertex interpolation. Keep rivers, intake markers, measurements and the simulated passage above this layer. The mist indicates the end of terrain coverage only.

## Alternatives

A viewport vignette would obscure observations near the screen edges and leave the grid boundary visible when panning. Moving clouds could be mistaken for changes in the simulation.

## Consequences

The 3D mesh uses one extra float per vertex. The incident map reuses the flat rendering. The mask has no effect on sampling, elevation queries, hit testing or the timeline.

## Verification

Run the fog unit tests for the four edges and interior. Run `GPU=1 node tests/fog.mjs` against the built viewer to sample the ocean transition in both modes. Check that the map and incident replay still work offline and on a phone.
