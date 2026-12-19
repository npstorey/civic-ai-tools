# ADR-0041: The `ai-assisted-analysis/civicaitools-v2` Producer Profile subtype

- **Status:** **Accepted**
- **Date:** 2026-12-19
- **Decision-maker:** Solo maintainer
- **Supersedes:** —
- **Superseded by:** —

## Context

A `civicaitools-v1` record lists every source of the producer's manifest in `composition.sourcesOffered`, and the v1 bundle's chooser sentence sorts those entries into three groups: loaded; requested, not loaded; and not requested (the v1 bundle at revision 6, `composition.sourcesOffered` and `composition.routing`). Both describe a run in which every source the run could use was on the list the AI was given.

ADR-0038 §2 set the rule for a change of name. The subtype name carries the major, and the name becomes `civicaitools-v2` "when a declared field changes meaning, is removed, or a v1 reader statement (§4) would be false of the record". A change short of that is a revision of the v1 bundle, which moves its SHA-256; the v1 bundle reached revision 6 that way.

Sprint [civic-ai-tools#346](https://github.com/npstorey/civic-ai-tools/issues/346) plans the reference host's first rule that shortens the list: `fast-model-selection`, version `1`. Before the AI begins, a model is given the question and the list of sources and keeps at most a cap; the AI can search for the rest. On a run that rule narrows, a v1 record would still list every source of the manifest, and its page would name under 'Not requested' sources the AI was never shown.

The subtype was designed ahead of the rule (the subtype's design, planning-side). The owner ruled on 2026-12-03 that it be built with the rule's record, on one release train, with the design's smaller choices as the design recommended them ([civic-ai-tools#346](https://github.com/npstorey/civic-ai-tools/issues/346), under "G0 rulings"). The owner ruled the span's name, `source_selection`, and the rule's id and version on 2026-12-18 ([civic-ai-tools#346](https://github.com/npstorey/civic-ai-tools/issues/346), comment 7854657502).

Under the Xanadu doctrine (specification §7.4) the need behind a new item is named. The need is the reference host's own records under that rule. This record comes before the rule's release: specification v0.1.20 states the subtype, and the releases a record of it needs are planned in [civic-ai-tools#346](https://github.com/npstorey/civic-ai-tools/issues/346).

## Decision

| Subtype | Admits (`metadata.contentProfile`) | Guidance bundle |
|---|---|---|
| `ai-assisted-analysis/civicaitools-v2` | `"datHere"`, `"default"` | `docs/profiles/ai-assisted-analysis/civicaitools-v2/bundle.json` in the hub repository, by URL and SHA-256 ([ADR-0041](0041-civicaitools-v2-producer-profile-subtype.md); ADR-0038 §5) |

**Why a major.** A `civicaitools-v2` record lists in `sourcesOffered` only the sources the AI was shown or loaded. Four statements of the `civicaitools-v1` bundle (revision 6, SHA-256 `e1f6ddf5255f7cc9b172ac9077457df93624f37c2224b7a0a61d82fc0f128a19`) are not true of such a record. ADR-0038 §2 names the subtype `civicaitools-v2` "when a declared field changes meaning, is removed, or a v1 reader statement (§4) would be false of the record".

1. **`composition.sourcesOffered`, its values:** "One entry per manifest source in manifest order". A v2 record lists the sources shown to the AI or loaded, in directory order. A declared field changes meaning.
2. **`composition.routing`, the chooser sentence's third group:** "Not requested: {the sources whose reason is configured, selected or not-consented, with no load}". Read over a v2 record, the group can hold only sources the AI was shown. It leaves out every source of the inventory that was not shown, and it reads "none" when the AI loaded all it was shown. A v1 reader statement is false of the record.
3. **`composition.sourcesOffered`, its sentence:** "Supplies the 'Not requested' group of the chooser sentence". It is false with the group it names. Four more v1 sentences fall with these by reference: `composition.considered`'s "whose entries are the manifest's, not the inventory's", the two load-span entries that name the 'Requested, not loaded' group, and the never-carried entry `consent.perSourceStates`'s "(reader-off, not-consented)", since a source the reader had turned off when the run began has no entry.
4. **`composition.components`, its values:** "On an all-sources run the composed sources are every offered source", where `sourcesOffered`'s values define the word: "A source was offered exactly when its reason is configured or selected." Under v2 the listed sources are the ones shown to the AI or loaded, so the words stay and their meaning moves. This record counts that as a declared field changing meaning, and the v2 bundle says "shown to the AI or loaded" where v1 says "offered" (ruled with the subtype on 2026-12-03, as its design recommended: the word is rewritten, and the rewrite counts as a change of meaning; recorded in [civic-ai-tools#346](https://github.com/npstorey/civic-ai-tools/issues/346) under "G0 rulings").

`composition.considered` forces nothing: it was added to v1 with an absence rule. The fourth member of an entry, `listedBy`, rides on the major already forced; this record does not decide whether a member added to an entry would force a major alone. Its three values, `shortlist`, `search` and `builder`, are the set ruled with the subtype (on 2026-12-03, as its design recommended; recorded in [civic-ai-tools#346](https://github.com/npstorey/civic-ai-tools/issues/346) under "G0 rulings"). What `builder` names is the fast model's selection, the first rule that shortens the list (ruled on 2026-11-18: [civic-ai-tools#318](https://github.com/npstorey/civic-ai-tools/issues/318#issuecomment-6987684994), comment 6987684994). The design drafted the values under an earlier ruling, of 2026-11-06, that for inventories of 200 to 1,000 entries a builder model's selection becomes the rule that shortens the list ([civic-ai-tools#302](https://github.com/npstorey/civic-ai-tools/issues/302#issuecomment-6684898496), comment 6684898496); the ruling of 2026-11-18 replaced it, and it is named here only as history.

**What a verifier without the row does with a `civicaitools-v2` record.** A verifier whose subtype table has no row for `ai-assisted-analysis/civicaitools-v2` reads the subtype by the no-row clause (specification §8.6; ADR-0038 §3): a subtype that does not begin with `ai-assisted-analysis/datHere` admits `default` and nothing else.

- **A full-text record** (`metadata.contentProfile` is `datHere`): check #16 reports `contentProfile_inconsistent`.
- **A hash-only record** (`default`): check #16 reports `ok`.

Neither status is an integrity verdict: no status of check #16 rejects the node or alters the envelope-integrity or signature verdicts, and a package that reports `contentProfile_inconsistent` is reported malformed (specification §9.2, check #16; ADR-0006 §2). Check #12 resolves the record's `type`, which stays `content/analysis/v1`; the subtype is a Producer Profile value, not a node type, so no verifier reports `unknown_type` for it. Check #15 resolves the capture vocabulary by profile type and does not read the subtype. Measured against `@typedstandards/verify-core` at typedstandards `29c3d8b` (`profiles.ts:111-116`, `checks.ts:332`).

Such a verifier reaches no bundle for the subtype, because a record points at its bundle only through the row (ADR-0038 §5). A host built on it derives none of the v2 bundle's sentences and shows the record's fields as fields. A host whose publish route validates with the same predicate, as the reference host's does, refuses a full-text `civicaitools-v2` record until its verify-core carries the row. So the row is released before any host declares the subtype. No record is re-labelled: a `civicaitools-v1` record stays `civicaitools-v1` and keeps v1's words.

**The trigger.** The reference host's rule `fast-model-selection`, version `1`, as planned in [civic-ai-tools#346](https://github.com/npstorey/civic-ai-tools/issues/346), cuts the list to a cap before the AI begins. Where the host's set holds more sources than the cap and the step succeeds, the first list the AI is given is shorter than that set; in every other case the rule leaves the list as it was. On the first run the rule applies to, v1's third group is false: a v1 record of that run would list every source of the manifest in `sourcesOffered`, and its page would name under 'Not requested' sources the AI was never shown. The design of this subtype offered a trigger, option C: the first release whose routing can show the AI fewer sources than it configures, whatever the count. The owner ruled the subtype built with the rule's record, on one release train (on 2026-12-03, recorded in [civic-ai-tools#346](https://github.com/npstorey/civic-ai-tools/issues/346) under "G0 rulings"). The earlier ruling's figure, "when the manifest in force passes about a hundred entries" (the owner's ruling of 2026-11-02, named in ADR-0038's amendment of 2026-11-07 and quoted in [civic-ai-tools#346](https://github.com/npstorey/civic-ai-tools/issues/346) under "What is already ruled, re-read"), is not the trigger: a count alone makes no v1 statement false, and the rule does.

The entry for the `source_selection` span is in the class `shows`: a host that shows the sources a run reached SHOULD derive and show that entry's statement, which names the model that narrowed the list on a record whose span states that it did; the entry's sentence for a span that states the step failed is one a host MAY give, and so is the sentence that entry's absent gives for a record with no such span, or with a span that names no model.

## Considered and rejected

- **`listedBy` with two values, `shortlist` and `search`,** the narrowing step's list stated as a shortlist and the step named only by `composition.considered.rule`. An entry would then hide the step: a source a model kept on the list would read like one listed by a rule that calls no model.
- **The rule's name as the value of `listedBy`.** It repeats `composition.considered.rule` on every entry.
- **No third group in the chooser sentence.** The reader would not learn how many sources the AI was not shown, or where they are listed.
- **A third group that lists the sources not shown, by id, from the inventory's tag.** It lists again what this subtype stops listing.
- **Leaving the word "offered" in `composition.components` and recording its new reading only in this record.** The bundle is the document a host resolves.
- **An amendment to ADR-0038 in place of this record.** A major is a decision, not a correction; ADR-0038 §2 is the rule this record applies.
- **A count of inventory entries as the trigger, 100 or 200.** A count alone makes no v1 statement false ("The trigger", above).

## Consequences

- **Specification v0.1.20 states the subtype.** The §6.2 glossary, the §7.1 diagram, the §8.1.1 `producerProfile` row, §8.6, §8.7 and §8.7.1 requirement 7 name it; §8.6's subtype table gains its row; Appendix E gains a status line and Appendix G a revision line. No check is added, and no existing row changes.
- **Three releases follow, in this order, as planned in [civic-ai-tools#346](https://github.com/npstorey/civic-ai-tools/issues/346):** the verifier's row for the subtype, with the bundle's pin; the harness that carries `listedBy`, the subtype's constant and the `source_selection` span; then the reference host, which declares the subtype on every new record from its release that adds the rule. This record names no version number for them.
- **The v2 bundle moves as the v1 bundle does.** ADR-0038 §2 applies to it under its own name: an added entry with an absence rule, a new reader sentence or a corrected citation is a revision of the v2 bundle, moves its SHA-256 and the row's pin, and costs one verify-core patch. This record does not restate §2's conditions for a major after v2.
- **`civicaitools-v1` does not change.** Its bundle stays at revision 6, its row and its pin stay, and a v1 record keeps v1's words. No record is re-labelled, and already-signed packages are byte-identical. No envelope field is added, removed or retyped, and the schema version is unchanged (`0.1.0`).
- **One sentence of the v1 bundle goes out of date and is not corrected there.** Its header says "Every new record of this producer, full-text or hash-only, declares this subtype." From the reference host's release that declares `civicaitools-v2`, that sentence describes the records made before it. The v1 bundle is not revised for this; the v2 bundle's `producer` states the release.
- **The v2 bundle speaks in two voices.** The sentences it carries from v1 say "the model"; its new sentences say "the AI". One voice across the bundle is left to a later revision of it.

## References

- [civic-ai-tools#346](https://github.com/npstorey/civic-ai-tools/issues/346): the sprint, its "G0 rulings" and comment 7854657502. [civic-ai-tools#318](https://github.com/npstorey/civic-ai-tools/issues/318) and [civic-ai-tools#302](https://github.com/npstorey/civic-ai-tools/issues/302): the two earlier rulings the Decision names.
- [ADR-0038](0038-civicaitools-v1-producer-profile-subtype.md): the v1 subtype; §2 the version rule, §3 the subtype table and the no-row clause, §4 the bundle's contents, §5 the pin. [ADR-0033](0033-composed-harness-record-fields.md) §E and amendments 3 and 5: `sourcesOffered`, `considered` and the routing configuration. [ADR-0037](0037-the-first-step-tool.md): the directory of sources and `load_source`. [ADR-0006](0006-producer-profile-architecture.md) §2, as ADR-0038 §3 amends it: the consistency invariant.
- Specification §6.2, §7.1, §7.4, §8.1.1, §8.6, §8.7, §8.7.1 requirement 7, §9.2 check #16, Appendix E and Appendix G.
- `docs/profiles/ai-assisted-analysis/civicaitools-v2/bundle.json` and its rendering `bundle.md`; `docs/profiles/ai-assisted-analysis/civicaitools-v1/bundle.json` at revision 6.
- `packages/civic-typed-harness/src/format/dathere.ts:529` and `format/profiles.ts:51` at hub `4df3cef`: an entry's three members and the one subtype constant, before the harness release named above. `packages/civic-typed-harness/src/civicaitools-v2-bundle.test.ts`: the test that holds the v2 bundle to its difference from v1.
- `packages/verify-core/src/profiles.ts:89-99` (the subtype table) and `:111-116`, and `checks.ts:331-332`, at typedstandards `29c3d8b`.
- `src/app/api/evidence/route.ts:328` at website `ec2f4ff`: the publish route's predicate. `src/lib/mcp/source-selection.ts:113-143` at website `52e037a`, the head of the draft civic-ai-tools-website#864 on 2026-12-19: the rule as drafted.
- The subtype's design (planning-side).
- [`xanadu-doctrine.md`](../architecture/xanadu-doctrine.md): the growth discipline.
