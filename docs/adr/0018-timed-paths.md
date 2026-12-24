# ADR 0018 · Preserve each route and evaluate passage windows at controls

Accepted · 2026-12-24

## Context

[0015](0015-local-basin-release.md) summarizes connectivity by reach. Two gates between the same nodes can have different operating histories. A single state also hides partial overlaps with a closure. [0017](0017-irrigation-evidence.md) preserves field evidence separately. The network needs a reproducible explanation for each possible supply.

## Decision

Extend 0001, 0002 and 0006 from [the design](https://github.com/VanessaPellegrini/mapocho/pull/1). Preserve the existing reach summary. Add a Rust path query with one result for every traversed edge on every simple path. Retain input edge indices and parent steps to distinguish parallel controls. Reverse search preserves physical direction in the output. Record skipped cycles and report truncation explicitly.

At a control, partition the candidate passage window on operating record boundaries. An order supplies context. Only operational records constrain passage. Conflicting records remain unresolved. Remove only confirmed closed intervals from further traversal. Add travel time after the gate going downstream, subtract it before evaluating the gate going upstream. Keep structural paths when travel time is missing. Never infer a zero travel time.

## Alternatives

Selecting the most permissive path can discard evidence of another closure. Testing only the midpoint of a time window can suppress a viable route. Unbounded enumeration can stall the worker.

## Consequences and checks

The public map explains structural paths with no operating times. Use the isolated lab or CLI for timed examples. A query can have up to 2,048 links and 64 records per link. Limit output to 512 prefixes and 64 nodes per path. Results exclude recirculation and give no flow fractions. Check closure boundaries, rejoining routes, reverse propagation, missing evidence, cycles, truncation and native/WASM agreement.
