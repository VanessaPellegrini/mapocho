# ADR 0023 · Evaluate a private logbook on one selected route

Accepted · 2026-12-24

## Context

[0018](0018-timed-paths.md) supports timed route queries in Rust. A public structural trace lacks the gate history and travel times needed to reconstruct an actual passage. A contributor may hold private records for a subset of the network.

## Decision

Extend 0018 to the selected route in the browser. Follow the local file boundary in [0017](0017-irrigation-evidence.md). Retain [0022](0022-channel-monitoring.md) as an independent public layer. Offer a blank template only for a unique route. Bind a log to the release, starting reach, direction, ordered physical edges, controls and selected Santiago civil day. Require a revision, source identifiers for observations and provenance for travel ranges. Bound the file and number of events. Accept integer minutes on the pilot dates. Show signed day offsets when a calculated interval crosses midnight.

Run the existing WASM path evaluator in a worker. Preserve missing travel times, conflicting observations and orders. Leave the public graph, downloads, community database and share links unchanged. Clear the local result on context change, removal or invalid replacement.

## Alternatives

A network-wide override could affect unrelated canals. Automatically adding order dates as closure intervals would introduce assumptions about compliance and reopening.

## Consequences and checks

Local records depend on the contributor's evidence. Parsing checks consistency, with no authentication of sources. This pilot does not import multi-day logs or support dates with daylight-saving transitions. Check reverse travel, partial closure, missing records, invalid intervals, wrong versions, swapped links, source requirements and absence of private content from shared state.
