# ADR 0014 · Make each exploratory view reproducible

Accepted · 2026-12-24

## Context

A resident may ask where water comes from while a researcher asks what was known on a particular date. They need to be able to inspect the same evidence.

## Decision

Share one selection across citizen and scientific views. Capture public location, branch, time window, active layers, parameter, data release, model version and scenario reference in a shareable view. Support comparison of dates, historical reconstruction, monitored updates and opt-in experimental scenarios. Require an explicit share action and omit sensitive selections.

## Alternatives

Separate dashboards could silently disagree. A screenshot cannot recover the evidence version or the assumptions used in a calculation.

## Consequences

Opening a link must restore the cited public state or explain exactly what is unavailable. Keep hypothetical operations isolated from history. Default to observations and show the status of each selected layer.

[Decision index](README.md) · [Technical design](../../design.md)
