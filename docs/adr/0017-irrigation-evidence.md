# ADR 0017 · Inspect irrigation areas with dated service evidence

Accepted · 2026-12-24

## Context

[ADR 0015](0015-local-basin-release.md) provides candidate canal origins. The [CIREN irrigation inventory](https://esri.ciren.cl/server/rest/services/IDEMINAGRI/INFRAESTRUCTURA_DE_RIEGO_CIREN/MapServer) supplies polygon geometry and named intakes. Layer 4 describes irrigation areas without a supplying canal ID. Their boundaries do not establish property rights. Intake names in layer 12 can resemble canal names in other inventories.

## Decision

Extend 0015 with a separately versioned inventory. Store a feature's layer as part of its identity. Require the hydraulic and irrigation revisions together for local service records. Validate every record before displaying a file. A dated delivery assertion needs a service connection to that same area and canal active that day. Preserve disagreements and show each source. The trace starts at the declared canal and keeps the hydraulic uncertainty of 0015.

Extend ADRs 0002, 0003, 0012 and 0014 in [the design](https://github.com/VanessaPellegrini/mapocho/pull/1) with a private, in-memory file workflow. Records stay unverified. The browser does not submit, persist or share them. A shared camera can disclose location. Omit the selected feature and keep only the public layer settings and inventory version. If the requested inventory has changed, require an explicit return to the current layer.

## Alternatives

Matching by distance, name or polygon intersection could attach the wrong service. Using an order as proof of a closed gate would obscure whether water passed. Uploading records for public review needs the authenticated process in ADR 0012.

## Consequences and checks

Offline builds include the inventory. Keep raw responses and generated map data out of Git. Check pagination, duplicate identifiers, projection and polygon holes. Exercise conflicting declarations, missing dates, invalid sources, stale versions and restoration without private records. The inventory covers a regional extract. Other areas and actual deliveries require additional evidence.
