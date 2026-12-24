# ADR 0027 · Review operating windows across a downstream selection

Accepted · 2026-12-24

## Context

[0023](0023-private-route-logbooks.md) lets a user review one path. Reviewing each path separately would repeat the same gate records and make it hard to see the effect of an interruption across branches. [0022](0022-channel-monitoring.md) and [0024](0024-downstream-irrigation-and-works.md) supply independent evidence at different locations and times.

## Decision

Extend the browser logbook to one downstream selection with a unique path to each destination. Preserve the independent single-path review. Use the selected network version, origin and civil day. The ordered template contains only internal links, with one control per declared canal entry. Exclude outside tributaries. A selection starting inside a canal leaves its own entry outside the analysis. Reject disconnections, repeated destinations, cycles and incomplete calculations. Use [0018](0018-timed-paths.md) through the Rust worker for all time intervals.

A full closure across the remaining possible passage times interrupts this route. Carry the first obstruction to its descendants without assuming anything about later gates. On a traversable route keep contradictory intervals visible, then unresolved operation or missing passage times, then any partial closures. Show all evaluated intervals and sources, including earlier uncertainties. Open controls alone cannot establish flow or delivery.

Filter by route status, station match or current local service record. Draw selected channels in violet. Mark only areas linked by exact canal and date, count each area once in a group and retain per-supplier delivery disagreements. Keep any same-day delivery records even for an interrupted route. Water may have entered earlier or through another supply. Keep each station measurement on its original named canal and sampling day. The highlighted group represents the user's filter and has no contamination classification.

Keep the operating log in memory. Discard it on invalid replacement, change of context or closing the review. Exclude it, the local filter and the service records from public exports and shared links. A shared view still includes its public camera position. Leave [0025](0025-branch-routing.md) independent.

## Alternatives

Assigning the first closed gate's status to downstream controls invents observations. Attaching a station value to every connected area implies unsupported spatial precision. Collapsing a graph with several supply paths into a tree could hide a bypass. Such networks need the individual path evaluator.

## Consequences and checks

The pilot uses one Santiago civil day and user-supplied travel bounds. It cannot authenticate logs or determine whether any release entered a canal. Test contradictory records, incomplete timing, partial and full closures, incorrect identifiers, out-of-scope links, missing paths, duplicate areas and version mismatches. On the reviewed network, a fictional complete interruption at Las Mercedes affects 20 of 87 paths from the San Francisco. Preserve the other 67. Verify desktop and mobile framing, privacy, date changes, invalid replacement and offline recovery.
