# ADR 0032 · Pause river arrows independently of the calendar

Accepted · 2026-12-24

## Context

[0030](0030-calendar-playback.md) couples the visibility of the river illustration to calendar playback. Readers need to follow changes in the observations with the arrows stationary.

## Decision

Extend 0030 with a flow control beside the layer selector during playback. Freeze the arrow positions, stop requesting animation frames and retain the elapsed animation time across date changes. Redraw the overlay when the camera or evidence changes. Resume from the stored phase. Leave the calendar, camera flight and water network unchanged.

Keep the pause preference in the current viewer session. A fresh page starts with the system motion preference. Reduced motion keeps arrows still and hides the redundant control.

## Alternatives

Stopping the date clock prevents comparisons over time. Removing the arrows hides the direction of the river. Using wall time on resume would make the arrows jump.

## Consequences and checks

The two pause buttons have distinct accessible names. Check that the date advances while the arrow positions stay fixed, that resuming preserves the paused frame before motion continues and that the reduced-motion view remains static. Run [the playback checks](../../tests/playback.mjs) on mobile and desktop.
