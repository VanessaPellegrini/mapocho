# ADR 0009 · Publish versioned geographic data outside Git

Accepted · 2026-12-24

## Context

Survey files, terrain and 3D geometry have different access patterns and independent redistribution conditions.

## Decision

Preserve authorized originals. Use GDAL and Rust to derive GeoParquet for analysis, cloud-optimized GeoTIFF for elevation, PMTiles for vector tiles, GLB or optimized binaries for 3D, and Parquet for measurement snapshots. Describe each release with a JSON manifest. Use S3-compatible object storage and keep only schemas and small permitted fixtures in Git.

## Alternatives

One database for every map request couples browsing to server uptime. Committing national datasets to Git would make a clean checkout expensive.

## Consequences

Validate checksums, attribution, bounds, coordinate metadata and range requests before switching a release pointer. Pin compatible assets together. Retain the last known good release for recovery.

[Decision index](README.md) · [Technical design](../../design.md)
