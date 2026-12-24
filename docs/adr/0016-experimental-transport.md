# ADR 0016 · Keep synthetic transport isolated from the river map

Accepted · 2026-12-24

## Context

[ADRs 0002, 0005, 0006 and 0011](https://github.com/VanessaPellegrini/mapocho/pull/1) require timed controls, staged validation, a common solver and reproducible interfaces. The field records do not supply calibrated transfer rates or a full time series of operations.

## Decision

Run an illustrative one-dimensional model in the same Rust library on the CLI, WASM worker and optional local HTTP server. Use explicit advection, diffusion and first-order storage transfers. Split the terminal outflow between river and canal collectors. Reject nonfinite, unstable and unbounded requests before allocating the simulation.

Keep hypothetical closure tests independent of observed conditions. Use a separate laboratory panel and a downloadable parameter file. Keep the local HTTP API read-only apart from transient calculations. Retain no experiment inputs.

## Alternatives

Coloring actual reaches with the synthetic pulse would imply measured concentrations. Reimplementing transport in JavaScript would require two independent numerical verification suites.

## Consequences

Conservation checks and native/WASM parity establish software behavior. Scientific use still requires calibrated boundary conditions, independent observations, error bounds and expert review. The storage terms are illustrative. They cannot predict groundwater movement, chemical speciation, crop uptake or harm. The local service requires resource controls before any internet deployment.
