# Architecture decision records

These records capture decisions about the intended system. **Accepted** means the design choice was agreed. Implementation and scientific validation have their own status in the [design](../../design.md).

For the distinction between field records and optional exercises in the lab, see [0037 · Open the lab on sourced observations](0037-lab-records.md).

For collection days and publication dates, see [0039 · Keep successive canal surveys separate](0039-monitoring-rounds.md).

| ID | Decision |
| --- | --- |
| 0001 | [Trace the Mapocho as a directed water network](0001-river-network.md) |
| 0002 | [Resolve operating conditions in time](0002-operations.md) |
| 0003 | [Keep measurements, pathways and impacts distinct](0003-evidence.md) |
| 0004 | [Preserve source revisions and disagreements](0004-provenance.md) |
| 0005 | [Validate transport models in stages](0005-science.md) |
| 0006 | [Share one Rust core across browser and native runs](0006-execution.md) |
| 0007 | [Separate geographic, metric and rendering coordinates](0007-coordinates.md) |
| 0008 | [Build a scalable 3D viewer with an accessible 2D path](0008-viewer.md) |
| 0009 | [Publish versioned geographic data outside Git](0009-geodata.md) |
| 0010 | [Start with a static deployment and reproducible local setup](0010-local-first.md) |
| 0011 | [Keep published data accessible through versioned interfaces](0011-api.md) |
| 0012 | [Protect address searches and moderate contributions](0012-privacy.md) |
| 0013 | [Publish Mapocho as an independent scientific project](0013-governance.md) |
| 0014 | [Make each exploratory view reproducible](0014-exploration.md) |
| 0015 | [Ship a dated local basin explorer](https://github.com/VanessaPellegrini/mapocho/blob/9bbc7e5a89c231b728ee3fcf14d642d6fac0f139/docs/adr/0015-local-basin-release.md) |
| 0016 | [Keep synthetic transport isolated from the river map](https://github.com/VanessaPellegrini/mapocho/blob/9bbc7e5a89c231b728ee3fcf14d642d6fac0f139/docs/adr/0016-experimental-transport.md) |
| 0017 | [Inspect irrigation areas with dated service evidence](https://github.com/VanessaPellegrini/mapocho/blob/859367367b6e75f311087b1c9909c8dbb77f0d1b/docs/adr/0017-irrigation-evidence.md) |
| 0018 | [Preserve each route and evaluate passage windows at controls](https://github.com/VanessaPellegrini/mapocho/blob/859367367b6e75f311087b1c9909c8dbb77f0d1b/docs/adr/0018-timed-paths.md) |
| 0019 | [Retain document dates and evaluate use-specific limits](https://github.com/VanessaPellegrini/mapocho/blob/859367367b6e75f311087b1c9909c8dbb77f0d1b/docs/adr/0019-document-clock-and-comparisons.md) |
| 0020 | [Anchor the flight near the inspected headwaters](https://github.com/VanessaPellegrini/mapocho/blob/ac371f25c190cab740db52bab398b1d8ba2cb79c/docs/adr/0020-inspection-and-headwaters.md) |
| 0021 | [Separate private intake from reviewed public observations](https://github.com/VanessaPellegrini/mapocho/blob/b08edf067f4b40976e3c7cda64c5b470d8c3bd6a/docs/adr/0021-local-community-review.md) |
| 0022 | [Associate dated monitoring with named canals](https://github.com/VanessaPellegrini/mapocho/blob/8e69cfea6125a79097dc7e5ffc0794864a26dda6/docs/adr/0022-channel-monitoring.md) |
| 0023 | [Evaluate a private logbook on one selected route](https://github.com/VanessaPellegrini/mapocho/blob/8e69cfea6125a79097dc7e5ffc0794864a26dda6/docs/adr/0023-private-route-logbooks.md) |
| 0024 | [Inspect downstream irrigation links and disputed work locations](https://github.com/VanessaPellegrini/mapocho/blob/e572724352e8c2446ee486e5bf56c76e63abd21d/docs/adr/0024-downstream-irrigation-and-works.md) |
| 0025 | [Route a conservative tracer through a branching network](https://github.com/VanessaPellegrini/mapocho/blob/1dd3dc3fdd5b16fa4d6bc16852d893b126433e3f/docs/adr/0025-branch-routing.md) |
| 0026 | [Verify offline snapshots and save nearby detail](https://github.com/VanessaPellegrini/mapocho/blob/77d0c58e7db9e5dac6a253c0440ce68b05e7ff0b/docs/adr/0026-offline-snapshots.md) |
| 0027 | [Review operating windows across a downstream selection](https://github.com/VanessaPellegrini/mapocho/blob/d4ed8450a4a053b2c52db1e465becb64a3cf3ec3/docs/adr/0027-downstream-review.md) |
| 0028 | [Compare individual observations against five pre-event years](https://github.com/VanessaPellegrini/mapocho/blob/18adc712995fd0b92990b055084f7d7f44ec2711/docs/adr/0028-private-baselines.md) |
| 0029 | [Distinguish canal sources at the Maipo confluence](https://github.com/VanessaPellegrini/mapocho/blob/3611bbb602c735bd66552ff5ccda7d6e5abe53ca/docs/adr/0029-maipo-sections.md) |
| 0030 | [Show river direction and dated observations during playback](https://github.com/VanessaPellegrini/mapocho/blob/8aa53ce8cb8df450f0d6ac774ff644c987f33626/docs/adr/0030-calendar-playback.md) |
| 0031 | [Hide community controls by default](https://github.com/VanessaPellegrini/mapocho/blob/caf0ebeeece149404e3274ee60c261e4f777f44c/docs/adr/0031-community-visibility.md) |
| 0032 | [Pause river arrows independently of the calendar](https://github.com/VanessaPellegrini/mapocho/blob/3a419bfccee54953bb6b53a73b4e605a7f80d8c0/docs/adr/0032-pause-river-direction.md) |
| 0033 | [Make the river direction illustration optional](https://github.com/VanessaPellegrini/mapocho/blob/8065d1d415cc835a1cc24f35beb79057a3aab19d/docs/adr/0033-opt-in-river-flow.md) |
| 0034 | [Keep dated samples visible across calendar changes](https://github.com/VanessaPellegrini/mapocho/blob/0dba4d8f2c0ff003a17d829961f42316e916494d/docs/adr/0034-sample-history.md) |
| 0035 | [Compare reported intake stops with experimental passage windows](https://github.com/VanessaPellegrini/mapocho/blob/4644ef56bf1089867d95a775922621b5d23c290f/docs/adr/0035-incident-replay.md) |
| 0036 | [Fade terrain boundaries into stationary mist](0036-terrain-mist.md) |

## Changing a decision

For each behavior change, add a record with the next unused four-digit number. Check open pull requests for collisions before choosing it. Include context, decision, alternatives, consequences and the checks that would demonstrate the new behavior. Link the earlier records and explain exactly which parts the new record changes or supersedes.

Once accepted, keep the original record's contents, filename and number intact. Record supersession in the new file and extend this index. A later implementation date alone does not change the decision.
