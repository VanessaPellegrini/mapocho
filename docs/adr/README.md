# Architecture decision records

These records capture decisions about the intended system. **Accepted** means the design choice was agreed. Implementation and scientific validation have their own status in the [design](../../design.md).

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

## Changing a decision

For each behavior change, add a record with the next unused four-digit number. Check open pull requests for collisions before choosing it. Include context, decision, alternatives, consequences and the checks that would demonstrate the new behavior. Link the earlier records and explain exactly which parts the new record changes or supersedes.

Once accepted, keep the original record's contents, filename and number intact. Record supersession in the new file and extend this index. A later implementation date alone does not change the decision.
