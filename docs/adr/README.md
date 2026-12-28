# Architectural Decision Records

Numbered, immutable records of settled project decisions — each documents one decision, its context, and its consequences; later ADRs supersede or refine earlier ones by reference rather than by editing them.

| ADR | Title | Status |
|-----|-------|--------|
| [0001](0001-roadmap-governance.md) | Public-roadmap governance | Accepted |
| [0002](0002-commitments-vs-targets.md) | Trust commitments vs. operational targets | Accepted |
| [0003](0003-evidence-capture-method.md) | Capture-method differentiation for evidence packages | Accepted |
| [0004](0004-dathere-captureMethod-variant.md) | `datHere` content profile — A-G envelope, deterministic notebook, cross-host commitment view | Accepted |
| [0005](0005-executed-notebook-architecture.md) | Executed-notebook architecture for the `datHere` content profile | Proposed |
| [0006](0006-producer-profile-architecture.md) | Producer Profile architecture — subtypes / flavors and the production-process attestation reframe | Proposed |
| [0007](0007-content-canonicalization.md) | `contentCanonicalization` — sixth envelope field naming the off-log content canonicalization rule | Proposed |
| [0008](0008-multihash-content-hash.md) | Multihash `contentHash` + RFC 8785 JCS envelope canonicalization | Proposed |
| [0009](0009-unified-typed-attestation-primitive.md) | Unified typed-attestation primitive — one structural envelope, two top-level type families | Proposed |
| [0010](0010-visibility-lifecycle-location-attestations.md) | Visibility, lifecycle, and location as attestations | Proposed |
| [0011](0011-capturemethod-generalization.md) | captureMethod generalization — open enum at core, per-profile vocabulary | Proposed |
| [0012](0012-typed-standards-consolidation.md) | Consolidate OES + CCV under the Typed Standards umbrella — `ts:` namespace, `typed-publisher.json` well-known path, CC BY 4.0 spec license | Proposed |
| [0013](0013-verification-rendering-delegation.md) | Verification rendering — glance in-page, full detail delegated to a neutral client-side verifier | Accepted |
| [0014](0014-evidence-system-fork-resolution-path-b.md) | Resolve the evidence-system fork toward Path B (domain-neutral), realized spec-first via Typed Standards | Accepted |
| [0015](0015-adversarial-eval-publication-gate.md) | Adversarial-evaluation publication gate — host policy + default-on, presence-based | Proposed (implementation shipped; flips to Accepted on review) |
| [0016](0016-vcs-native-lifecycle-mapping.md) | Mapping the lifecycle/visibility model onto a VCS-native evidence-notebook workflow | Accepted (2026-06-15) |
| [0017](0017-ipr-posture-dco-rf-statement.md) | IPR posture — DCO inbound + maintainer royalty-free patent statement, as a pre-RFC gate | Accepted (2026-07-07) |
| 0018 | Number skipped; no record exists (gap noted 2026-08-09). | — |
| [0019](0019-reference-app-posture.md) | Reference-application product posture — open-source, demo-hostable, fork-first ("Postgres, not Heroku") | Accepted (2026-07-31) |
| [0020](0020-instance-key-custody.md) | Key custody for instances (Q56) — per-instance keys with an intentional unsigned dev tier | Accepted (2026-07-31) |
| [0021](0021-produce-core-extraction.md) | Producer-side core extraction (`@typedstandards/produce-core`) and the format/domain line (Q59) | Accepted (2026-07-31) |
| [0022](0022-civic-typed-harness-packaging.md) | Civic-harness packaging — npm workspaces and the first package in the hub repo | Accepted (2026-08-01) |
| [0023](0023-notebook-executor-driver.md) | Notebook executor as a driver interface — Vercel Sandbox default, local container-runner as the portable shape | Accepted (2026-08-05) |
| [0024](0024-evidence-path-configuration.md) | Configuration that reaches signed output is absent-or-error, never defaulted | Accepted (2026-08-12) |
| [0025](0025-vocabulary-settlement-evidence-excision.md) | "Evidence" retired from the artifact and infrastructure surface, retained as the epistemic QEC role | Accepted (2026-08-19) |
| [0026](0026-jsonl-readback-capture-label-vs-mechanism.md) | The `claude-code-jsonl-readback` capture method labels a readback no shipped tool performs or verifies | Proposed (2026-08-22) |
| [0027](0027-merge-commit-only-vcs-policy.md) | Merge-commit-only across the program's repositories — squash and rebase merge disabled, at both the repo-settings and ruleset layers | Accepted (2026-08-26) |
| [0028](0028-eval-run-worked-example.md) | A third party's evaluation run as a record package — self-adoption by worked example, and the two gaps it exposes | Accepted (2026-09-19) |
| [0029](0029-scripted-recomputation-producer-profile.md) | The `scripted-recomputation` Producer Profile — deterministic tool output, its capture vocabulary, and a raw-bytes content rule | Accepted (2026-09-21) |
| [0030](0030-self-certifying-signer-did-key.md) | A self-certifying signer for the `pseudonymous` rung — a `did:key` identifier derived from the signing key, checked with no registry, and the trust status `self_certified` | Accepted (2026-09-21) |
| [0031](0031-civic-typed-router-packaging.md) | Civic-router packaging — `@typedstandards/civic-typed-router`, a domain-free core beside its civic content | Accepted (2026-10-09) |
| [0032](0032-tool-naming-across-sources.md) | Tool naming across sources — `<alias>__<upstream name>`, applied by the router, checked at startup, dispatched by a map | Accepted (2026-10-15) |
| [0033](0033-composed-harness-record-fields.md) | The composed-harness record fields — what a record states about how its prompt and tools were composed, and who answered each call | Accepted (2026-10-15) |
| [0034](0034-content-layout-node.md) | The `content/layout/v1` node — a page layout published and verified apart from the host that renders it, and the optional `layoutNodeId` on publication | Accepted (2026-10-15) |
| [0035](0035-record-package-input-is-i-json.md) | A record package's JSON text is I-JSON — a repeated member name is refused before any hash is computed | Accepted (2026-10-15) |
| [0036](0036-source-hosting-variants-and-logging-posture.md) | Source hosting variants and the logging posture — each manifest entry lists its variants, each variant names who holds its logs, and the entry carries its consent default and its publisher | Accepted (2026-10-18) |
| [0037](0037-the-first-step-tool.md) | The first-step tool — a directory of sources, `load_source(alias)` under a reserved name, composition for a loaded set, and the harness definition as an output with its hash | Accepted (2026-10-19) |
| [0038](0038-civicaitools-v1-producer-profile-subtype.md) | The `ai-assisted-analysis/civicaitools-v1` Producer Profile subtype — its guidance bundle as the first worked instance of Q32, the invariant read from the subtype's table row, and a verifier check for the system prompt | Accepted (2026-10-30) |
| [0039](0039-route-identity-conventions.md) | Route identity — three names, `base` by `id`, a pack's base pins and their hash, `api` on every entry, and `derivedFrom` | Accepted (2026-11-12) |
| [0040](0040-content-host-node.md) | The `content/host/v1` node — a host's signed declaration of its own identity, the rules an index applies to list one, and how an index differs from the recognition directory | Accepted (2026-12-01) |
| [0041](0041-civicaitools-v2-producer-profile-subtype.md) | The `ai-assisted-analysis/civicaitools-v2` Producer Profile subtype | Accepted (2026-12-20) |
| [0042](0042-verification-results-and-proved-time.md) | Which results reject a record, and what counts as a proved time — one table of results, the key lookup, the log's signed time, and the lifecycle chain's order | Accepted (RELEASE-DATE) |
