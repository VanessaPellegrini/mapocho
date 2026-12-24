# ADR 0028 · Compare individual observations against five pre-event years

Accepted · 2026-12-24

## Context

[0019](0019-document-clock-and-comparisons.md) reconstructs results by document date. A compatible regulatory limit and a historical observation answer different questions. The [design decisions 0003–0006](https://github.com/VanessaPellegrini/mapocho/pull/1) require historical comparisons where data permits. The [canal inventory](0022-channel-monitoring.md) has two rounds on one day. No reviewed five-year record accompanies it.

## Decision

Extend 0019 with a private, reproducible concentration comparison in the Rust CLI and WebAssembly worker. Accept a series for one reach and network version, a target record ID, an explicit event date, a positive flow interval and a citation for that choice. Display the original identifiers, source, fraction, method, medium, unit, flow and observation and document dates. The user is responsible for rights and station attribution. Never populate a private series from a report link. The document cutoff in the browser follows the map date. Keep series out of public links, exports, HTTP endpoints and offline manifests.

Use the last visible revision of each ID. Keep other published revisions visible. A revision must preserve the station, sampled day and parameter. Distinct IDs remain independent even if the same laboratory or day occurs more than once. Require a quantified target from the event date or later. Retain withdrawals, missing values and upper bounds without substitution.

Use five calendar years before the event. Compute anniversaries independently from the event, clipping 29 February to the last day of February where necessary. Include the start and exclude the end of each interval. Require the same month as the target as a transparent seasonal filter. Require both flows within the declared inclusive interval. Match site, parameter, method, fraction, medium and unit exactly. Suppress comparisons for incomplete protocols. Subtract each eligible historical measurement from the target. Count comparable upper bounds separately. Derive no average, percentile, causal inference or safety classification.

## Alternatives

A pooled historical average could hide conflicting sources and seasonal changes. Replacing a censored value with zero would invent a measurement. Using an implicit flow tolerance would hide an assumption that depends on the station and event.

## Consequences and checks

Calendar month alone cannot establish equivalent hydrological conditions. A positive count indicates coverage in the supplied file. Insufficient coverage is not evidence of unchanged water quality. Date-only revisions reconstruct the document chronology without establishing actual public availability. The model cannot verify source authenticity, permissions or event onset.

Test leap days, flow endpoints, missing methods, registration mistakes, future documents, supersession, independent results and withdrawals. Compare [the fictional CLI example](../../fixtures/baseline.json) against WASM. Test local imports, incompatible selections, offline cutoff changes and exclusion of private metadata from exports in Chrome.
