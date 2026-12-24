# ADR 0030 · Show river direction and dated observations during playback

Accepted · 2026-12-24

## Context

Advancing the calendar changed the date and details while leaving the overview visually unchanged on most days. The separate camera flight also reached its last frame without offering a working replay control.

## Decision

Extend the view behavior in [0015](0015-local-basin-release.md), [0020](0020-inspection-and-headwaters.md) and [0022](0022-channel-monitoring.md). Use the directed San Francisco to Pacific route for illustrative arrows. Draw them on a transparent layer in the current camera projection. Space and move them in screen pixels independently of the calendar. Keep arrows static when reduced motion is requested. Preserve map input and camera control.

Show the basin's evidence for the selected sample day during playback. Keep the San Enrique concentration and reported fraction in text. Draw only georeferenced field observations as points. On the ACHIPIA sample day highlight name-matched canal lines when canals are visible. Indicate days without samples in this series and leave their observation layer empty. Hold a sample day for 2.1 seconds and other days for 0.85 seconds to give readers time to read the values.

Pause and scrubbing end the illustration and retain the calendar date. Starting from the last date restarts the calendar. Keep the camera flight independent and offer replay at the coast, including when the last position was selected manually.

## Alternatives

Moving a plume along the river in sync with calendar dates would imply measured travel times. Starting a camera flight on calendar playback would lose the current framing. Neither is supported by this control.

## Consequences and checks

The arrows convey direction only. They establish neither speed nor an affected zone. The private experiment in [0025](0025-branch-routing.md) stays separate. Verify two frames within one day, static reduced-motion playback, observation marks, missing evidence, pause, scrubbing, the last day and flight replay with [the browser regression](../../tests/playback.mjs).
