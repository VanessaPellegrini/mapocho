# Review local observations

The [explorer](RUNNING.md) works without this service. Enabling **Aportes** adds a private queue and a public history on the local installation. A reviewed observation stays separate from a sample or a verified hydraulic connection.

The default viewer hides **Aportes**. To display it, build with `VITE_SHOW_COMMUNITY=true` as shown below. A regular `pnpm build` hides it again. Visibility and API access are independent. Existing data and accounts are preserved. See [ADR 0031](docs/adr/0031-community-visibility.md).

## Local operator setup

Use Docker Compose v2 or newer, Python 3.9 or newer and the [regular web build](RUNNING.md#quick-start). Run from the implementation worktree. Stop the ordinary explorer before using the same port.

```sh
VITE_SHOW_COMMUNITY=true pnpm build
cargo build --locked --features server --bin explorer
python3 scripts/review.py init
python3 scripts/review.py invite contributor community
python3 scripts/review.py invite moderator organization
python3 scripts/review.py serve
```

The example invites are for two different people. Choose the source category that describes the account holder. The invitation command prints the path to a private file. Give each code only to its intended recipient. Open [the local viewer](http://127.0.0.1:4182/), select a date and reach, then open **Aportes**. Anyone using this instance can browse the public records. Enter the code to participate. Closing the panel discards the in-memory session. Keep browser password saving off for shared machines.

The script uses the dedicated Compose project `mapocho-review` with PostgreSQL 17 and PostGIS 3.5 on loopback port 4184. Docker needs amd64 emulation on ARM hosts for this image. The named volume persists between restarts. Initialization applies [the schema](server/community.sql) and preserves credentials on repeated runs. Use this only with the dedicated database. The application connects as `mapocho_service`. It cannot issue accounts or modify past events. The service registers the release's UTM 19S river and canal lines in PostGIS on startup.

Set `MAPOCHO_HOME` before setup to use another private directory outside this checkout. The default is `~/.local/share/mapocho`. The directory requires owner-only permissions. Keep the credential files, database and backups outside all served directories. Retain the same home and volume together. The HTTP listener defaults to `127.0.0.1:4182`. The review service rejects non-loopback listeners and database hosts. Never forward these ports to the internet.

To restart, run `init` and `serve` again. To stop, interrupt the explorer and run the following command. The volume remains intact.

```sh
MAPOCHO_HOME="${MAPOCHO_HOME:-$HOME/.local/share/mapocho}" docker compose -f compose.review.yaml stop
```

## Accounts and evidence

| Role | Access |
| --- | --- |
| Anonymous | Published observations and public revisions |
| Contributor, researcher | Submit and inspect own status |
| Moderator, administrator | Also review other accounts' pending submissions, correct categories and withdraw publications |
| Local database owner | Issue and revoke invitations through the operator script |

Available source categories are `community`, `university`, `agency`, `operator`, `organization` and `laboratory`. Assign roles independently of affiliation. Revoke a lost or retired code with `python3 scripts/review.py revoke ACCOUNT_UUID`. Use the UUID from the invitation filename. Revocation takes effect on subsequent requests. A replacement account has a new identity.

1. Choose a reach and day. **Enviar aporte** takes a category and a private description up to 1,000 characters. Omit names, addresses and identifying details. The local service accepts the pilot period, 23 November through 23 December 2026. It allows 50 new submissions per account in a rolling 24 hours.
2. A different authorized account opens **Revisar**. The queue spans the current release. Check the reach, date, category and risk of identification. Choose **Aprobar ficha** only when the structured fields can be shared. Reject unsafe or unsupported submissions and select a reason. The server clears the private note on decision.
3. **Publicados** shows approved observations for the chosen reach and date. Reviewers can correct the category or withdraw the publication with a coded reason. If another reviewer changed the record, refresh and review the new version before deciding.
4. **Historial** shows the latest state including withdrawals. **Ver revisiones** shows the published sequence. **Mis aportes** shows the signed-in author's original category and status across the release.

## Retention and API

Review pending entries before switching releases. Their notes remain in the local database until reviewed. When needed, start the matching archived build to review an older release. Closing the browser does not cancel a submission. Clearing a note removes it from the live application row. Database logs, earlier backups and filesystem snapshots can still contain personal information. Keep them private. The queue has no attachment support or automatic expiry. Define a retention policy and external authentication before considering public intake.

The [OpenAPI description](server/openapi.json) lists the endpoints. `GET /api/release` returns the network version and whether community review is enabled. Use bearer authorization on private routes. Never put codes in URLs. Lists return up to 50 rows. Supply the last UUID as `after` to fetch another page. A submission retry must reuse its original request UUID and body. Public history returns all revisions for a published identifier. The change log preserves previously published categories after withdrawal. A rejection produces no public history.

## Verification

```sh
python3 tests/review_setup_test.py
review_dist="$(mktemp -d)"
VITE_SHOW_COMMUNITY=true pnpm exec vite build web --base ./ --outDir "$review_dist"
MAPOCHO_DIST="$review_dist" COMMUNITY_BROWSER=1 python3 tests/community_test.py
```

The integration suite creates its own disposable PostGIS container and starts a separate explorer on a free loopback port. It uses test credentials, Chrome and the built web assets. It does not use the operator's database. See [ADR 0021](docs/adr/0021-local-community-review.md).
