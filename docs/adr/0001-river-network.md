# ADR 0001 · Trace the Mapocho as a directed water network

Accepted · 2026-12-24

## Context

Residents and growers need to follow water from the Los Bronces area through the San Francisco and Mapocho, including irrigation diversions. The Maipo carries the route onward to the Pacific. Nearby fields can receive water from different sources.

## Decision

Use a directed graph for the Mapocho study area, with the Maipo basin as context. Represent intakes, splits, junctions and controls explicitly. Require evidence for flow direction and for links between distribution points and parcels. Support upstream source tracing and downstream reachability. Add other basins only after this case works.

## Alternatives

A buffer around the river would include disconnected land. A terrain model alone misses managed transfers. Treating every crossing as a junction invents routes.

## Consequences

Keep candidate links visible for review. A trace ends at an unverified connection or marks its continuation as uncertain. The result must explain which link prevented a stronger conclusion.

[Decision index](README.md) · [Technical design](../../design.md)
