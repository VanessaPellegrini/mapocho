# ADR 0031 · Hide community controls by default

Accepted · 2026-12-24

## Context

The map currently exposes the contribution form during ordinary exploration. Operators need to keep the local review system available while the feature is hidden from the default viewer.

## Decision

Change the presentation of [0021](0021-local-community-review.md). Render the Aportes button and panel only in browser builds with `VITE_SHOW_COMMUNITY=true`. Keep the service, roles, access checks and records unchanged. The build option governs visibility only. It does not grant or revoke API access.

## Alternatives

Stopping the review database would interrupt existing workflows. CSS alone could leave an interactive control in the page.

## Consequences and checks

Switching visibility requires a new build. Follow [0026](0026-offline-snapshots.md) for cached clients. Check that the default viewer has no contribution button on desktop or mobile even when the API is available. Test the enabled build against the isolated review service, including moderation, withdrawal and disabled-service behavior.
