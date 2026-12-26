# ADR 0039 · Keep successive canal surveys separate

Accepted · 2026-12-26

## Context

[0022](0022-channel-monitoring.md) covers one collection day with two rounds from one document. [ACHIPIA reports 13 and 14](../../FUENTES-LOS-BRONCES.md#actualización-del-25-de-diciembre) split 22 December between PDFs with different columns. One visit on 23 December found a dry canal.

## Decision

Extend [0022](0022-channel-monitoring.md), [0034](0034-sample-history.md) and [0037](0037-lab-records.md) to select a collection day and retain each round's source, page, digest, precision and bounds. Keep the original 21 December record and its comparison. Store later surveys in chronological order. Identify a station by code and day in playback. A dry visit is visible in the station record and excluded from measured coverage. Never fill absent cells from another round.

Keep [0019](0019-document-clock-and-comparisons.md)'s document cutoff distinct from collection and file upload. Extend the calendar through 25 December. Show dated bulletins separately when the sampling date or primary laboratory record is missing. Preserve the community pilot dates. Extend the evidence shown in [0035](0035-incident-replay.md) without converting reopening announcements or residual flows into operating intervals. No timing or concentration is inferred from an announcement.

## Alternatives and consequences

One document per station would misattribute one of the 22 December rounds. Carrying a previous observation forward would count a dry visit as a water sample. The new evidence changes the release ID. Regenerate the offline snapshot and retain older builds for historical links.

## Verification

Check PDF revisions, all five rounds, missing parameters and censored values, the conductivity review flag, two mapped stations on 23 December, date filtering, per-round links, coverage exports and playback on narrow and wide screens.
