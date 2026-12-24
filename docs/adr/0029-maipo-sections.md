# ADR 0029 · Distinguish canal sources at the Maipo confluence

Accepted · 2026-12-24

## Context

The original [local release](0015-local-basin-release.md) read canals supplied by the Mapocho. A trace starting in the San Francisco can also encounter diversions before the Molina joins it and below the Mapocho outlet. The [Maipo section description](https://www.sea.gob.cl/sites/default/files/adjuntos/paginas-estaticas/50_presentacion_marcela_mella.pdf#page=96) places the third section downstream of that outlet. Canal names can repeat across sections.

## Decision

Replace the single prefix in [0024](0024-downstream-irrigation-and-works.md) with the same six [source prefixes](../../scripts/sections.py) for CNR lines, intakes and structures. Check the source name against the prefix and page through the point records in code order. Preserve both source and immediate origin. A canal parent must match uniquely within its section. Retain unresolved rows separately with their original identifiers and works. Keep the CIREN envelope from [0017](0017-irrigation-evidence.md).

Route first and second section intakes from the incoming Maipo reach. Use the lower reach for section three. Only traverse the Molina's own canals when its reach is included. Keep unknown operations on every candidate entry. Use the selected canal's supply reach for the closure exercise. Extend [0027](0027-downstream-review.md) with a source filter that intersects the evidence filter and preserves the full private template.

Retain nine decimal places on incoming geographic canal coordinates and six on projected grid coordinates to preserve short multipart segments. This precision makes no claim about survey accuracy. Report the shortest distance from a part endpoint to the declared parent's linework. Flag distances over 1 km for review, equivalent to five terrain cells. The flag neither creates nor removes a connection. Nearby endpoints cannot prove operation.

Extend [0025](0025-branch-routing.md) to 512 nodes and 512 links while retaining the previous products of nodes and steps (69,120) and links and steps (92,160). The browser accepts worksheets up to 256 KiB including labels and indentation. Keep the HTTP experiment limit at 64 KiB for the bare scenario. Keep [0022](0022-channel-monitoring.md) matches restricted to the reviewed Mapocho codes.

## Alternatives

A single Maipo node would incorrectly include diversions above the confluence. A fuzzy name match would assign Paine to a canal with a different name. Dropping short parts after projection would lose source geometry.

## Consequences and checks

The reviewed extract contains 396 records. Paine has no exact parent. Seven works remain with that record outside any route. The 395 connected canals include 142 candidates from the San Francisco and 136 from the Mapocho. Fifteen endpoint gaps exceed the review threshold. Check the two Santa Cruz entries, the D San José gap, all 402 connected geometries in PostGIS and the absence of reverse flow into the Molina or upper Maipo. Test the two largest trees with synthetic rates and reject an oversized time grid. Recheck on each data refresh.
