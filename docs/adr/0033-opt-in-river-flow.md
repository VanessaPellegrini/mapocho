# ADR 0033 · Make the river direction illustration optional

Accepted · 2026-12-24

## Context

The calendar should show dated observations without suggesting movement of a contaminant. Static direction arrows would still imply a layer the user chose to remove.

## Decision

Change the defaults in [0030](0030-calendar-playback.md) and [0032](0032-pause-river-direction.md). Omit river arrows, the flow control and the direction caption in normal builds. Skip the illustration route calculation and its animation loop. Retain sample notes, georeferenced observations, canal matches and the independent camera flight. Preserve the directed network and laboratory calculations.

An operator can opt in at build time with `VITE_SHOW_RIVER_FLOW=true`. The original distinction between direction and transport, the pause control and reduced-motion behavior still apply in that build.

## Alternatives

Pausing the illustration would leave arrows on screen. Removing the entire canvas would also remove dated observations.

## Consequences and checks

Verify a stationary default map, an empty observation overlay on an unmapped day and visible marks on the two mapped sample dates. Run [the playback checks](../../tests/playback.mjs) against both builds on desktop and mobile, including reduced motion.
