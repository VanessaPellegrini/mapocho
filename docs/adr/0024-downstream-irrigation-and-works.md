# ADR 0024 · Inspect downstream irrigation links and disputed work locations

Accepted · 2026-12-24

## Context

[0017](0017-irrigation-evidence.md) supports looking up the possible sources of a selected area. A person starting from a canal also needs the reverse lookup. The CNR [intake](https://esri.ciren.cl/server/rest/services/IDEMINAGRI/INFRAESTRUCTURA_RIEGO_DESCARGA/MapServer/0) and [structure](https://esri.ciren.cl/server/rest/services/IDEMINAGRI/INFRAESTRUCTURA_RIEGO_DESCARGA/MapServer/1) layers include both geometry and separate coordinate attributes. These positions disagree in the reviewed extract. The CIREN irrigation polygons lack a service identifier.

## Decision

Extend 0017 and [0015](0015-local-basin-release.md) with a downstream view. Run the existing structural trace from the selected reach, restore the original direction on return and show the selected canal plus reachable branches. Keep an unknown gate eligible for inspection. Match local service links by exact canal, area and date. Count an area once across the route and once per supplying canal. Preserve conflicting delivery evidence per pair. The geometry, names, works and measurements cannot establish service or exposure. Keep local files and feature selections out of shared views.

Store the network release in the irrigation inventory and verify both versions. Keep CNR and CIREN features separate. Query codes beginning with 05753010001 for this pilot. Treat the first 23 digits of a 25-digit work code as a candidate canal code. Check membership against the complete local network. Preserve the layer, full code, original name, source attributes and returned geometry. A candidate belongs in the inventory even if it cannot be marked.

Convert PSAD56 / UTM 19S east and north (EPSG 24879) to WGS 84 / UTM 19S (EPSG 32719) using the central Chile operation PSAD56 to WGS 84 (16). Measure the discrepancy to the service geometry and the shortest distance to one of the candidate canal's projected line segments. Do not join disconnected parts. Plot the transformed attributes only when the names agree after case and accent normalization and the distance is at most 100 m, half a terrain cell. This is a display filter chosen for this extract. It does not quantify survey accuracy. Keep both references visible and flag all locations for field review.

[0022](0022-channel-monitoring.md) and [0023](0023-private-route-logbooks.md) remain independent. Do not insert the works as new hydraulic edges, connect a station to a gate, or derive an operating state from a structure type.

## Alternatives

The service geometry alone places the Las Mercedes intake tens of kilometres from the mapped canal. Silently snapping either coordinate to the line would erase the disagreement. Spatial joins between fields and canals would assert a supplier without a service record.

## Consequences and checks

Verify count and uniqueness, code length and membership, source CRS, a known projection, gaps between parts, name differences and distance boundaries. Test duplicate connections, multiple suppliers, conflicting deliveries, out-of-route records and expiry. Check both browser widths, direct marker selection, missing markers, the network version guard and private data isolation offline. When a source revision changes the inventory digest, old private files require review against the new inventory.
