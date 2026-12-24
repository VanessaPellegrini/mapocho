# ADR 0025 · Route a conservative tracer through a branching network

Accepted · 2026-12-24

## Context

[0018](0018-timed-paths.md) explains whether an individual path might be open. Summing paths would count a common segment more than once. [0016](0016-experimental-transport.md) handles transport in a single channel. A diversion experiment needs a water budget at every junction, including where channels meet again.

## Decision

Extend 0016 with a separate, synthetic Rust experiment under the staged validation and shared core decisions 0005 and 0006 in [PR #1](https://github.com/VanessaPellegrini/mapocho/pull/1). Keep [0023](0023-private-route-logbooks.md) independent. A downstream worksheet carries the release, starting reach, internal connections and external inflows. Require explicit hydraulic inputs. Reject a mismatched worksheet. Never infer a gate schedule, load or discharge from a mapped feature or a logbook.

Use an acyclic network with initially empty links, constant external discharges and rectangular tracer pulses. At each time step mix all arrivals with the local sources, then partition both volume and mass by the same fractions. Each junction has one always-open link for the remainder. A closed branch receives zero at departure. A closure cannot recall an earlier departure. Every link takes a positive integer number of steps. A dry station reports a null concentration.

Record the model and package versions, SHA-256 digests of the typed input and result, and the residuals. End the budget at terminal nodes and include every transfer still in transit. Reject an absolute residual above 1e-9 times the greater of one and the total input, separately in kg and m³. Reject positive fractions that underflow. Keep browser inputs in memory. Include them only in explicit experiment downloads.

## Alternatives

An equal split invents withdrawal rates. A rule that discards a closed branch's share loses mass. A steady-state calculation cannot illustrate a closure during a pulse. Coupling storage, dispersion and reactive processes would require separate validation.

## Consequences and checks

This model cannot estimate real exposure, backwater effects or operating states. Compare delayed arrivals, reconvergence, dilution, full and partial closures, grid refinement and short horizons against [a reference case](../../fixtures/routing.json). Check the CLI, worker and HTTP endpoint against the same input. Test offline imports, missing parameters, stale releases, numerical underflow, cycles and resource bounds. See the [operator guide](../../RUNNING.md#route-a-synthetic-pulse).
