# ADR 0008 · Build a scalable 3D viewer with an accessible 2D path

Accepted · 2026-12-24

## Context

People must be able to follow a canal on a phone and inspect a parcel on a desktop. The meaning of the evidence must survive a change of view.

## Decision

Render the 3D scene with Bevy, WebGPU and WGSL. Build controls in React, TypeScript and Vite. Stream spatial tiles with level of detail, instancing, frustum culling and local caching. Keep a 2D alternative with the same selections and evidence. Support touch, reduced motion and both citizen and scientific views in Spanish.

## Alternatives

A single high-detail scene makes the entire basin a prerequisite for the first view. A GPU-only client would lose users when WebGPU is unavailable.

## Consequences

Load on demand and show coverage gaps. Surface animation and particles must distinguish illustrative direction from quantitative simulation. A device-loss test must preserve the selected date and branch.

[Decision index](README.md) · [Technical design](../../design.md)
