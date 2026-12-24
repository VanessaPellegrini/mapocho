# ADR 0006 · Share one Rust core across browser and native runs

Accepted · 2026-12-24

## Context

Interactive exploration must remain responsive on phones. Researchers need to reproduce large calculations independently of graphics hardware.

## Decision

Use Rust and petgraph for the directed network. Keep scientific logic independent of Bevy, the DOM and network clients. Run light calculations in WebAssembly through wasm-bindgen and a worker. Reuse the core in a native CLI for heavier workloads and on optional remote compute. Pin inputs, model, parameters, solver settings and seeds where relevant.

## Alternatives

Separate browser and native solvers could diverge. Server-only execution would require connectivity and increase the operating cost of public exploration.

## Consequences

Verify equivalent results against declared numerical tolerances on native and WASM targets. Include a local, credential-free fixture. Preserve the run manifest even if a run fails, subject to privacy constraints.

[Decision index](README.md) · [Technical design](../../design.md)
