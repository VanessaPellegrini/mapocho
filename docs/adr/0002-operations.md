# ADR 0002 · Resolve operating conditions in time

Accepted · 2026-12-24

## Context

An intake may have admitted water earlier on a day when an order later closed it. A single current status cannot reconstruct that event.

## Decision

Record closure orders, observed gate states, flow evidence and hypothetical changes separately. Evaluate direction and operating intervals at possible passage times. Track open, closed, unknown and conflicting evidence. A confirmed complete closure blocks new flow through that control for its effective interval. Water already below it can continue downstream.

## Alternatives

Applying the latest state to all dates erases earlier deliveries. Treating an order as proof of implementation conceals uncertainty.

## Consequences

Timing and evidence quality travel with every trace. When travel times are unavailable, present structural reachability and unresolved timing. Test events before, during and after a closure, including reopenings.

[Decision index](README.md) · [Technical design](../../design.md)
