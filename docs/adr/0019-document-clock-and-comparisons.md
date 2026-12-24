# ADR 0019 · Retain document dates and evaluate use-specific limits

Accepted · 2026-12-24

## Context

[0015](0015-local-basin-release.md) associates observations with sample dates. A document about an earlier sample can carry a later date. Some reports omit the analytical fraction or method. [0016](0016-experimental-transport.md) isolates synthetic exercises from public observations.

## Decision

Implement the first comparison and revision rules of ADRs 0003, 0004 and 0006 in [the design](https://github.com/VanessaPellegrini/mapocho/pull/1). Keep the retrospective sample view and a separate document-date cutoff. Show authorship. A document date does not establish when a source became publicly accessible.

Use a single Rust comparison implementation for the CLI and worker. Evaluate one cited upper concentration limit per query. Match usage, parameter, medium, fraction, method and unit exactly. Check the reference issue date against the cutoff and its effective period against sampling. Distinguish below-detection, indeterminate, missing, withdrawn and superseded values. Keep independent records and preserve revision order within each result. Return source identifiers.

## Alternatives

Treating a nondetection as zero distorts later comparisons. Using the last revision for every historical cutoff introduces information from the future. Assigning a generic safety class to a river can obscure the location, intended use and medium.

## Consequences and checks

Real observations remain unclassified until suitable methods and references have been reviewed. Keep illustrative examples in the laboratory. Test incompatible references, equality to a maximum, nondetections on both sides of a limit, withdrawals, invalid revision order, future documents and native/WASM parity. A complete public evidence archive still needs publication timestamps, review and retention rights.
