# ADR 0021 · Separate private intake from reviewed public observations

Accepted · 2026-12-24

## Context

[0015](0015-local-basin-release.md) serves a local release. [0017](0017-irrigation-evidence.md) keeps private service files in browser memory. [0019](0019-document-clock-and-comparisons.md) distinguishes dated measurements and revisions. A resident can report an unusual odor without knowing the cause. Publishing the original text could expose a household. Deleting an old public assessment would make a correction hard to audit.

## Decision

Implement the local phase of 0011 and 0012 from [the design](https://github.com/VanessaPellegrini/mapocho/pull/1). Add a separate, optional PostgreSQL/PostGIS service behind Axum, with named water reaches pinned to a release. Keep the ordinary browser and static site independent of the database. Use a loopback-only process and revocable, high-entropy invitation codes. The database holds token digests. The user interface retains a code only while the contributions panel is open.

Users submit a category and private note for the selected reach and day. No uploads, coordinates, addresses or identities are part of the form. Use a per-account request UUID and reject conflicting retries. Keep free text private while pending and clear the note on decision. Reviewers can approve or reject another account's submission. Only predefined fields can appear in the public record. Attribute each submission to an account's assigned source category. A reviewed observation has no effect on measurements, gate operation or route calculations.

A decision uses the expected revision and appends an event in the same transaction. Allow coded corrections and withdrawals. The public feed excludes withdrawn records. The change log keeps prior public revisions and reasons. Reject stale writes. Scope anonymous lists to one release, reach and observation date. Exclude the queue, contributor identities and draft text from public responses, exports and offline caches.

## Alternatives

Free-text redaction can miss identifying information. Keeping the original description in the public revision table would expose earlier text after correction. Accepting photos would require a separate rights, metadata and visual privacy review.

## Consequences and checks

The local operator controls account issuance and revocation. Pending notes remain in the database until a decision. The database and any backups require private storage. Dedicated hosting, audited external access, time-based retention and media review remain deployment decisions. Test role enforcement, revocation, retries, concurrent reviews, rejection, withdrawals, durable history, per-account quotas, pagination, database permissions and behavior when the service is absent.
