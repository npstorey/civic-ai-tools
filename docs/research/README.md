# Research artifacts

Point-in-time research documents. Each file carries its own status line; none of these is a decision — decisions land in [`../adr/`](../adr/) and the [open-questions registry](../architecture/open-questions.md).

- [agent-receipts-evaluation.md](agent-receipts-evaluation.md) — Evaluation of the Agent Receipts protocol against the evidence system's OTel trace layer (last updated April 2026).
- [betanyc-mcp-integration-evaluation.md](betanyc-mcp-integration-evaluation.md) — Evaluation of BetaNYC's six MCP servers as candidate data sources; research, not a decision — no integration scoped or committed (last updated July 2026).
- [census-mcp-evaluation.md](census-mcp-evaluation.md) — Candidate MCP servers for US demographic data (Data Commons vs. a dedicated Census MCP), for the M9 milestone (last updated April 2026).
- [census-mcp-landscape.md](census-mcp-landscape.md) — Narrower companion to the landscape analysis, scoped to census and federal statistical tooling in AI-assisted analysis (last updated April 2026).
- [cited-values-design-note.md](cited-values-design-note.md) — Design note on a cited value, one cell of a source's result read by code and set into an answer: what it records, what it lacks to be a typed claim, what it does not state, and drafts of the guidance bundle's rows for it; research, not a decision — the decisions landed in [ADR-0038](../adr/0038-civicaitools-v1-producer-profile-subtype.md)'s amendment for the bundle's revision 6 and a dated status note under [Q5](../architecture/open-questions.md#q5--claimsjsonld-and-upstream-evidencejson-implementation-timing) (2026-12-03, filed 2026-12-08).
- [civic-analytics-skill-comparison.md](civic-analytics-skill-comparison.md) — Comparison of an external civic-analytics Claude Skill set against this project's skill guidance; research, not a decision.
- [dataset-directory-evaluation.md](dataset-directory-evaluation.md) — Evaluation of the curated dataset directory's size (2026-03-10); retained as method-of-record, not a live decision.
- [key-derived-identifier-study.md](key-derived-identifier-study.md) — Timeboxed comparison of key-derived identifier forms (`did:key`, `did:jwk`, RFC 7638 thumbprint, RFC 6920 `ni:`) for a signer with no domain, with a checked derivation; research, not a decision — the decision is proposed in ADR-0030 (2026-09-21).
- [eval-queries.md](eval-queries.md) — Test queries and scoring rubric behind the model evaluation (2026-03-10); retained as method-of-record, not a live decision.
- [landscape-analysis.md](landscape-analysis.md) — Map of projects and organizations at the AI + civic data intersection (surveyed March and April 2026; last updated 2026-12-23).
- [machine-readable-spec/](machine-readable-spec/) — The Typed Standards Specification re-expressed in two formalisms (SHACL shapes, SysML v2 models) plus a draft OWL ontology and architecture views; exploratory study bundle, not normative — the spec governs (produced 2026-06-24, reconciled 2026-08-18; see its README).
- [model-evaluation-results.md](model-evaluation-results.md) — Point-in-time snapshot of the 2026-03-10 model evaluation run; read for methodology and failure taxonomy, not for a current ranking.
- [odp-mcp-analysis.md](odp-mcp-analysis.md) — Pagination and result-limit patterns in socrata/odp-mcp; research, not a decision (March 2026).
- [skill-routing-architectural-shapes.md](skill-routing-architectural-shapes.md) — Design space for dynamic skill-guidance routing across multiple MCP sources; research, not a decision (April 2026).
- [theory-of-change/](theory-of-change/) — AI-assisted theory-of-change research folder; citations machine-checked, synthesis not yet vetted by a human (see its README).
