# ADR 0020 · Anchor the flight near the inspected headwaters

Accepted · 2026-12-24

## Context

[0015](0015-local-basin-release.md) started the flight at the first San Francisco vertex. The [SMA inspection report, PDF pages 25–26](https://snifa.sma.gob.cl/General/Descargar/1104458097#page=26) provides coordinates for a plant and three field measurements on 1 December 2026. The report refers to the downstream sampling site as San Francisco. OpenStreetMap labels the nearby stream Estero Dolores. Its geometry meets the San Francisco at a shared vertex further downstream.

## Decision

Replace the flight origin and headwater segmentation of 0015. Keep the original inspection names and UTM 19S coordinates. Give the plant and sample sites local display codes N and P1 through P3. Their symbols show on the inspection date. Retain the OSM names for the waterways. Split the eastern upper San Francisco and the reach below its confluence with Dolores. Both arms flow into the downstream reach. [0018](0018-timed-paths.md) applies independently to each branch.

Use the nearest Dolores vertex to P2 only to start the camera. Disable the flight when that vertex lies a grid cell or more away or a continuous directed path is unavailable. The 200 m grid size is a display constraint. It supplies no evidence of a hydraulic connection. The exact discharge entry point is unresolved.

## Alternatives

Connecting the plant directly to a nearby line would add an unsupported reach. Reusing a single San Francisco segment for both sides of the confluence would turn a downstream trace up the eastern branch.

## Consequences and checks

A new release invalidates old network links and local service files. Check shared vertices, flow direction, sample coordinates and the date filter. Verify both upstream arms via the API and browser. Test that a gap disables the flight. The map preserves the pH readings as individual field measurements without assigning a use classification.
