# ADR 0007 · Separate geographic, metric and rendering coordinates

Accepted · 2026-12-24

## Context

Tiles use geographic positions, calculations require distance units, and a camera can travel from the Andes to the coast.

## Decision

Exchange GeoJSON as WGS 84 longitude then latitude. Use WGS 84 / UTM zone 19S (EPSG:32719) for projected calculations within the applicable study area. Use f64 for scientific calculations and camera-relative coordinates with a floating origin for f32 GPU geometry. Retain source CRS, axis order, units and vertical datum.

## Alternatives

Distances in degrees depend on latitude. Absolute world coordinates in low precision can jitter at close zoom. An assumed vertical datum can give a false slope.

## Consequences

Test control points, axis order, tile seams and camera rebasing. Quarantine missing CRS metadata and prevent comparisons of elevations with incompatible or unknown vertical references.

[Decision index](README.md) · [Technical design](../../design.md)
