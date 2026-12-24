# Mapocho basin explorer · First release

[Technical design](../../design.md) · [Glossary](../../glossary.md) · [Implementation and checks](https://github.com/VanessaPellegrini/mapocho/pull/3)

## Problem and outcome

A person looking at a field near a canal needs to distinguish the path water could take from what was actually delivered or measured. Growers need to follow possible sources. Journalists need to share a dated view. Researchers need to reproduce an analysis from inputs they can inspect.

The success signal is a repeatable trace in both directions, with the source of each type of evidence and an explanation of unresolved operations. The [original repository](https://github.com/VanessaPellegrini/mapocho/blob/72f1b29ab7e8238a1b827c7d362d48a10b981d5d/README.md#L1-L2) described the idea. The local pilot in PR #3 provides the following acceptance surface.

## Requirements and acceptance

| ID | Behavior | Acceptance scenario |
| --- | --- | --- |
| R-01 | Explore the connected surface corridor. | Open the SMA inspection at Los Bronces. Check the three field samples. Follow Dolores from near P2 to the San Francisco, Mapocho and lower Maipo. A gap disables the flight. The plant has no invented link to the river. |
| R-02 | Follow declared irrigation origins. | Search Las Mercedes and trace upstream to the Mapocho. Trace downstream from San Francisco and confirm that the Molina does not receive flow from this query. |
| R-03 | Keep unknown operations visible. | Run the Las Mercedes closure exercise. Compare the interrupted routes with the original trace, then close the lab and verify that the reference network is unchanged. |
| R-04 | Find dated evidence. | Compare 3 and 10 December at San Enrique. Select 23 December and verify that the unspecified fraction cannot be compared with a dissolved result. Selecting a canal removes the river result. |
| R-05 | Inspect original reports. | Select a cutoff and check that only documents issued by that date appear. Each link must point to a complete signed report. |
| R-06 | Explore local context privately. | Search Avenida Andrés Bello without accents. Confirm that the search text stays local and that the map never asserts connection or exposure from proximity. |
| R-07 | Preserve meaning in both views. | Toggle the 3D terrain and 2D map. On a device without WebGPU use the flat view. Keep the same reach and date. |
| R-08 | Restore a public selection. | Share a link and reload. Check version, camera, selected reach, direction, date and scientific mode. Warn on a mismatched network release. |
| R-09 | Keep cached data usable. | Visit the production build, wait for offline readiness, disconnect and reload. The base map opens with an offline notice. Missing detail and external reports remain unavailable. |
| R-10 | Reproduce synthetic experiments. | Run the trace, gate, pulse and transport fixtures on native Rust and WASM. Compare outputs and check conservation, non-negative mass and rejection of an unstable step. |
| R-11 | Expose a local read and compute interface. | Retrieve the release, trace, report index and API schema. An unknown reach returns 404. Simulate a bounded scenario without storing inputs. |
| R-12 | Inspect irrigation evidence without identifying owners. | Open a CIREN area offline. Without service evidence the supply is unresolved. Load a local connection and check its date bounds, conflicts and upstream trace. Sharing excludes file contents and feature IDs. |
| R-13 | Explain individual routes. | Trace Las Mercedes back to the San Francisco. Preserve physical direction. In the synthetic window example, compare a partial closure with the order alone. Replay the JSON in the CLI. |
| R-14 | Reconstruct source dates and compatible limits. | Select 17 and 18 December in the document history. Inspect the earlier sample dates. Compare synthetic revisions on days 7 and 9. Changing the intended use prevents an incompatible comparison. |
| R-15 | Review observations without publishing notes or contributor identities. | Submit a report to the local PostGIS service. Reject self-approval. Approve from another account, correct and withdraw. Check anonymous history and retry after a restart. Verify the static explorer works independently. |
| R-16 | Inspect canal observations and gaps. | Open ACHIPIA and compare both rounds on 21 December. Preserve the upper bound for cadmium at MAL. Leave it unmapped. Open Lo Aguirre and restore the coverage link offline. A later date must clear the matches. |
| R-17 | Evaluate a private operating log. | Select Las Mercedes upstream to the San Francisco. Reject a stale template. Test a partial closure with travel times. Verify the public trace, download and shared URL omit the private inputs. |
| R-18 | Follow a canal downstream into dated irrigation evidence. | Open Las Mercedes while tracing upstream. Check the downstream inventory, inspect both coordinate references for its intake, and find a disputed record without a marker. Load conflicting deliveries for a descendant. Confirm an unrelated canal stays outside the count. Change dates, discard and return to the upstream view. |
| R-19 | Route a synthetic pulse through branches and confluences. | Reproduce 1.44 kg at the three outlets combined. Close a gate while water is in transit. Verify the delivery delay, both budgets and grid refinement. Complete a downstream worksheet offline. Reject a mismatched release. Compare CLI, WASM and HTTP outputs. |
| R-20 | Save a sector and survive a failed update. | Interrupt a download and retry only missing detail. Reject a grid of the correct size with different contents. Reload the previous build offline. Install a complete replacement and confirm that its street details belong to that build. |
| R-21 | Compare downstream operating records with separate sampling and delivery evidence. | From San Francisco, check three station matches on 21 December. Use a fictional Las Mercedes closure and identify 20 interrupted routes. Keep the other 122. Inspect a later delivery, show the group and avoid double-counting a shared area. Verify an order alone leaves passage unresolved. Remove the private log on a date change. |
| R-22 | Inspect a local pre-event history. | Run the fictional series in Rust and WASM. Move the cutoff across a withdrawal. Keep both independent earlier values until withdrawal. Check that missing flow, incompatible protocols and censored values produce no numeric difference. Verify the history stays out of public exports and shared links. |
| R-23 | Review canals by source section. | Start at the San Francisco and select six local, 87 Mapocho and 49 lower Maipo candidates in turn. Confirm no upstream Maipo or Molina diversion is included. Check both Santa Cruz entries, the unresolved Paine record and the D San José gap. Run a closure at La Palomera. Verify the source in the exported exercise. |

## Release criteria

Run the [verification steps](https://github.com/VanessaPellegrini/mapocho/blob/3611bbb602c735bd66552ff5ccda7d6e5abe53ca/RUNNING.md#verification). Test touch-sized and desktop viewports, a reduced-motion session and keyboard access to the searchable list. The default interface is Spanish. A control must explain uncertainty without relying on color. Keep the source and download rights of every dataset visible. Test data changes before accepting a new snapshot. Record any skipped checks.

## Scope decisions and dependencies

The first implementation uses the surface corridor and Las Mercedes as a reproducible example. This is a pilot default. A press report describes a stop at Las Mercedes on 19 December. Verified gate intervals and plot delivery records remain unavailable in the public snapshot. Unverified hydraulic operations stay unknown. A historical measurement is attached to a named intake, independent of the date the report became public.

The upstream sources, extraction steps, runtime requirements and retention limits are in the [operator guide](https://github.com/VanessaPellegrini/mapocho/blob/3611bbb602c735bd66552ff5ccda7d6e5abe53ca/RUNNING.md). A public deployment depends on review of redistribution rights and operating costs. A prepared local release is usable independently of hosted services.

## Roadmap and open evidence

| Next milestone | Required evidence or decision | Acceptance boundary |
| --- | --- | --- |
| Field verification | Obtain surveyed headwater connections, intake operating logs, time windows and irrigation delivery records. Reconcile identifier and geometry conflicts with the source organization. | A verified service path can be followed to a parcel with dated evidence. Unresolved links stop the claim. |
| Environmental observations | Acquire authorized, comparable time series for each parameter, source revision and intended use. Establish reference validity and baseline coverage. | Reviewers can reproduce an exceedance at the sampled point and identify incompatible methods and conflicting reports. |
| Scientific validation | Gather discharge, withdrawals, boundary loads, channel geometry, sediment and aquifer observations. Publish calibration and independent evaluation separately. | A specialist can assess the declared domain of validity, uncertainty and residuals. No unvalidated run becomes a risk designation. |
| Public collaboration | Decide hosting, authentication for remote clients, attachment safeguards and a time-based retention policy. | Review the hosted privacy boundary before accepting remote reports or files. |
| Further integrations | Benchmark hosted costs and agree on the tools exposed through MCP. | A read-only client reproduces the same release and trace as the browser. |
