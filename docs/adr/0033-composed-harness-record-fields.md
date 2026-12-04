# ADR-0033: The composed-harness record fields — what a record states about how its prompt and tools were composed, and who answered each call

- **Status:** **Accepted** (2026-10-15 — the field list ruled by the owner at gate G0 of sprint R2, anchor [civic-ai-tools-website#599](https://github.com/npstorey/civic-ai-tools-website/issues/599): D5, row G0-12 and memo card 3; the names, types, sources and placement below read and approved by the program seat on 2026-10-15 before any code, with three conditions, each folded in: the specification amendment of §C, made in this record's PR; the measurement of whether the specification enumerates vocabulary terms or extension keys (§H); and a census of public records under §A (Consequences))
- **Date:** 2026-10-15 (decision); written by the sprint's H2 implementation session and landing in its PR, with `@typedstandards/civic-typed-harness` 0.7.0
- **Decision-maker:** Solo maintainer
- **Supersedes:** —
- **Superseded by:** —
- **Evolves:** [ADR-0004](0004-dathere-captureMethod-variant.md) (the `org.civicaitools.environment` block: two of its fields become present only when known, §C), [ADR-0024](0024-evidence-path-configuration.md) (applied to two placeholders and to a source-id default, §A and §C), [ADR-0022](0022-civic-typed-harness-packaging.md) §C (the capture/civic boundary, §F)

## Context

`@typedstandards/civic-typed-harness` 0.6.0 derives what a record package states about a run: the PROV-O graph, `dataSources[]`, and the datHere profile's `org.civicaitools.environment` block. Measured at hub `6483894`, five things it states are either defaults or absent:

1. **Calls are attributed to Socrata when their source is not in the registry.** `capture/provenance.ts:318-325` resolves a call's agent through `sourceAgentMap[id] ?? sourceAgentMap[fallbackSourceId]`, and the civic layer sets the fallback to `'socrata'` (`civic/provenance.ts:148`). A span tagged with an unregistered source gets its own agent node (`:295-312`) while the call's `prov:wasAssociatedWith` names Socrata's (`:322`, used at `:404` and `:514`). When Socrata made no call in the run, that reference names an agent the graph does not contain. An untagged span is attributed to the fallback directly (`:291`, `:403`), without consulting the tool name. `dataSources[]` has the same default (`capture/data-sources.ts:103-105`, defaulted at `civic/data-sources.ts:60` and `:101`).
2. **The environment block states `temperature: 0` and `toolDefinitions: []`** (`format/dathere.ts:160`, `:162`), documented as known gaps at `:147-149` (hub #240). No model call in the reference app sends a temperature, and the run offered tools.
3. **The date the prompt asserted is hashed, never recorded** (website #475). `skillMetadata.systemPromptHash` covers the composed prompt, date line included, and nothing states the date.
4. **The servers a record names are read when it is packaged, not when the run happened** (website #495).
5. **Nothing states which sources the run was offered, or which components composed its prompt** (D5).

R2 also renames every tool the model sees to `<alias>__<upstream name>` (ADR-0032), so a call has two names, and a record must carry both (design §6, item 5).

The program's rule applies to items 1 and 2: a default that asserts a fact inside a signed record is an integrity defect even while it is true (ADR-0024 §B).

## Decision

### A. Every call is attributed to its own source (G0 memo card 3)

The source id of an `mcp_tool_call` span is resolved in this order, in both the provenance graph and `dataSources[]`:

1. the span's `mcp.source` attribute, when non-empty, whether or not the registry carries that source;
2. otherwise the resolver applied to the tool name (`ToolSourceResolver`; the civic default is `civicToolSourceResolver`): the span's `tool.name` in the graph, and the call summary's `name` in `dataSources[]`, which already does this;
3. otherwise `fallbackSourceId`, whose civic default becomes **`UNKNOWN_SOURCE_ID = 'unknown'`**, a new export of `format/sources.ts`. This is the value the reference app writes for a tool it cannot resolve (website `run-tool-loop.ts:912`).

The call's `prov:wasAssociatedWith` is the agent of that source id: the registry's agent when the registry carries it, otherwise `<prefix>:mcp-server:<encodeURIComponent(id)>`, titled `<id> MCP Server`, with no `civic:serverUrl`. The branch at `capture/provenance.ts:322` is removed, so no caller setting restores it. `ProvenanceConfig` gains an optional `resolver` (civic default `civicToolSourceResolver`). The capture builder's `ProvenanceBuildConfig` gains a required `resolver`, as every capture input is required.

`fallbackSourceId` stays as a caller input. A caller may still pass an explicit id, for example `'socrata'` to reproduce a pre-0.7.0 record of an untagged span whose tool name does not resolve. `FALLBACK_SOURCE_ID = 'socrata'` stays exported and is no longer a default for attribution. Two readers keep it, and neither attributes a call: `displayNameForSource` (`format/sources.ts:136`, a display label, hub #256, outside this decision), and `skillSourceId`'s default (`civic/provenance.ts:149`), which names the source whose agent the skill-fetch URL overrides.

`UNKNOWN_SOURCE_ID` is not in the civic registry, so an unresolved call contributes no `dataSources[]` entry. In the provenance graph it is attributed to an agent `mcp-server:unknown`.

### B. Each call records both its names, its alias and its server (G0-12 as extended at G0)

The tool-call activity gains three `civic:` terms. Each is declared in `format/vocabulary.ts` in the `export const NAME = 'civic:…';` form that `purity.test.ts` derives its universe from. Each is emitted only when the span carries its attribute, and appended after the existing keys, so a span without the attributes yields the 0.6.0 key list.

| Field | Type | Span attribute (on `mcp_tool_call`) | Term on the tool-call activity |
|---|---|---|---|
| Exposed name, the name the model called | string | `tool.name` (unchanged) | `civic:toolName` on the query entity (unchanged; it states the span's `tool.name` verbatim) |
| Upstream name, the name sent on the wire | string | `tool.upstream_name` | `CIVIC_TERM_UPSTREAM_TOOL_NAME = 'civic:upstreamToolName'` |
| Alias of the source that answered | string | `mcp.alias` | `CIVIC_TERM_SOURCE_ALIAS = 'civic:sourceAlias'` |
| Server identity: the manifest entry's `id`, which is the source's MCP Registry name where it has one, otherwise its package or service name and address (router `ManifestEntry.id`) | string | `mcp.server.id` | `CIVIC_TERM_SERVER_ID = 'civic:serverId'` |

The router's dispatch map supplies the first three, and the manifest supplies the fourth. The reference app writes them (W3 and W4). `civic:toolName` keeps its meaning: it states what the span carried. `queries[]` entries are built by the producer, not the harness (spec §8.1.8), and are outside this record.

### C. The environment block: `toolDefinitions` and `temperature` are stated when known, and absent otherwise (hub #240)

`buildDatHereEnvironment` and `DatHerePolicyInput` take two optional inputs:

| Field | Type | Read from | Lands in | When absent |
|---|---|---|---|---|
| `toolDefinitions` | `readonly Record<string, unknown>[]`, the tools array as offered to the model (chat-completions function tools, the router's output), in offered order, stated verbatim | input `toolDefinitions`; the reference app records it on the root span as `analysis.tool_definitions` (JSON text), read by §E's extractor | `extensions["org.civicaitools.environment"].toolDefinitions`, in its current key position (after `mcpServers`) | the key is omitted |
| `temperature` | number | input `temperature`, the value the request sent | `extensions["org.civicaitools.environment"].temperature`, in its current key position (after `modelVersion`) | the key is omitted |

No trace attribute is defined for `temperature`. The reference app sends none (#548's measurement), and a producer that does send one passes it as input.

Each key keeps its 0.6.0 position, so a caller that passes the recorded `temperature: 0` and `toolDefinitions: []` gets the 0.6.0 bytes exactly. This is how an already-signed record is reproduced.

**This decision conflicts with the specification as written.** §8.7.1 requirement 3 says the environment object "MUST contain at least … `temperature` (number) … `toolDefinitions` (array …)". Under ADR-0024 §A, a required field with no known value would be refused, and that would refuse every datHere publish, because no temperature is sent. This record decides the other branch: in requirement 3, the two fields become **present when the producer knows the value, absent otherwise**, and a verifier MUST NOT read either absence as malformed. The amendment to §8.7.1 is its own commit in this record's PR: specification v0.1.11, a patch revision of the v0.1 Working Draft (§2 and Appendix G), whose tag `v0.1.11-typed-standards-spec` the owner makes at the merge. No verifier enforces requirement 3 today: verify-core 0.12.0 in the hub lockfile, and typedstandards `ec997fc`, carry neither key outside fixtures.

### D. Run-time servers are read from the trace, and preferred (website #495)

| Field | Type | Read from | Lands in |
|---|---|---|---|
| `runMcpServers` | `readonly DatHereMcpServer[]` (`{ url, name? }`, with `name` set to the source id, in the app's registry order) | the root span's **`analysis.mcp_servers`** attribute (JSON text), written by the app at run time from the configuration it ran with; read by §E's extractor; also accepted as an input | `org.civicaitools.environment.mcpServers` |

Precedence in `deriveDatHereEnvelopeFields`: `runMcpServers`, then the packaging-time `mcpServers`, then `skillMcpServerUrl`, so a trace that carries the attribute always wins.

For the provenance graph's agent addresses, which every profile carries, the civic layer adds `withRunServerAddresses(registry, runMcpServers)` (`src/civic/run-servers.ts`). It returns the registry with each entry's `serverUrl` set to the run's address for that source id. An entry the run list does not name has its `serverUrl` omitted: the run did not have that server, so the graph states no address for it (#205's rule).

### E. A new extension block for how the prompt and tools were composed: `org.civicaitools.composition`

These fields apply to every profile, not only datHere, so they do not go in the datHere environment block. They go in a new reverse-DNS block (spec §8.1.6), `COMPOSITION_EXTENSION_KEY = 'org.civicaitools.composition'`. It is emitted by `deriveDatHereEnvelopeFields` for every content profile when at least one field is passed, and appended after any caller extensions and the environment block. With no field passed it is not emitted, and the extensions bytes are unchanged.

| Field | Type | Read from | When absent |
|---|---|---|---|
| `assertedDate` (#475) | string, `YYYY-MM-DD`, the `today` the composed prompt stated; anything else is refused with a named error | input `assertedDate`; root-span attribute **`analysis.asserted_date`** | key omitted |
| `sourcesOffered` (D3, D5) | `{ sourceId: string; alias: string; reason: 'configured' \| 'not-configured' \| 'selected' \| 'not-selected' }[]`, one entry per manifest source in manifest order; a reason outside the four is refused | input `sourcesOffered`; root-span attribute **`analysis.sources_offered`** (JSON text) | key omitted |
| `components` (D5) | `{ id: string; version?: string; guidanceHash?: string; guidanceOrigin?: 'endpoint' \| 'inline' \| 'fallback' }[]`, one entry per offered source in manifest order, then one for the composing package | input `components`; root-span attribute **`analysis.components`** (JSON text) | key omitted |

The four reasons:
- `not-configured`: the instance has no address for the source, so it was not offered.
- `configured`: the source was configured and offered, and the run passed no explicit selection (the default selection is every configured source).
- `selected`: the source was configured, and the run's explicit selection included it.
- `not-selected`: the source was configured, and the explicit selection left it out.

A source was offered exactly when its reason is `configured` or `selected`.

The `components` fields:
- `id` is the manifest entry's `id` (§B's server identity, so a call's `civic:serverId` joins to its component), or, for the composing package, its package name.
- `version` is what the instance knows: a server's reported version, or a pinned commit. It is omitted when unknown.
- `guidanceHash` is the lowercase hex SHA-256 of that component's guidance text as composed into the prompt, in the same form as `skillMetadata.systemPromptHash`. It is omitted when the component contributed no guidance.
- `guidanceOrigin` is present exactly when `guidanceHash` is:
  - `endpoint`: fetched from the source's server at run time;
  - `inline`: text carried in the manifest or composing package;
  - `fallback`: the composer's stand-in after a fetch failed.

  These are Q65's three guidance-provenance kinds.
- The composing package's own entry carries no guidance fields. The composed prompt as a whole stays `skillMetadata.systemPromptHash`, which is unchanged.

**The extractor.** A new capture module, `capture/run-attributes.ts`, exports `extractRunAttributes(trace)`. It reads the root span (the span with no parent) and returns `{ assertedDate?, runMcpServers?, toolDefinitions?, sourcesOffered?, components? }`, under the field names above. An absent attribute gives an absent field. An attribute that is present but does not parse as the JSON shape above (an array of objects whose named fields are strings) is refused with a named error, `RunAttributeError`, not read as absent: falling back to packaging-time state there would repeat #495. A BlobRef trace yields `{}` through `traceForInspection`, the same degraded path skill extraction takes, and a caller holding such a trace passes the fields as inputs. The extractor checks shape only. The values (the date form, the reason set, the hash form, the origin set) are policy, checked in `format/` by the derivation, which refuses a bad value with a named error, `RecordFieldError`.

### F. `CIVICAITOOLS_TRACE_CONFIG` moves to `src/civic/` (hub #246)

The constant moves from `capture/trace.ts:114-119` to a new `src/civic/trace.ts`, typed by `capture/trace.ts`'s `TraceBuilderConfig` (a type-only import in the allowed direction). `src/index.ts` re-exports it under the same name with `export * from './civic/trace.ts'`.

`purity.test.ts` gains a fourth boundary leg: **no capture module exports a value binding** (`export const|let|var`). Capture exports types, functions and classes. A deployment's values live in `src/civic/` and the format group's vocabulary in `format/`. After the move, capture/ exports no value binding, so the rule holds with no exception list.

### G. What does not change

- `skillMetadata` (`systemPromptHash`, `mcpServerUrl`, `skillText`) and its extraction.
- The `queries[]` shape the harness passes through.
- The `civic:` namespace, the URN scheme, both vocabulary eras.
- `displayNameForSource`.
- produce-core's envelope assembly. Every new field lands in a PROV-O term or an extension block, and no top-level envelope field is added.
- No dependency changes.

### H. What the specification lists, and what it does not (the seat's second condition)

The specification names `civic:` terms and extension keys by example only, so this record adds none to it:
- §8.1.4 names one term, `civic:sourceId`, to describe per-source attribution, and none of the other fifteen the harness emits (`civic:toolName`, `civic:failed` and the rest appear nowhere in it).
- §8.1.1's `extensions` row and §8.1.6 introduce keys with "e.g." and "(`org.civicaitools.notebook`, `org.civicaitools.environment`, `org.<your-domain>.<your-extension>`)". `org.civicaitools.summary`, which the reference app emits, appears nowhere in it.

The three new terms are declared where every other term is, in `format/vocabulary.ts`, and the new block's key in `format/dathere.ts`.

## Considered and rejected

- **Putting every new field in `org.civicaitools.environment`, emitted for every profile.** The asserted date, the offered set and the components are needed in default-profile records too. Emitting the environment block outside datHere would put `modelVersion` and `host` into default-profile bytes and blur §8.7.1's profile requirement. The reference app's renderer also reads that block as the datHere environment.
- **New top-level envelope fields** (for example `assertedDate` beside `prompt`). This would change produce-core and the specification's §8.1.1 table, and the harness derives, while the core assembles (ADR-0021).
- **`toolDefinitions` as a packaging-time input only**, carried by the app from run to publish. A value read at publish time is publish-time state, which is #495's defect. The trace already travels from run to publish. The cost is accepted (Consequences: the tools array appears twice in an inline trace).
- **Keeping the Socrata fallback for untagged spans whose tool name does not resolve**, on the grounds that pre-source-tagging records were Socrata-only. That is the asserted-default class. The explicit `fallbackSourceId: 'socrata'` input covers reproduction of such a record without making it the default.
- **Server identity as the server's self-reported `serverInfo` (name, version at MCP `initialize`).** It is not under the operator's control, and the reference client does not read it today. It can fill a component's `version`. The per-call identity is the manifest's `id`, which joins to `components[]`.
- **Refusing a datHere publish when `temperature` is unknown** (ADR-0024 §A's required-field branch). Every datHere publish would fail, because none is sent. The specification's requirement is amended instead (§C).

## Consequences

- **Signed bytes move only where a field named here is passed, or where a call's source is not in the registry.**
  - A trace that tags only registered sources, or whose untagged spans resolve by name, yields 0.6.0's graph and `dataSources[]` byte for byte.
  - A datHere package built with none of the new inputs differs from 0.6.0's only in the two absent environment keys.
  - Measured on the goldens (before any code, and held by the suite since): `website-golden.json`'s derived graph moves in exactly one field, tool-4's `prov:wasAssociatedWith` (`mcp-server:socrata` to `mcp-server:euro%20stat`), and its `dataSources[]` do not move. `reference-golden.json`'s eight cases reproduce byte for byte when given their recorded `temperature: 0` and `toolDefinitions: []`. The frozen fixtures are never edited, and a test now pins each one's sha256: a move reaches them as a named lift with its node count asserted, as #205's did, and `span-carrying-golden.json`'s two recorded hashes are regenerated with a dated note.
- **A record signed by ≤0.6.0 whose trace tags a source the registry lacks** does not reproduce under 0.7.0. Its call was attributed to Socrata, and §A removes that branch with no opt-out. The reference app tags an unresolvable tool `unknown`, so published records with such a call are the ones affected. A read-only census of the public records, listing each such call by record, is run for the merge gate's evidence, with an instrument kept outside this repository; any lifecycle action on an affected record, and any census of non-public records, is the owner's later decision. An already-signed record is never edited.
- **Untagged spans now resolve by name in the graph**, as they already did in `dataSources[]`. A pre-tagging record whose untagged span names a non-Socrata tool moves to that tool's source. Such records were Socrata-only when written.
- **The civic default resolver reads the eleven bare names only.** After R2's renaming, the reference app tags every span, so attribution does not depend on the resolver. A span missing for a call (counts diverging) with an aliased name then resolves to `unknown` and mints no `dataSources[]` entry.
- **An inline trace carries the offered tools twice**: once as `analysis.tool_definitions`, once in the environment block. Spec §8.7.1 already allows `toolDefinitions` as a BlobRef when large.
- **The specification's §8.7.1 requirement 3 is amended** (§C), in its own commit, as v0.1.11. The website's record detail page already renders `temperature` only when present (website `evidence/[slug]/page.tsx:561` at `d1919a8`).
- **The reference app writes:**
  - five root-span attributes: `analysis.asserted_date`, `analysis.mcp_servers`, `analysis.tool_definitions`, `analysis.sources_offered` and `analysis.components`;
  - three tool-span attributes: `tool.upstream_name`, `mcp.alias` and `mcp.server.id`.

  It calls `extractRunAttributes` and `withRunServerAddresses` (R2 W3 and W4).

## References

- [civic-ai-tools-website#599](https://github.com/npstorey/civic-ai-tools-website/issues/599): the R2 anchor, its G0 record and G0 close.
- [civic-ai-tools#240](https://github.com/npstorey/civic-ai-tools/issues/240), [#246](https://github.com/npstorey/civic-ai-tools/issues/246), [#256](https://github.com/npstorey/civic-ai-tools/issues/256); [civic-ai-tools-website#475](https://github.com/npstorey/civic-ai-tools-website/issues/475), [#495](https://github.com/npstorey/civic-ai-tools-website/issues/495).
- [ADR-0024](0024-evidence-path-configuration.md): absent-or-error, never defaulted.
- ADR-0032: tool naming across sources, written by R2's router phase (H1) and landing beside this record.
- Specification §8.1.6 (extensions), §8.1.8 (`queries[]`), §8.7.1 (datHere requirements), Appendix J (vocabulary).
- [Q65](../architecture/open-questions.md#q65--build-composition-as-a-publishable-artifact-what-is-a-harness-at-the-experience-layer): per-source guidance provenance.

## Amendment — 2026-10-18: two reasons and the flows-statement reference (ruling D2 = A)

Ruled by the owner on 2026-10-17 at gate G0 of sprint R6, anchor [civic-ai-tools-website#632](https://github.com/npstorey/civic-ai-tools-website/issues/632): ruling D2 = A. Written by the sprint's harness phase (H2) and landing in its PR, with `@typedstandards/civic-typed-harness` 0.9.0 as planned. It amends §E in two places and changes nothing else in this record. As §H found, the specification lists none of these fields, so no specification text moves.

**The reasons.** `sourcesOffered[].reason` gains two values, after the four of §E in §E's order: `'configured' | 'not-configured' | 'selected' | 'not-selected' | 'reader-off' | 'not-consented'`. A reason outside the six is refused (`RecordFieldError`).
- `reader-off`: the source was configured, and the reader turned it off.
- `not-consented`: the source was configured, and the reader has given no consent for it (the reader's state for it is Ask first, or no consent is in force).

A source was offered exactly when its reason is `configured` or `selected`, as §E states; neither new reason is an offered one. The two reasons are the reader's states, which the consuming app maps from its consent store. The router's own `not-selected` stays what the router emits.

**The flows statement.** The composition block gains a fourth field, its last key:

| Field | Type | Read from | When absent |
|---|---|---|---|
| `flowsStatement` | `{ url: string; hash: string; date: string }`, keys in that order: the address the instance serves its flows statement at, the statement's version as a lowercase hex SHA-256, and the statement's `YYYY-MM-DD` date | input `flowsStatement`; root-span attribute **`analysis.flows_statement`** (JSON text of one object) | key omitted |

- **`url`'s form.** An absolute URL that the WHATWG `URL` parser accepts, written with its scheme and `//`, whose scheme is `https:` or `http:`, with no user name or password and no whitespace or control character. `http:` is accepted because a local instance serves its statement from `http://localhost`, and no measured reason requires `https:` only: the record states the address as passed and fetches nothing. Anything else is refused.
- `hash` is refused unless it is lowercase hex SHA-256, the form of `components[].guidanceHash`. `date` is refused unless it is a real calendar date, the check `assertedDate` takes.
- An object that is not exactly the three fields is refused, an extra key included: the record carries the reference and nothing else.
- **The extractor** reads `analysis.flows_statement` as JSON text of one object whose fields are exactly `url`, `hash` and `date`, each a string. It refuses with `RunAttributeError` text that is not JSON, a JSON value that is not an object (an array, `null`, a string), a missing field, a field that is not a string, and an extra field. It checks that shape only; the three forms above are checked by the derivation.

**Key placement.** `flowsStatement` is the block's last key, after `components`, so a block built without it has the same bytes as before this amendment, and a block built with it keeps the three earlier keys where they were. Measured at hub `794fe5b`, with produce-core 0.9.0 and verify-core 0.14.0: a v0.1 envelope's hash is the SHA-256 of its RFC 8785 JCS canonicalization (verify-core `computeEnvelopeHash`), and JCS sorts object keys, so on that chain the envelope hash does not depend on the order. Three things do depend on insertion order: a pre-v0.1 envelope's hash, which is the SHA-256 of its `JSON.stringify`; the package as stored and served, which is serialized in insertion order; and the derivation's output, which the tests pin with `JSON.stringify`. The `dathere-ag-jupyter/v1` content hash covers the notebook alone, and the composition block does not enter it.

**By reference only.** The record refers to the flows statement by address, hash and date, and never carries its content (ADR-0036 §D). The recipients, what each receives and the postures their holders state are in the statement, not in signed bytes, so a record can state where its question went without attesting other parties' practices.

**Bytes.** Signed bytes move only on a new record that passes a new reason or a `flowsStatement`. A record packaged without them has the same bytes, and the golden fixtures do not move.

## Amendment 2 — 2026-10-19: routing, the definition hash and the load span (rulings D3 = A and D5 = B)

Ruled by the owner on 2026-10-19 at gate G0 of sprint R8, anchor [civic-ai-tools-website#644](https://github.com/npstorey/civic-ai-tools-website/issues/644): ruling D3 = A (the router package owns the directory and the `load_source` tool, the website owns the loop's load step, and the harness owns what a record states) and ruling D5 = B (every composition yields a harness definition, and a record of an in-loop run states its hash). Written by the sprint's harness phase (H2) and landing in its PR, with `@typedstandards/civic-typed-harness` 0.10.0 as planned. It amends §E with two fields and adds the load span below; nothing else in this record changes. As §H found, the specification lists none of these fields or terms, so no specification text moves.

**Two fields.** The composition block gains two keys after `flowsStatement`, in this order, each emitted only when passed:

| Field | Type | Read from | When absent |
|---|---|---|---|
| `routing` | `{ method: 'all-sources' \| 'picker' \| 'in-loop'; version: string }`, keys in that order: how the run's sources were chosen, and the version of the router that chose them | input `routing`; root-span attribute **`analysis.routing`** (JSON text of one object) | key omitted |
| `definitionHash` | string, the lowercase hex SHA-256 of the run's harness definition, as the router computed it ([ADR-0037](0037-the-first-step-tool.md)) | input `definitionHash`; root-span attribute **`analysis.definition_hash`** (plain text) | key omitted |

- **The methods** (`ROUTING_METHODS`, design §5's three values): `all-sources`, every configured source offered from the first request; `picker`, a set chosen before the run; `in-loop`, the model loaded sources during the run through the router's directory. The derivation accepts `picker`, and nothing in this sprint emits it: whether a run under all-sources routing with a reader's panel selection is `all-sources` or `picker` is left unrecorded, so its bytes do not move.
- **Refusals** (`RecordFieldError`, naming the field). `routing` is refused when it is `null` or not an object (an array, a string, JSON text), when it carries a key besides `method` and `version`, when `method` is not one of the three, and when `version` is not a non-empty string. `definitionHash` is refused when it is `null` or not a lowercase hex SHA-256, the form of `components[].guidanceHash`.
- **The input type.** `RoutingInput.method` is typed `string`, as `SourceOfferedInput.reason` is, so the extractor's output passes to the derivation by name; `RoutingMethod` names the three values for a caller that builds the object itself.
- **The harness computes no hash.** The definition's hash arrives as a value (D5 = B): the router computes it over its canonical JSON, and the harness checks its form and states it.
- **The extractor** reads `analysis.routing` as JSON text of one object whose fields are exactly `method` and `version`, each a string, and refuses with `RunAttributeError` text that is not JSON, a JSON value that is not an object, a missing field, a field that is not a string, and an extra field. It reads `analysis.definition_hash` as a plain string, as `analysis.asserted_date` is read. It checks those shapes only; the method set and the hash form are checked by the derivation.

**Key placement.** Each key follows the ones before it, so a block built without them has the same bytes as before this amendment, and a block built with them keeps every earlier key where it was. The amendment of 2026-10-18 says which hashes depend on insertion order.

**The load span.** A `load_source` call is recorded as a tool span like any other (`mcp_tool_call`), with `tool.operation_type` `load_source` and one outcome attribute, `tool.load_outcome`. The instance's own loop handles the call, and no source answers it. So:
- the provenance graph mints no `mcp-server:` agent for it: it is not among the sources in the trace, even when it carries an `mcp.source` tag;
- it mints no data-response entity for it, even when the span carries `tool.response_hash`, and `buildDataSources` mints no `dataSources[]` entry for it, skipping the call **in place**: calls are paired to spans by index (`capture/data-sources.ts`), so a load call keeps its position and the calls after it keep their own spans;
- its tool-call activity is associated with the **platform agent** (`config.platformAgent`, the instance that publishes the record), states no `civic:sourceId`, and states the outcome under `civic:loadOutcome`, as its last key;
- its query entity, its description, and `civic:sourceAlias`, `civic:upstreamToolName` and `civic:serverId` when the span carries the attributes, are as for any tool span;
- `tool.load_outcome` must be one of `loaded`, `declined`, `no-answer`, `unavailable` and `not-offered`; a load span with no outcome, or another value, is refused with `LoadSpanError` when the graph is built, so a graph never states a load without saying how it ended.

A span with any other operation type is unchanged.

**Two readings, and why.** The anchor says the load's activity "is associated with the software agent", and that the harness mints "no access entry" for it.
- *The software agent is the platform agent.* Every agent in the graph is a `prov:SoftwareAgent`: the model, one per source, and the platform. No source handled the load, and the model asked for it (its inference is the query entity's `prov:wasGeneratedBy`, as for any call); the loop that answered it is the instance's, which the platform agent names. Associating it with a source's agent would state a contact that did not happen, and a source agent minted for it is exactly the `unknown` agent this amendment removes.
- *No access entry means no `dataSources[]` entry and no data-response entity.* Both state that a source was reached and returned data. A load reached none, even if a producer hashes the one-line result onto the span.

**The outcome term.** `civic:loadOutcome` (`CIVIC_TERM_LOAD_OUTCOME`), declared in `format/vocabulary.ts` with its five values (`LOAD_OUTCOMES`): `loaded`, the source's guidance and tools were added for the next request; `declined`, the reader did not allow the source for this run; `no-answer`, no decision arrived in time; `unavailable`, the instance could not offer the source for a reason known without contacting it; `not-offered`, the alias named no source of the directory set, so nothing was loaded and the reader was not asked. The fifth is the owner's amendment of D4, 2026-10-19: the load step refuses an alias outside the directory set, and the record states that refusal as what it was, mirroring the reference app's `not_offered` refusal kind for a call to a source the run did not offer. `unavailable` was not used for it, because a consumer reads `unavailable` as a source that could not be reached, which would state a failure that did not happen. It is named as `civic:failureKind` is, for the call outcome it labels. Like every term, it is era-independent: a graph built under the prior-era vocabulary carries the same key under that era's namespace. It reaches the capture builder as a parameter, with the outcome set, as every other term does (the seam of civic-ai-tools#244 P2: `capture/` imports nothing from `format/`).

**Bytes.** Signed bytes move only on a new record that passes `routing` or `definitionHash`, or whose trace carries a load span. A record packaged without them has the same bytes: the three existing golden fixtures do not move, and the two pinned ones keep their sha256. One new golden, `in-loop-golden.json`, holds a record of an in-loop run byte for byte.

## Note — 2026-11-02: two outcome definitions corrected (ruling G0-4 = A)

Ruled by the owner on 2026-11-02 at gate G0 of sprint R11, anchor [civic-ai-tools#294](https://github.com/npstorey/civic-ai-tools/issues/294) (G0-4 (iii)), and written by its phase P1 with the bundle's revision 2 ([ADR-0038](0038-civicaitools-v1-producer-profile-subtype.md), amendment of 2026-11-02). It corrects two definitions in amendment 2's "The outcome term" and changes nothing else in this record: the five values, their order, the refusals and every record byte stay as they are.

Amendment 2 defines `declined` as "the reader did not allow the source for this run" and `no-answer` as "no decision arrived in time". Each names one of the two cases the reference host writes the value for (website `4777b79`):

- **`declined`**: the source needed the reader's permission for this run and was not used, because the reader answered Not now to a held pause (`src/lib/mcp/routing-mode.ts:312`) or the producer held no pause in which to ask (`:301`). The second case reaches no published record today, since every path that writes a record's trace holds a pause while the consent gate is enforced; the code permits it.
- **`no-answer`**: no decision arrived, because the reader did not answer in time or could not be asked: `src/lib/sources/decision.ts:243-250` (`notHeld`) returns it when no pause can be held, with no question put.

A record does not hold whether a question was put to the reader, so a consumer reads neither value as one. The same reading applies to the two reasons of the amendment of 2026-10-18: where it calls `reader-off` and `not-consented` "the reader's states, which the consuming app maps from its consent store", the bundle reads each as that state's effect on one run, not the stored state (`bundle.json`'s never-carried entry `consent.perSourceStates`, ruling W2 = C of 2026-11-02). The harness's `LoadOutcome` comment (`format/vocabulary.ts`) states the corrected definitions from its next release.

## Amendment 3 — 2026-11-07: the inventory considered, the pack's credit, and whether a question was put (rulings D4 = A, D5 = D and G0-8 = A)

Ruled by the owner on 2026-11-02 on the sources-at-scale design (planning-side): D4 = A (a pack is credited as a component beside its base) and D5 = D (`considered` is added to the `civicaitools-v1` record as a new field with an absence rule); and on 2026-11-06 at gate G0 of sprint S2, anchor [civic-ai-tools#309](https://github.com/npstorey/civic-ai-tools/issues/309): G0-8 = A (`tool.load_asked` in the same harness release, carried into the graph as `civic:loadAsked`) and G0-2 = A (the guidance bundle's revision 3 states the new entries, [ADR-0038](0038-civicaitools-v1-producer-profile-subtype.md)). Written by sprint S2-A's phase P1 and landing in its PR, with `@typedstandards/civic-typed-harness` 0.12.0 as planned. It amends §E with one field and adds two graph terms with their span attributes; nothing else in this record changes. As §H found, the specification lists none of these fields or terms, so no normative specification text moves.

**One field.** The composition block gains one key after `definitionHash`, emitted only when passed:

| Field | Type | Read from | When absent |
|---|---|---|---|
| `considered` | `{ inventory: { id: string; version: string; hash: string }; total: number; listed: number; rule: string; ruleVersion: string }`, keys in that order: the source inventory the run was routed against, by reference, the number of its entries, the number of them the model was shown, and the rule and rule version that chose them | input `considered`; root-span attribute **`analysis.considered`** (JSON text of one object) | key omitted |

- **The inventory, by reference.** `id` is the inventory's id (`civic` for the hub's `inventory/civic-inventory.json`). `version` is the inventory's own version in build-metadata form, `<YYYY-MM-DD>.<n>+<hash12>`, the form of [ADR-0036](0036-source-hosting-variants-and-logging-posture.md) §H's `version+commit12`, its twelve characters after the `+` being the first twelve of `hash`. `hash` is the lowercase hex SHA-256 of the router's canonical JSON of the parsed inventory file, not of its bytes, which the file's `.sha256` sibling states and the router's `CIVIC_INVENTORY.hash` names. A reader resolves a cited inventory at the hub tag `civic-inventory/<YYYY-MM-DD>.<n>` (the version before the `+`) and checks the hash there. The record carries the reference and never the inventory, as `flowsStatement` carries its statement's.
- **The counts.** `total` is the number of entries in that inventory and `listed` the number the model was shown, each a non-negative integer, `listed` at most `total`.
- **The rule.** `rule` is an open string naming how the shown entries were chosen, so a later producer adds a value without a new key; `ruleVersion` is that rule's version. The one value defined here is `directory-set`, version `1`: the sources configured on the instance, less any the reader turned off (website `src/lib/mcp/routing-mode.ts:92-106` at `473f3a7`, `directorySet`).
- **Refusals** (`RecordFieldError('considered', …)`). `considered` is refused when it is `null` or not an object, when it carries a key besides the five, when `inventory` is not an object or carries a key besides `id`, `version` and `hash`, when `id` is not a non-empty string, when `hash` is not a lowercase hex SHA-256, when `version` is not `<YYYY-MM-DD>.<n>+<hash12>` with a calendar date, a counter and twelve lowercase hex characters, when those twelve are not the first twelve of `hash`, when `total` or `listed` is not a non-negative integer (a string, a fraction and a negative number included), when `listed` is more than `total`, and when `rule` or `ruleVersion` is not a non-empty string.
- **The extractor** reads `analysis.considered` as JSON text of one object whose keys are exactly the five, with `inventory` one object of exactly the strings `id`, `version` and `hash`, `total` and `listed` JSON numbers, and `rule` and `ruleVersion` strings. It refuses with `RunAttributeError` text that is not JSON, a JSON value that is not an object, a missing or extra key at either level, and a value of another JSON type. It checks that shape only; the forms and the counts' rule above are checked by the derivation.
- **The harness reads no inventory and computes no hash.** It checks the forms above and states the object.

**The pack's credit.** A pack (an inventory entry whose calls go to a base server with fixed arguments) is one `components[]` entry of its own, in manifest order like any offered source: `id` the pack's id, `version` `<version>+<hash12>`, the pack's own version and the first twelve hex characters of the hash its inventory entry states (hash), whose coverage is the inventory schema's definition, not this bundle's. Its base's entry is present whenever the pack's is, because the base's server answers the pack's calls. No key and no refusal is added: `components[]`'s form already admits such an entry.

**Two terms.** Each is declared in `format/vocabulary.ts` and reaches the capture builder as a parameter, as every other term does (the seam of civic-ai-tools#244 P2). `ProvenanceTerms` names them as optional members, so a term table written before 0.12.0 still type-checks; given no name for a term the builder emits no key for it, and the civic layer passes both.
- **`civic:packId`** (`CIVIC_TERM_PACK_ID`), from the span attribute **`mcp.pack_id`**, a string written beside `mcp.source` only when a pack's filter shaped the call: the pack's inventory id, verbatim. It is stated on the call's tool-call activity, after `civic:serverId`, whenever the span carries a non-empty value. A pack's call goes to its base's server, so the same activity's `civic:serverId`, `civic:sourceId` and source agent are the base's; the graph mints no agent for the pack.
- **`civic:loadAsked`** (`CIVIC_TERM_LOAD_ASKED`), from the span attribute **`tool.load_asked`**, an OpenTelemetry boolean on a load span: `true` when the producer put a question to the person running the question about this load's source, "on this load or on the earlier load of the same source whose decision this one reuses"; `false` when it put none. A producer that cannot tell whether a question was put omits the attribute. Both values are stated, because the producer stated them; absent reads as not recorded, never as `false`. A repeat load of a source in the same run states the first load's value, since it reuses that load's decision and puts no new question. The value comes from the producer's pause, not from `tool.load_outcome`: `no-answer` is written both after a question that got no answer in time and when no question could be put (website `src/lib/sources/decision.ts:243-284` and `src/lib/mcp/routing-mode.ts:300-313` at `71460c3`). It is stated on the load's tool-call activity, after `civic:loadOutcome`, as its last key, and on no other node; the attribute is not read on a span that is not a load. A load span whose `tool.load_asked` is present and not a boolean (the string `"true"` included) is refused with `LoadSpanError` (its `attribute` `tool.load_asked`) when the graph is built: read as a boolean it could state a question that was not put, and read as absent it would drop a fact the producer stated. The note of 2026-11-02 above says a record does not hold whether a question was put to the reader; that note stands as written, and a record carrying `tool.load_asked` does state whether a question was put.

**Key placement.** `considered` follows `definitionHash`; `civic:packId` follows `civic:serverId`; `civic:loadAsked` follows `civic:loadOutcome`. Each is emitted only when passed or carried, so a block or an activity built without it has the same bytes as before this amendment, and one built with it keeps every earlier key where it was. The amendment of 2026-10-18 says which hashes depend on insertion order.

**Bytes.** Signed bytes move only on a new record that passes `considered`, or whose trace carries `mcp.pack_id` or `tool.load_asked`. A record packaged without them has the same bytes: the existing golden fixtures do not move, and the two pinned ones keep their sha256. One new golden, `considered-golden.json`, holds a record of an in-loop run with all three byte for byte, against a test inventory.

## Amendment 4 — 2026-11-12: what a remote server reported itself as (rulings C3 = B and C4 = A)

Ruled by the owner on 2026-11-11 on the route-identity design (planning-side), recorded at [civic-ai-tools#309 comment 6799683557](https://github.com/npstorey/civic-ai-tools/issues/309#issuecomment-6799683557): C3 = B (a remote server's component gains `reportedName` and `reportedVersion`, written only from a live read) and C4 = A (every remote server's component states them, whenever the site read it, not a pack's base alone). Written by sprint S2-C's phase P2, anchor [civic-ai-tools#317](https://github.com/npstorey/civic-ai-tools/issues/317), and landing in its PR, with `@typedstandards/civic-typed-harness` 0.13.0 as planned. It amends §E's `components` with two optional keys; nothing else in this record changes. As §H found, the specification lists no composition key, so no specification text moves.

**Two keys.** A `components[]` entry gains two keys after `guidanceOrigin`, in this order, each emitted only when passed:

| Key | Type | Read from | When absent |
|---|---|---|---|
| `reportedName` | string, non-empty: the `serverInfo.name` the server stated to this producer | input `components[].reportedName`; root-span attribute **`analysis.components`** (each entry's `reportedName`) | key omitted |
| `reportedVersion` | string, non-empty: the `serverInfo.version` the server stated to this producer | input `components[].reportedVersion`; root-span attribute **`analysis.components`** (each entry's `reportedVersion`) | key omitted |

- **What they state.** What the server said it was, as this producer read it: the MCP `serverInfo` of the server's `initialize` result for a server of the older protocol era, or of its `server/discover` result (`_meta['io.modelcontextprotocol/serverInfo']`) for the newer. Each is written only from that read, never copied from a pin, from the manifest or from `version`. Each is absent when the producer held no report from the server when it wrote the entry, or the server stated none. The read need not be one made for the run: the reference client keeps a server's state for the life of its process (website `src/lib/mcp/client.ts:136` in S2-B's tree 7b), so a report may come from a read made for an earlier run. The two are independent: an entry may state one without the other, and the harness does not pair them.
- **Which entries.** A remote server's entry, every one whose report the producer read (C4 = A), not only a pack's base. A pack's entry names an inventory entry, not a server, and carries neither key: its base's entry states the report. The composing package's entry carries neither. A packaged source (an npm-package variant) states the version it runs in `version`, from its pin; a report for it is not proposed here. The harness cannot tell these entries apart and does not try: it states what is passed, and which entries carry the keys is the producer's rule.
- **`version` is unchanged.** §E's `version` keeps its meaning. A remote server's own report goes in the two new keys, never in `version`; the reference host writes no `version` on a remote server's entry (website `src/lib/mcp/socrata-skill.ts:528` at `f0c1eca`, `:578` in S2-B's tree 7b, `2ab8b6c0…`). So a record can show a report that disagrees with the `id`, as a plain statement of what the server said; nothing in the record checks it against the `id`.
- **Not identity.** "Considered and rejected" keeps its rejection of `serverInfo` as a server's identity: the per-call identity is still the manifest's `id`, which joins to `components[]`. That entry also said the reference client did not read `serverInfo`; the client is to read it in sprint S2-B's website phase (anchor [civic-ai-tools#309](https://github.com/npstorey/civic-ai-tools/issues/309)), and these keys record the read as an observation beside the identity.
- **Outside the definition hash.** The router's harness definition reads a component's `id`, `version` and `guidanceHash` only (`packages/civic-typed-router/src/core/definition.ts:32-33`, `:40-57` at `ead9b07`; [ADR-0037](0037-the-first-step-tool.md) §E), so the two keys do not move `definitionHash`: the definition states what was composed, and the report is an observation of the run.
- **The pin check is not stated here.** When a pack's inventory entry states `basePins`, the reference producer compares the base's report and its tool schemas with them before it sends the pack's calls ([ADR-0039](0039-route-identity-conventions.md)). The keys state the read the comparison used, not the comparison's result: a call the producer did not send for a difference is a rejected call with its own failure label, as any other is.
- **Refusals.** The derivation refuses a key that is given and is not a non-empty string, the empty string included, with `RecordFieldError('components', …)`, naming the entry and the key. The extractor refuses an `analysis.components` entry whose `reportedName` or `reportedVersion` is present and not a string with `RunAttributeError`; it checks that shape only, and the derivation checks the form.

**Key placement.** The two keys follow `guidanceOrigin`, so an entry built without them has the same bytes as before this amendment, and one built with them keeps every earlier key where it was. The amendment of 2026-10-18 says which hashes depend on insertion order.

**Bytes.** Signed bytes move only on a new record whose components pass either key. A record packaged without them has the same bytes: the existing golden fixtures do not move, and the two pinned ones keep their sha256. One new golden, `reported-keys-golden.json`, holds a record of an all-sources run whose base server's entry states both keys byte for byte.

## Amendment 5 — 2026-11-13: the search span, the routing configuration, and a picked run (rulings G0-4 = A and G0-5 = A)

Ruled by the owner on 2026-11-12 at gate G0 of sprint S3, anchor [civic-ai-tools#318](https://github.com/npstorey/civic-ai-tools/issues/318): G0-4 = A (no search on a run whose sources the reader picked, and the record says the reader chose the list, `reader-picked`) and G0-5 = A (the full record of a search and of a picked run: a harness release, a guidance-bundle revision and a verifier patch). Written by sprint S3-A's phase P2 and landing in its PR, with `@typedstandards/civic-typed-harness` 0.14.0 as planned. It reads one more operation type apart, as amendment 2 reads `load_source`, with three span attributes and three graph terms; amends §E with one field; and names a second value of `considered.rule`. The program seat's rulings on the phase's questions shaped it (hub #318 comments 6842901380, Q6; 6843106565, D1 to D3; 6853075521, ASK 1), under one rule: a record states only what happened. Nothing else in this record changes. As §H found, the specification lists none of these fields or terms, so no normative specification text moves.

**The search span.** A `find_source` call (the router's search over the source inventory, offered beside `load_source`) is recorded as a tool span like any other (`mcp_tool_call`), with `tool.operation_type` `find_source` and three attributes:

| Span attribute | Value | What it states |
|---|---|---|
| `tool.search_outcome` | a string (`stringValue`): `searched` or `limit-reached` | `searched`: the instance ran the search the model asked for; `limit-reached`: the instance had already run the searches a run may make, so it answered the call with its limit text and ran no search |
| `tool.search_query` | a string (`stringValue`) | the query, as the model sent it, on either outcome |
| `tool.search_hits` | a string (`stringValue`): JSON text of an array of non-empty strings, no id twice, for example `["notices","socrata"]`; on outcome `searched` only | the sources the search returned, by `sourceId` (the manifest's id, as `sourcesOffered[].sourceId` names a source), in rank order, best first; `[]` when a search that ran returned none |

The instance's own loop answers the call itself, and no source sees it. So the harness reads it as amendment 2 reads a load span:
- the provenance graph mints no `mcp-server:` agent for it, even when it carries an `mcp.source` tag;
- it mints no data-response entity for it, even when the span carries `tool.response_hash`, and `buildDataSources` mints no `dataSources[]` entry for it, skipping the call **in place**, so the calls after it keep their own spans;
- its tool-call activity is associated with the **platform agent** and states no `civic:sourceId`;
- its query entity and its description are as for any tool span;
- it carries none of the six attributes that would state a failure or a participant: `error: true`, `mcp.source`, `mcp.server.id`, `mcp.alias`, `mcp.pack_id` and `tool.upstream_name` (refused below), so its activity states no `civic:failed`, `civic:failureKind`, `civic:sourceAlias`, `civic:serverId`, `civic:upstreamToolName` or `civic:packId`. No source, server, alias or pack took part in the call, and it was not sent under a wire name.

Before this amendment the harness resolved such a span as a source's call: its `mcp.source` tag, else the resolver over its tool name, else the fallback (`capture/provenance.ts:322-327`, `civic/provenance.ts:180` at `e8893172`). Measured at `e8893172`, an untagged search mints the agent `urn:civic-record:mcp-server:unknown` ("unknown MCP Server") and an activity associated with it that states `civic:sourceId` `unknown`, a statement that a source answered a call no source saw; a search tagged with an aggregate source mints that source's `dataSources[]` entry.

**Three terms.** Each is declared in `format/vocabulary.ts` and reaches the capture builder as a parameter, as every other term does (the seam of civic-ai-tools#244 P2). `ProvenanceTerms` names them as optional members, so a term table written before 0.14.0 still type-checks; given no name for a term the builder emits no key for it, and the civic layer passes all three.
- **`civic:searchOutcome`** (`CIVIC_TERM_SEARCH_OUTCOME`): `searched` or `limit-reached` (`SEARCH_OUTCOMES`), verbatim from `tool.search_outcome`, on every search span's activity.
- **`civic:searchQuery`** (`CIVIC_TERM_SEARCH_QUERY`): the query, verbatim from `tool.search_query`, on every search span's activity.
- **`civic:searchHits`** (`CIVIC_TERM_SEARCH_HITS`): the hits, a JSON array of distinct non-empty strings in the order of `tool.search_hits`, which is rank order, on the activity of a search span whose outcome is `searched` only; `[]` is stated, because the producer stated that a search ran and returned none. On outcome `limit-reached` no search ran, so the activity states no hits, and `[]` has one meaning.

They are stated on the search span's tool-call activity, after every earlier key, in this order: `civic:searchOutcome`, `civic:searchQuery`, then `civic:searchHits` when the outcome is `searched`; and on no other node. The hits' order is held by the record's JSON: the graph's `@context` declares no `@list` container, so a JSON-LD processor that expands the graph reads the hits as a set. A host reads the record's JSON.

**Refusals** (`SearchSpanError`, exported, naming the span and the attribute). When the graph is built, before any node, a search span is refused when:
- `tool.search_outcome` is absent, is not a string, or is neither `searched` nor `limit-reached`;
- `tool.search_query` is absent or is not a string (a value written in another OTel shape, or with none), on either outcome;
- on outcome `searched`, `tool.search_hits` is absent, is not a string, is not JSON text, is not a JSON array, or holds an entry that is not a string, an empty string or an id named a second time;
- on outcome `limit-reached`, `tool.search_hits` is present, `[]` included: no search ran, so nothing was returned;
- it carries `error` as the boolean `true`, or `mcp.source`, `mcp.server.id`, `mcp.alias`, `mcp.pack_id` or `tool.upstream_name`, in any value: each would state a failure, a source, a server, an alias, a pack or a wire name for a call none of them took part in.

Read as absent, any of these would let a graph state a `find_source` call without saying whether a search ran, what was asked or what was returned, or say what did not happen. An empty hits array on outcome `searched` is not refused, and neither is an empty query: both are what the producer stated. `error: false` is not refused; the graph states no failure for it, as for any span. The dataSources walk does not check the attributes, as it does not check a load's outcome.

**What the record does not hold.** Which of the hits the run could then load, and in which order the next request listed them, are not stated by the search span: a hit that was loaded is an ordinary load span, by its alias. `considered` holds counts and names no listed source; recording the listed ids belongs to the change that first offers a search on a route (anchor criterion B6). The search's method and version are stated once per run, in `routingConfiguration.search`, not on the span. The harness does not check that a `limit-reached` call follows the searches that reached the limit.

**One field.** The composition block gains one key after `considered`, emitted only when passed:

| Field | Type | Read from | When absent |
|---|---|---|---|
| `routingConfiguration` | `{ rule: { id: string; version: string }; cap: string; search: 'none' \| { method: string; version: string }; inventory: { id: string; version: string; hash: string }; hash: string }`, keys in that order: the routing configuration the run was routed under, and its hash | input `routingConfiguration`; root-span attribute **`analysis.routing_configuration`** (JSON text of one object) | key omitted: not recorded |

- **The attribute's exact JSON text** is one object of five members. The first four are the router's routing configuration, key for key as the router builds it (sprint S1's benchmark built the same object, `benchmark/runner/session.mjs:196-203`; the router builds it with `routingConfiguration`, `packages/civic-typed-router/src/core/routing-configuration.ts:101-118`, published in `@typedstandards/civic-typed-router` 0.10.0); the fifth is its hash. S1's configuration `baseline-7`, as its run recorded it (`benchmark/runs/2026-11-05/2026-11-05-run-191511/meta.json`), is this text:

  `{"rule":{"id":"production-configuration","version":"1"},"cap":"none","search":"none","inventory":{"id":"civic-7","version":"2026-11-02.1","hash":"1a73fdd7ad383582fcc88051dabea88f25f96cdbe579054e9b2d0cebfb467882"},"hash":"21119bea6cf14fb9607a0514ff73f7b9a6f2af0a35ec794b279e3d376da510c4"}`

  and with a search, `"search":{"method":"bm25","version":"1"}` in place of `"search":"none"`. The record states the members in that order whatever order the attribute wrote them in.
- **The members.** `rule` names the rule that chose the sources the model was first shown, and its version, each a non-empty string. `cap` is `'none'`, nothing was cut to a cap, or the cap, a positive whole number written in decimal digits with no leading zero (`/^[1-9][0-9]*$/`; `0` and `025` are not caps), the form the router's `routingConfiguration` also checks. `search` is `'none'`, the run offered no search, or `{ method, version }`, the search method and its version, each a non-empty string. `inventory` names the source inventory the configuration was built over: `id` and `version` non-empty strings, `hash` a lowercase hex SHA-256. This amendment does not fix the inventory version's form: S1's benchmark inventories state `<YYYY-MM-DD>.<n>` with no build metadata, where `considered.inventory.version` states `<YYYY-MM-DD>.<n>+<hash12>`; the harness does not compare the two blocks.
- **The hash** is the lowercase hex SHA-256 of the router's canonical JSON (`canonicalJson`: RFC 8785 restricted to strings, arrays and plain objects, members in the order of their names' UTF-16 code units, no whitespace) of the object of the first four members. Changing any member moves it.
- **The harness recomputes the hash.** Every value it covers is in the record, unlike `definitionHash`, whose definition is not (amendment 2), so a hash that is not theirs would state a configuration the run was not routed under. The derivation computes the same canonical text for a value of strings and plain objects with its own code, since the harness does not depend on the router, and its tests hold that text to the sixteen hashes S1's run recorded.
- **The extractor** reads `analysis.routing_configuration` as JSON text of one object whose members are exactly `rule`, `cap`, `search`, `inventory` and `hash`; `rule` one object of exactly the strings `id` and `version`; `cap` a string; `search` a string or one object of exactly the strings `method` and `version`; `inventory` one object of exactly the strings `id`, `version` and `hash`; `hash` a string. It refuses with `RunAttributeError` an attribute that is present and carries no text, text that is not JSON, a JSON value that is not an object, and a missing, extra or non-string member at either level. It checks that shape only.
- **Refusals** (`RecordFieldError('routingConfiguration', …)`). The derivation refuses a value that is not an object; a missing or extra member at either level; a `rule` `id` or `version`, a `search` `method` or `version`, or an `inventory` `id` or `version` that is not a non-empty string; a `cap` that is neither `'none'` nor a positive whole number in decimal digits with no leading zero (`'0'`, `'025'`, `''` and `'2.5'` included); a `search` that is a string other than `'none'`; an `inventory.hash` or a `hash` that is not a lowercase hex SHA-256; and a `hash` that is not the SHA-256 of the four members.
- **Absent** reads as not recorded: never as cap `none`, never as search `none`.
- **Not `routing`.** `routing` (amendment 2) keeps `{ method, version }`, how the run's sources were chosen and the router's version; `routingConfiguration` is a key of its own.

**A second rule value: `reader-picked`, version `1`.** Amendment 3 defined `directory-set`, version `1`, and left `considered.rule` an open string. A producer may write `reader-picked`, version `1`: the sources the reader picked for this question, less any the site has not set up or the reader has turned off (G0-2 = A: picks travel with the question and can only narrow; the producer keeps the picks that are set up and not Off). `listed` is the number of picks that survived, and `total` the inventory's entry count, as for any rule. On such a run the routing configuration's `rule` is `{ id: 'reader-picked', version: '1' }` and its `search` is `'none'`, because a picked run offers no search (G0-4 = A). A picked run is an in-loop run: this producer writes `considered`, and so `reader-picked`, only on an in-loop run, beside `routing.method` `in-loop` (the anchor's G0-B7 = A); the reader's picks are told apart by the rule, never by the method `picker`, which amendment 2 defines and nothing emits. The harness enumerates no rule and adds no check for this value: it states `rule` and `ruleVersion` as passed, as it states `directory-set`. The two new goldens use a second name, `test-listed-subset` version `1`, for a run whose model was shown fewer sources than it could search; it is a test rule, not a value a producer writes.

**Key placement.** `routingConfiguration` follows `considered`; `civic:searchOutcome`, `civic:searchQuery` and, on outcome `searched`, `civic:searchHits` follow every earlier key of a search span's activity, in that order. Each is emitted only when passed or carried, so a block or an activity built without them has the same bytes as before this amendment, and one built with them keeps every earlier key where it was. The amendment of 2026-10-18 says which hashes depend on insertion order.

**Bytes.** Signed bytes move only on a new record whose trace carries a search span or `analysis.routing_configuration`, or whose input passes `routingConfiguration`. A record packaged without them has the same bytes: the existing golden fixtures do not move, and the two pinned ones keep their sha256. Two new goldens hold records byte for byte: `search-golden.json`, an in-loop run whose one search ran (`tool.search_outcome` `searched`) and whose model loaded a source the search returned, under the test rule; and `picked-golden.json`, an in-loop run whose sources the reader picked, under `reader-picked`.

## Amendment 6 — 2026-11-25: the present span (rulings G0-3 = A, S6 = A, S7 and K1 = A)

Ruled at gate G0 of sprint OF-1, anchor [civic-ai-tools-website#810](https://github.com/npstorey/civic-ai-tools-website/issues/810): G0-3 = A (in a run asked in an output format, the model only names which result to present and which labels; code builds everything drawn from that result's rows). The program seat ruled the step on the anchor: [comment 7144318902](https://github.com/npstorey/civic-ai-tools-website/issues/810#issuecomment-7144318902) (S3: the step's arguments are identifiers, each checked against the named result and its columns; S4: the producer's extension key is `org.civicaitools.output-format`) and [comment 7144910529](https://github.com/npstorey/civic-ai-tools-website/issues/810#issuecomment-7144910529) (S6 = A: the step is a third call the producer answers itself, read by the harness as a load and a search are read; S7: its name is `present_result`, its arguments `{ result, label }`, one step for every format, an unknown value refused). The owner then ruled K1 = A ([comment 7168860534](https://github.com/npstorey/civic-ai-tools-website/issues/810#issuecomment-7168860534)): the harness's reading of the step lands now, because the producer's step needs it, and the guidance bundle's entries for it wait for one later revision. Written by the sprint's phase OF1 and landing in its PR, with a release of `@typedstandards/civic-typed-harness` (0.16.0 as planned, cut by the owner). It reads one more operation type apart, as amendments 2 and 5 read `load_source` and `find_source`, with one span attribute and one graph term. Nothing else in this record changes. As §H found, the specification lists none of these attributes or terms, so no normative specification text moves.

**The present span.** In a run asked in an output format, the producer offers the model one more tool, `present_result`, which no router offers and no source implements. Its arguments are `{ result, label }`: `result` names a result of the run (as planned, the index of a call in the run) and `label` one of that result's columns, the one that labels each row; both are identifiers, and the producer checks each against the run's results before it presents anything (S3). The call is recorded as a tool span like any other (`mcp_tool_call`), with `tool.operation_type` `present_result`, its arguments in `tool.arguments` as every call's are, and one attribute:

| Span attribute | Value | What it states |
|---|---|---|
| `tool.present_outcome` | a string (`stringValue`): `accepted` or `refused` | `accepted`: the producer took the result and the label the call named; `refused`: a value the call named was not one the producer could check against the run's results, so it presented nothing for the call |

The outcome states how the call ended, not what was drawn. Whether a map (or any other form) was drawn, from how many rows, and why not, is the producer's extension's (below).

The producer's own loop answers the call itself, and no source sees it. So the harness reads it as amendment 2 reads a load span and amendment 5 a search span:
- the provenance graph mints no `mcp-server:` agent for it;
- it mints no data-response entity for it, even when the span carries `tool.response_hash`, and `buildDataSources` mints no `dataSources[]` entry for it, skipping the call **in place**, so the calls after it keep their own spans;
- its tool-call activity is associated with the **platform agent** and states no `civic:sourceId`;
- its query entity (the hash of its arguments, its tool name and its operation type) and its description are as for any tool span;
- it carries none of the six attributes that would state a failure or a participant: `error: true`, `mcp.source`, `mcp.server.id`, `mcp.alias`, `mcp.pack_id` and `tool.upstream_name` (refused below), so its activity states no `civic:failed`, `civic:failureKind`, `civic:sourceAlias`, `civic:serverId`, `civic:upstreamToolName` or `civic:packId`. A call refused for an unknown value is outcome `refused`, not a failure: no source received the call, so none failed it.

Before this amendment the harness resolved such a span as a source's call. Measured at hub `9ab745ac` (harness 0.15.0): a tool span counted as the producer's own step only when its `tool.operation_type` was `load_source` or `find_source` (`capture/load-span.ts:17-24`, `capture/search-span.ts:33-37`), and every other tool span was added to the sources in the trace (`capture/provenance.ts:380`), resolved by its `mcp.source` tag, else the resolver over its tool name, else the fallback (`:340-345`). So an untagged present step minted the agent `urn:civic-record:mcp-server:unknown` and an activity associated with it that stated `civic:sourceId` `unknown`, a statement, in signed bytes, that a data source took part in the producer's own step; a span carrying `tool.response_hash` minted a data-response entity; and a step tagged with an aggregate source minted that source's `dataSources[]` entry (`capture/data-sources.ts:203-264`).

**One term.** `civic:presentOutcome` (`CIVIC_TERM_PRESENT_OUTCOME`), declared in `format/vocabulary.ts` with its two values (`PRESENT_OUTCOMES`), verbatim from `tool.present_outcome`, on every present span's activity, after every earlier key, and on no other node. It reaches the capture builder as a parameter, as every other term does (the seam of civic-ai-tools#244 P2); `ProvenanceTerms` names it as an optional member, so a term table written before this release still type-checks, and given no name for it the builder emits no key.

**Refusals** (`PresentSpanError`, exported, naming the span and the attribute). When the graph is built, before any node, a present span is refused when:
- `tool.present_outcome` is absent, is not a string (a value written in another OTel shape, or with none), or is neither `accepted` nor `refused`;
- it carries `error` as the boolean `true`, or `mcp.source`, `mcp.server.id`, `mcp.alias`, `mcp.pack_id` or `tool.upstream_name`, in any value: each would state a failure, a source, a server, an alias, a pack or a wire name for a call none of them took part in.

Read as absent, any of these would let a graph state a `present_result` call without saying how it ended, or say what did not happen. `error: false` is not refused; the graph states no failure for it, as for any span. The dataSources walk does not check the attributes, as it does not check a load's outcome or a search's.

**What the harness does not check.** It does not check the arguments against the run's results: the results are not in the trace, and the check is the producer's step (S3). It does not check that a present span appears only in a run asked in an output format, nor how many there are. It writes nothing of what was presented.

**The producer's extension.** What a run in an output format asked for and produced is stated by the producer under its own extension key, `org.civicaitools.output-format` (S4): the format asked, `preset`; whether anything was drawn and, if not, why, `outcome`; the counts, `counts`; and what was drawn, `map`. The harness copies it through as it copies any caller's extension (`format/dathere.ts:820`), and checks none of it; the key is absent from a record of a run asked in Auto. The extension's members, the present span's attribute and this term come with the `ai-assisted-analysis/civicaitools-v1` guidance bundle's next revision ([ADR-0038](0038-civicaitools-v1-producer-profile-subtype.md) §2), together with the entries for a picture sent to another service (K1 = A). Until that revision the bundle has no entry for any of them.

**Key placement.** `civic:presentOutcome` follows every earlier key of a present span's activity; no other span carries it, so an activity built without it has the same bytes as before this amendment. The amendment of 2026-10-18 says which hashes depend on insertion order.

**Bytes.** Signed bytes move only on a new record whose trace carries a present span. A record packaged without one has the same bytes: the existing golden fixtures do not move, and the two pinned ones keep their sha256. No golden is added: the reference producer writes no present span when this amendment is written, and `capture/present-span.test.ts` pins the present activity's whole key list for both outcomes.

## Amendment 7 — 2026-12-04: the citing span (ruling CV1a-10 = A)

Ruled in sprint CV-1, anchor [civic-ai-tools-website#837](https://github.com/npstorey/civic-ai-tools-website/issues/837). At its gate G0 the owner ruled that the AI names the location of each value it cites in a step the site answers itself, and the site writes the figure (G0-1 = A); and at G1, that a row is named by the number the site showed beside it, counted from 1 (G1-1 = A; anchor comments 7387862090 and 7388373783). The program seat then ruled CV1a-10 = A on the anchor ([comment 7397730050](https://github.com/npstorey/civic-ai-tools-website/issues/837#issuecomment-7397730050)): the citing step is recorded as a span with an operation type of its own, which the harness learns, with an amendment here and a harness release, before the guidance bundle's rows for it. Written by the sprint's phase CV1b-H and landing in its PR; the release of `@typedstandards/civic-typed-harness` that carries it is a separate pull request, cut by the owner. It reads one more operation type apart, as amendments 2, 5 and 6 read `load_source`, `find_source` and `present_result`, with one span attribute and one graph term. Nothing else in this record changes. As §H found, the specification lists none of these attributes or terms, so no normative specification text moves.

**Every name in this amendment was drafted, and the program seat ruled them as drafted at its GO** ([comment 7398226809](https://github.com/npstorey/civic-ai-tools-website/issues/837#issuecomment-7398226809)): the operation type `cite_values`; the span attribute `tool.cite_outcome`; its three values `accepted`, `partly-accepted` and `refused`; and the term `civic:citeOutcome` (`CIVIC_TERM_CITE_OUTCOME`, `CITE_OUTCOMES`, `CiteOutcome`, `CitingSpanError`). They are drafted from the site's own words for the step, so that the producer can write the same:
- `cite_values` is the citing name of the sprint's measured step (phase CV0), which offered the model a tool, named `cite_values__present_result`, for citing figures from its earlier tool results, and which ran as the loop's present step under that borrowed name (civic-ai-tools-website branch `cv0/harness` at `5b3c024`: `scripts/cv0/citing-step.mjs:1-6`, and a planted run's call at `scripts/fixtures/eval-models/cv0-planted-runs.json:453`). With an operation type of its own the step no longer borrows `present_result`, and the operation type follows the earlier steps' convention of naming the step's tool.
- `tool.cite_outcome` follows `tool.load_outcome`, `tool.search_outcome` and `tool.present_outcome`.
- `accepted` and `refused` are the two outcomes the measured step answered with (`citing-step.mjs:240`) and the present step's two. `partly-accepted` is new: the measured step stated `accepted` when it accepted any location, so a call that also had locations refused read the same as one that had none refused.

**The citing span.** In a run that offers the step, the producer offers the model one more tool, which no router offers and no source implements. Its arguments name a list of locations, each a call (by the number the producer showed at the start of that call's result), a row (by the number the producer showed beside it) and a column. The producer reads each value from the whole result the named call returned, gives each location it can read a citation number, and answers each location it cannot read with a sentence and no number. The call is recorded as a tool span like any other (`mcp_tool_call`), with `tool.operation_type` `cite_values`, its arguments in `tool.arguments` as every call's are, and one attribute:

| Span attribute | Value | What it states |
|---|---|---|
| `tool.cite_outcome` | a string (`stringValue`): `accepted`, `partly-accepted` or `refused` | `accepted`: the producer read a value at every location the call named; `partly-accepted`: it read a value at one or more of them and refused one or more; `refused`: it read none, because it refused every location or because the arguments named no location it could read (an argument set that did not parse, or an empty list) |

**Several locations, some accepted and some refused.** One call can name several locations. The outcome states the call's locations taken together, in the three values above, so a mixed call reads `partly-accepted` and never `accepted`. The span does not state which locations were accepted or refused, how many, or the numbers given: every location the call named, accepted and refused alike, is in `tool.arguments` as the model sent it; which were read, and the number and value of each, is the producer's to state under its own extension key (below).

The producer's own loop answers the call itself, and no source sees it. So the harness reads it as amendment 2 reads a load span, amendment 5 a search span and amendment 6 a present span:
- the provenance graph mints no `mcp-server:` agent for it;
- it mints no data-response entity for it, even when the span carries `tool.response_hash`, and `buildDataSources` mints no `dataSources[]` entry for it, skipping the call **in place**, so the calls after it keep their own spans;
- its tool-call activity is associated with the **platform agent** and states no `civic:sourceId`;
- its query entity (the hash of its arguments, its tool name and its operation type) and its description are as for any tool span;
- it carries none of the six attributes that would state a failure or a participant: `error: true`, `mcp.source`, `mcp.server.id`, `mcp.alias`, `mcp.pack_id` and `tool.upstream_name` (refused below), so its activity states no `civic:failed`, `civic:failureKind`, `civic:sourceAlias`, `civic:serverId`, `civic:upstreamToolName` or `civic:packId`. A location refused because it names no call, row, column or value is part of outcome `refused` or `partly-accepted`, not a failure: no source received the call, so none failed it.

Before this amendment the harness resolved such a span as a source's call. Measured at hub `119f5114` (harness 0.16.0): a tool span counted as the producer's own step only when its `tool.operation_type` was `load_source`, `find_source` or `present_result` (`capture/provenance.ts:545`), and every other tool span was added to the sources in the trace (`:400`), resolved by its `mcp.source` tag, else the resolver over its tool name, else the fallback (`:350-355`), and its activity stated that source (`:656`). So an untagged citing step minted the agent `urn:civic-record:mcp-server:unknown` and an activity associated with it that stated `civic:sourceId` `unknown`, a statement, in signed bytes, that a data source took part in the producer's own step; a span carrying `tool.response_hash` minted a data-response entity (`:570`); and a step tagged with an aggregate source minted that source's `dataSources[]` entry (`capture/data-sources.ts:224`). `capture/citing-span.test.ts` drove each at that commit, red.

**One term.** `civic:citeOutcome` (`CIVIC_TERM_CITE_OUTCOME`), declared in `format/vocabulary.ts` with its three values (`CITE_OUTCOMES`), verbatim from `tool.cite_outcome`, on every citing span's activity, after every earlier key, and on no other node. It reaches the capture builder as a parameter, as every other term does; `ProvenanceTerms` names it as an optional member, so a term table written before this release still type-checks, and given no name for it the builder emits no key.

**Refusals** (`CitingSpanError`, exported, naming the span and the attribute). When the graph is built, before any node, a citing span is refused when:
- `tool.cite_outcome` is absent (an outcome stated under the present step's attribute, `tool.present_outcome`, is absent), is not a string (a value written in another OTel shape, or with none), or is not one of the three values;
- it carries `error` as the boolean `true`, or `mcp.source`, `mcp.server.id`, `mcp.alias`, `mcp.pack_id` or `tool.upstream_name`, in any value: each would state a failure, a source, a server, an alias, a pack or a wire name for a call none of them took part in.

Read as absent, any of these would let a graph state a `cite_values` call without saying how it ended, or say what did not happen. `error: false` is not refused; the graph states no failure for it, as for any span. The dataSources walk does not check the attributes, as it does not check a load's outcome, a search's or a present step's.

**What the harness does not check.** It does not check the locations against the run's results: the results are not in the trace, and reading them is the producer's step. It does not check that the outcome agrees with the producer's extension, that a citing span appears only in a run that offered the step, nor how many there are (a run may call the step more than once). It does not read the tool's name: a span is a citing span by its operation type alone.

**No link to the data responses of the cited calls.** The graph states no relation from a citing span's activity to the data-response entities of the calls its locations name; this amendment builds none. *Open question, for the seat:* whether the graph should carry one (for example `prov:used` from the citing activity to each cited call's data response), so that a reader of the graph alone can go from the step to the responses it read. The trade: the span does not state which locations were accepted, so a link drawn from `tool.arguments` would also name the calls of refused locations, and avoiding that needs a further attribute on the span; it would make the harness read the step's argument shape, which the producer owns and which no other site step's reading depends on; it would pair a location's call number with a span by position in the trace, a pairing the harness makes nowhere else in the graph; and it would move the bytes of every record with a citing span. Without it, a reader goes from a cited value to its call through the producer's extension and the record's `queries[]`, and from the call to its data response through the call's span.

**The producer's extension.** What the producer read and wrote into the answer is stated under its own extension key, `org.civicaitools.cited-values` (ruled CV1a-1 = A on the anchor): one member, `values`, the list of cited values. The harness copies it through as it copies any caller's extension (`format/dathere.ts:820`), and checks none of it. The extension's members, the citing span's attribute and this term come with a later revision of the `ai-assisted-analysis/civicaitools-v1` guidance bundle ([ADR-0038](0038-civicaitools-v1-producer-profile-subtype.md) §2); this amendment names no revision and no digest. Until that revision the bundle has no entry for any of them.

**Key placement.** `civic:citeOutcome` follows every earlier key of a citing span's activity; no other span carries it, so an activity built without it has the same bytes as before this amendment. The amendment of 2026-10-18 says which hashes depend on insertion order.

**Bytes.** Signed bytes move only on a new record whose trace carries a citing span. A record packaged without one has the same bytes: the existing golden fixtures do not move, and the two pinned ones keep their sha256. No golden is added: the reference producer writes no citing span when this amendment is written, and `capture/citing-span.test.ts` pins the citing activity's whole key list for each of the three outcomes.
