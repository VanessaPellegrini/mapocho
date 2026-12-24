# ADR 0034 · Keep dated samples visible across calendar changes

Accepted · 2026-12-24

## Context

Under [0030](0030-calendar-playback.md) a mark disappeared when the calendar advanced past the sampling day or playback stopped. Comparing readings required finding each day again. A retained mark needs its original date so a reader can tell how old the observation was at the selected cutoff.

## Decision

Replace the sample-day-only playback default in 0030 with a basin-wide selector. **Acumulado** includes collections through the selected date. **Diario** includes only that day. **Oculto** hides the sample overlay and summary. Apply the selection while playing, paused and scrubbing. Include the mode in shared views and discard future observations on rewind. Keep the existing calendar cadence and the flow default from [0033](0033-opt-in-river-flow.md).

Highlight the latest collection date and fade older map marks. The summary shows the latest collection date and age in calendar days. Opening it pauses playback and lists the included samples. Selecting a mark opens the matching records, including overlapping points. Show values, parameters and sources. Retain the distinction between collection and publication in [0019](0019-document-clock-and-comparisons.md). Keep the document history, reach details and exports on their existing clocks.

Extend the visibility of the three field observations in [0020](0020-inspection-and-headwaters.md). The plant is a reference and has no pH observation. Leave San Enrique in the list without a guessed point. Keep both rounds of each station in [0022](0022-channel-monitoring.md), including unassigned MAL. Highlight only the three name-matched canal lines when canals are visible. Treat the existing canal coverage layer as a daily view, including in older shared links. Selecting accumulated or hidden samples turns off that layer.

## Alternatives

Carrying values forward into the daily series would turn a missing day into an apparent measurement. A marker at the head of a canal would imply unsupported sampling coordinates.

## Consequences and checks

The overlay represents individual observations. It does not estimate current concentration, travel time or downstream exposure. Check chronological filtering and ages in [model tests](../../tests/model.test.mjs). Check fading, taps, pause, replay, shared views and hidden layers in [playback tests](../../tests/playback.mjs), and access to the headwater markers with the mobile detail panel open in [smoke tests](../../tests/smoke.mjs).
