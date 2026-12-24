# ADR 0010 · Start with a static deployment and reproducible local setup

Accepted · 2026-12-24

## Context

The public map should be usable without an account. Early operating costs should stay within a target of USD 10 per month.

## Decision

Use a Cargo and pnpm workspace. Serve releases statically first. Allow a PWA to cache selected sectors and dated history. Provide a small offline example and a documented local workflow without credentials. Support self-hosting with containers and declarative configuration as services appear.

## Alternatives

Mandatory managed services increase setup costs. Caching the whole basin would exceed storage on many devices.

## Consequences

Show offline status, snapshot date and missing tiles. Measure storage, compute and transfer costs before enabling hosted workloads. The budget is a target pending measurements.

[Decision index](README.md) · [Technical design](../../design.md)
