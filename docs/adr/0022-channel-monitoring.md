# ADR 0022 · Associate dated monitoring with named canals

Accepted · 2026-12-24

## Context

[0019](0019-document-clock-and-comparisons.md) separates sampling dates and document dates. [0018](0018-timed-paths.md) distinguishes structural routes and operating windows. The [ACHIPIA report, pp. 9–10](https://www.achipia.gob.cl/wp-content/uploads/2026/12/Minuta-Tecnica-de-Evaluacion-de-Riesgo-N%C2%B012-1.pdf#page=9) supplies two rounds at four named points. The tables supply no coordinates for those observations. The CNR inventory distinguishes Mallarauco and Asociación Mallarauco.

## Decision

Extend the [local snapshot](0015-local-basin-release.md) with the reviewed revision, dates, source URL, reported precision, units, station codes and separate rounds. Verify the PDF digest before extraction. Check the expected CNR code and unique root name for each proposed match. Keep MAL unassigned. Include the local evidence inventory in the release digest. Keep the previous ADRs in effect.

Offer a dated coverage layer and export for the entire canal inventory. A solid line identifies a name association for that day. A dashed line indicates no assigned sample. Both describe evidence coverage only. Show the document cutoff separately in the retrospective viewer. Keep the published upper bound on the censored result. Assign no legal threshold, affected area or gate state.

For the five metals on [page 37](https://www.achipia.gob.cl/wp-content/uploads/2026/12/Minuta-Tecnica-de-Evaluacion-de-Riesgo-N%C2%B012-1.pdf#page=37), cross-check both morning observations against page 9 and subtract the external model's shared median from each observation using decimal arithmetic. Do not extrapolate between sites or rounds.

Keep the DGA order and the press account about Las Mercedes separate. Show the latter from its issue date at the reported intake and as upstream context on dependent routes. It provides neither a time interval nor a reopening log.

## Alternatives

A map marker at a line endpoint would invent precision. A merged node would hide different concentrations at the two sites. Extending a press account through the last day of the release would create unsupported closures.

## Consequences and checks

The previous release ID changes. Old shares must warn about unavailable versions. Verify the pinned document, decimal precision, censored cadmium, clock cutoffs, three name matches, unassigned MAL, downstream isolation, coverage link restoration, JSON exports and offline display. Review each new revision before updating the pin.
