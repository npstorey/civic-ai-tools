# `ai-assisted-analysis/civicaitools-v2` — the guidance bundle (informative rendering)

**The normative artifact is [`bundle.json`](bundle.json) beside this file.** This page describes it; where the two differ, the JSON holds. The JSON is content-addressed: the verifier's table row for the subtype pins it by URL and SHA-256 ([ADR-0038](../../../adr/0038-civicaitools-v1-producer-profile-subtype.md) §5), so any change to its bytes is a new revision with a new digest (ADR-0038 §2). [ADR-0041](../../../adr/0041-civicaitools-v2-producer-profile-subtype.md) records why this subtype is a major version beside `civicaitools-v1`, which stays valid and does not change.

| | |
|---|---|
| Subtype | `ai-assisted-analysis/civicaitools-v2` |
| Display name | Civic AI Tools profile, v2 |
| Revision | 1, dated 2026-12-20, recorded in [ADR-0041](../../../adr/0041-civicaitools-v2-producer-profile-subtype.md) |
| Decision record | [ADR-0041](../../../adr/0041-civicaitools-v2-producer-profile-subtype.md) |
| URL | `https://raw.githubusercontent.com/npstorey/civic-ai-tools/v0.1.20-typed-standards-spec/docs/profiles/ai-assisted-analysis/civicaitools-v2/bundle.json` |
| SHA-256 of `bundle.json` | `3f4a3b7565c9724d10cb568676e3ae0ca4993b855716d5dce9b7d575230c493b` |
| Content profiles the row admits | `datHere` (the A-G envelope, a full-text record) and `default` (the plain shape, a hash-only record) |
| Capture vocabulary | inherited from `ai-assisted-analysis` (ADR-0011's G4 decision), no override |

## How a v2 record differs from a v1 record

A `civicaitools-v2` record lists in `sourcesOffered` only the sources the AI was shown or loaded, each with what listed it (`listedBy`). The value `shortlist` names what chose the first list, with no first step narrowing it. The value `builder` names a first step that narrowed the list. The value `search` names a search for sources that the AI asked for. A `civicaitools-v1` record lists every source of the manifest. A v2 record counts the sources that were not on the first list and names none of them, except a source that a search later showed the AI; `sourcesOffered` lists that source with `listedBy` `search`. Its `considered` block holds the size of the inventory and of the first list.

## What the JSON states

- **The header:** the subtype, its display name, the revision and its date, the decision record, the bundle's own URL, the version rule, the content profiles the subtype's table row admits, and the capture vocabulary.
- **`fields[]`:** one entry per field a record of this producer carries beyond the `datHere` requirements of specification §8.7.1, sixty-one in all. Each entry has six members besides its `id`:
  - `path`: where the field sits on the record, as the record carries it (measured at the reference host's code and fixture records, not at the specification's statement where the two differ; ADR-0038 §7);
  - `values`: what it can hold;
  - `absent`: the absence rule, which is ADR-0033's honest-absence rule throughout: an absent key renders as not recorded, never as a default;
  - `carriedBy`: a fixture or published record that carries it, or the statement that none does yet;
  - `sentence`: the statement a host derives from it, with a placeholder per value;
  - `class`: one of `shows`, `may-show`, `never-invents` (ADR-0038 §4, the D7 ruling).
- **`neverCarried[]`:** the eight facts a record of this subtype never holds, with the rule that keeps each out of the signed bytes: who consented, when, the account, the per-source consent states, the flows version row, the session cookie, the flows statement's text, and the answer text as the model wrote it, on a record whose answer text the site changed.

## The field set, by group

| Group | Entries | Path |
|---|---|---|
| The composition block | `assertedDate`, `sourcesOffered` (the sources shown to the AI or loaded, each with `listedBy`: what listed it), `components` (with `reportedName` and `reportedVersion` on a remote server's entry: what the server reported itself as), `flowsStatement`, `routing`, `definitionHash`, `considered` (the inventory the run was routed against, by id, version and hash, how many of its entries the rule listed for the model's first request, and the rule: `directory-set`, `reader-picked` for a run whose sources the reader picked, or `fast-model-selection` for a run whose list a first step narrowed), `routingConfiguration` (the rule, the cap, whether a search was offered and by which method, the inventory, and the SHA-256 of those four) | `extensions["org.civicaitools.composition"]` |
| The environment block | `toolDefinitions` | `extensions["org.civicaitools.environment"]` |
| The notebook's own metadata | the execution block, the structured summary, the `provenance` discriminator | `extensions["org.civicaitools.notebook"].metadata.extensions[…]` |
| The cited-values extension | `values` (the values of the answer cited to a result a source returned, in the order of their numbers), each entry `{ n, value, shown, call, row, column, places }`: its number, the value as the source returned it, the text the site wrote into the answer, the call and the row by their positions, the column by its name, and the byte offsets in the answer text where that text stands | `extensions["org.civicaitools.cited-values"]`, absent when the answer has no cited value |
| The selection span | the model that made the narrowing step, and whether the step narrowed the list | the trace's `source_selection` span |
| The load span | `tool.operation_type` (`load_source`), `tool.load_outcome` (five values), `tool.load_asked` (`true` or `false`: whether a question was put to the person running the question) | the trace's `mcp_tool_call` spans |
| The search span | `tool.operation_type` (`find_source`), `tool.search_outcome` (`searched`, or `limit-reached` for a call the instance stopped at its limit and ran no search for), `tool.search_query` (the model's words), `tool.search_hits` (the sources a search that ran returned, in rank order) | the trace's `mcp_tool_call` spans |
| The citing span | `tool.operation_type` (`cite_values`), `tool.cite_outcome` (`accepted`, `partly-accepted`, or `refused` for a call from which the site could read no value) | the trace's `mcp_tool_call` spans |
| The synthesis span | `output.written_hash` (the SHA-256 of the answer text as the model wrote it, on a record whose answer text the site changed) | the trace's `synthesis` span |
| The provenance graph | twenty-six `civic:` terms, `civic:packId`, `civic:loadAsked`, the search's `civic:searchOutcome`, `civic:searchQuery` and `civic:searchHits`, and the citing step's `civic:citeOutcome` among them | `provenance["@graph"][]` |
| The system prompt | `skillText`, `systemPromptHash` | `skillMetadata` |

The chooser sentence is the one statement in the `shows` class that every host of this subtype derives. A host reads it from `routing.method`, the load spans, `sourcesOffered` and `considered`. It says what chose the sources, and it names three groups wherever a page lists the sources the AI reached. The groups are: loaded; shown to the AI, not loaded; and not shown to the AI. Each source in the second group has its reason and what listed it. The third group is a count of the inventory's sources that were not on the first list. It names no source, and a sentence after it says what chose the first list. On a record whose search returned a source, the third group reads 'Not shown to the AI at first'. A search can show the AI sources after the first list. No reason states whether a question was put or answered: a record states whether one was put only in `trace.loadSpan.loadAsked`, when it carries that attribute. No reason names a consent setting. A record with no `routing` key reads "What chose these sources is not recorded."

On a run whose list a first step narrowed, `considered.rule` is `fast-model-selection`. Before the AI began, a model read the question and the list of sources and kept at most the cap. The rule's words are 'A first step narrowed the list before the AI began. The AI could search for the other sources set up on the site that ran this question, less any turned off for it.' (the second sentence only where `routingConfiguration.search` states a search). The cap is `routingConfiguration.cap`: 'The first list of sources was limited to {cap}.' The trace's `source_selection` span names the model that made the step. Where the span's `selection.outcome` is `selected`, a host says 'Narrowed the list of sources shown to the AI: {model}'. Where it is `failed`, the step did not narrow the list. A host may then say 'Tried to narrow the list of sources shown to the AI, and did not: {model}'. Where the span names no model, a host says 'Tried to narrow the list of sources shown to the AI, and did not; the record does not name the model'. The words are the same whether that model also answered or another model did. A record with no `source_selection` span states no narrowing step, which reads as not recorded, not as no step.

The two failure entries, `civic.failed` and `civic.failureKind`, give words for each of the reference producer's six failure labels (`timeout`, `unavailable`, `not_configured`, `not_offered`, `unknown`, `base_changed`), for a failed call with no label (the words for `unknown`) and for a label not among the six. None says that the source refused the call: `unknown` and `unavailable` each cover calls a source answered with an error and calls the producer never sent, and `not_configured`, `not_offered` and `base_changed` mark calls the producer did not send. A pack's entry is found from `composition.considered`, or, on a record without it, in the hub's tagged inventory versions by the pack's `id` and the twelve hash characters in its component's `version`.

A `find_source` call (a search span) is the model's search over the source inventory, answered by the site that ran the question and sent to no source. Its words say whether a search ran (`searched`) or the call was stopped at the limit (`limit-reached`), what the model searched with, and which sources a search that ran returned, in its order; a hit is a source the search returned, not one loaded or used, and a call stopped at the limit is given no words of a search. On a run whose sources the reader picked, `considered.rule` is `reader-picked`: the sources the person who asked the question picked, less any turned off or not set up.

A record whose answer cites values read from the run's own results carries the extension `org.civicaitools.cited-values`. Its one member, `values`, lists each cited value: one cell of the rows a source returned to a call of the run, which the model named in a step the site that ran the question answered itself (one `cite_values` call, a citing span), and which code read from the whole result and wrote into the answer at each of its places. The list states that the call returned that value at that row and column when the run was made; it does not state that the words around it describe it, that the call was the right one for the question, or that the source's data is right. With no cited value the list is absent, never empty, and each of its fields is absent with it. A citing span states its outcome, `accepted`, `partly-accepted` or `refused`, in the trace and in the graph, and is never shown as a call to a source. On a record whose answer text the site changed, the synthesis span's `output.written_hash` states the hash of the text as the model wrote it; that text is never carried.

## Reading it

```sh
jq -r '.fields[] | "\(.class)\t\(.id)\t\(.path)"' bundle.json
jq -r '.neverCarried[] | .fact' bundle.json
shasum -a 256 bundle.json
```
