# ADR 0026 · Verify offline snapshots and save nearby detail

Accepted · 2026-12-24

## Context

[0015](0015-local-basin-release.md) caches the base map on first visit. A terrain response from a different build can have the expected byte length. During a deployment the browser can receive valid HTTP responses for incompatible assets. Automatically storing all street detail would increase the initial transfer and storage burden.

## Decision

Implement the offline recovery part of 0009 and 0010 in [PR #1](https://github.com/VanessaPellegrini/mapocho/pull/1). Build a snapshot manifest with the network and irrigation versions, catalog date, grid, credits, file sizes and SHA-256 integrity values. Reject mismatched network identifiers and incomplete grids at build time. Include all indexed detail tiles in the manifest. Derive the cache namespace from the site scope, manifest and worker template. Pin the manifest itself in the worker.

Use one atomic cache insertion for the base files. Fetch with integrity checks and bypass the HTTP cache. Install a new worker only after the full set succeeds. Keep the active worker until its clients close. Discard older caches for this scope on activation. An older worker must reject a changed tile at the same URL. Never cache submissions, API responses or imported evidence in this snapshot.

Let the user request nearby context around the current center. Use the existing tile selector with a radius of one tile size and its normal edge allowance. Count only entries present in the active cache. Retry missing files independently. Display the size of the base and remaining detail before downloading. Keep the release status separate from the network connectivity indicator.

## Alternatives

A successful status code and the expected grid size both missed a same-length replacement in Chrome. Updating files in place could leave a partially refreshed map. Keeping every snapshot would compete with local storage and increase eviction risk.

## Consequences and checks

The cache protects an installed release during a failed update. It cannot preserve data after browser eviction or provide rollback after successful activation. The first uncontrolled visit still requires a consistent deployment. Archive builds separately. The file hashes cover transfer consistency and rely on the distribution origin.

Exercise a missing grid, equal-size replacement, changed optional tile, disconnected reload and successful activation under a subpath in [the recovery test](../../tests/recovery.mjs). In [the browser smoke suite](../../tests/smoke.mjs) interrupt a sector download, check the missing count and retry on desktop and mobile. Verify that a changed release does not inherit older details.
