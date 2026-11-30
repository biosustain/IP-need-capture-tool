# Informatics Platform capability register — starting stub

**This is a placeholder, not the real register.** It exists so that the
capability-alignment and registration skills on [the menu](skill-menu.md) have
something to read on the day. Entries are illustrative; replace them with the
platform's real capabilities before any of this is used for anything.

A capability is something the platform can already do for a project, named so
that a need can be matched against it. The question a skill asks of this file is:
**is this need already covered, partly covered, or new?**

| ID | Capability | Stream | Status | Notes |
| --- | --- | --- | --- | --- |
| CAP-001 | Project data catalogue entry with DOI-able metadata | data | live | Catalogue API |
| CAP-002 | Benchling ELN template from a need specification | data | live | Template v0.2 |
| CAP-003 | Benchling registry schema for a new entity type | data | live | |
| CAP-004 | Managed storage for raw instrument output | data | live | |
| CAP-005 | Instrument output parsed into a tabular standard | data | partial | Per instrument; plate reader not covered |
| CAP-006 | Authenticated read API over catalogued datasets | software | partial | Read-only; no unattended credentials yet |
| CAP-007 | MCP endpoint over a platform data source | software | pilot | |
| CAP-008 | Nextflow pipeline run on managed compute | analysis | live | Seqera |
| CAP-009 | Reproducible analysis report from pipeline output | analysis | live | VueGen |
| CAP-010 | Growth-rate estimation from plate-reader curves | analysis | live | croissance / growthcurves |
| CAP-011 | Unattended scheduled run of a registered analysis | software | missing | |
| CAP-012 | Stable run identifier scheme across instruments | data | missing | |

**Status** is what a skill routes on: `live` means the need is already covered
and should not become a new requirement; `partial` means a scoping conversation;
`pilot` means one project has it; `missing` means it is genuinely new and the
specification stage has real work to do.
