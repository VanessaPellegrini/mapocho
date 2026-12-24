# ADR 0012 · Protect address searches and moderate contributions

Accepted · 2026-12-24

## Context

A street address or photograph can identify a household. A citizen report can flag a problem well before a lab sample exists.

## Decision

Allow anonymous browsing, downloads of public data and local scenarios. Do not store address queries on the server or include them in shared links. Minimize transmission to external geocoders. Authenticate contributors and distinguish researcher, moderator and administrator roles. Review reports, redact identifying details and remove sensitive metadata before publication.

## Alternatives

Publishing raw reports risks exposing residents. Automatically promoting reports to measurements would turn a photo into unsupported chemical evidence.

## Consequences

Keep submissions private until approved. Publish safe evidence with review state and source category. Exclude owner identities and private search history from analytics, exports and the scientific change log.

[Decision index](README.md) · [Technical design](../../design.md)
