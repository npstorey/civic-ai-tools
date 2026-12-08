# A cited value beside typed claims

*A point-in-time design note, not a decision. Written 2026-12-03 and folded twice on 2026-12-04, for phase CV1a of the sprint anchored at npstorey/civic-ai-tools-website#837. It is filed as written, under the seat's ruling in comment 7499213186 on that anchor. Three things are new: this status line; issue references, which now name their owner; and descriptions in place of local paths. The phase's scripts, their outputs and the files it read from disk are kept in the project's planning repository, so the note names each by what it is and keeps the hashes it gave.*

*The decisions landed in two places: ADR-0038's amendment for the bundle's revision 6, and a dated status note under Q5 in `docs/architecture/open-questions.md`. Where this note and the bundle differ, the bundle's revision 6 holds. In the note, "revision 6" is the output-format revision that was parked at hub `d62ad360` when the note was written (npstorey/civic-ai-tools#338); in this status line it is the revision that carries the cited-values rows.*

*The seat ruled twelve of the note's fourteen cards in comment 7397730050, each as the note recommends, and set the order of the hub work under card CV1a-10. The owner ruled the other two, CV1a-11 and CV1a-12, A, as recommended (comments 7444266179 and 7461584400). CV1a-11's option B stays open, so the never-carried entry for the result is left out.*

*Later rulings on that anchor changed what the note proposes. The rows' words are the ones the bundle's revision 6 carries, not the drafts of section 5.2:*

- *Comment 7444266179: the reader's words say "value" where the note says "figure" (the owner's ruling W1 = B).*
- *Comment 7462357362: the bundle says "value" too, and eight of its sentences are reworded where the word would stand beside the field `value`.*
- *Comment 7464358204: the citing step's tool is `cite_values`, and the step's rows, which section 5.3 does not draft, go into the same revision.*
- *Comment 7467093680: "an entry's detail" in the row and column rows, a one-row form of the row line, and a short hash of 12 characters.*
- *Comment 7495646815: card CV1a-7 is amended. A cell the source wrote as a JSON number is kept as a number only where the number, as RFC 8785 writes it, is the same decimal number as the source's text; otherwise it is kept as text, the digits as the source wrote them. The number's mark also gets an accessible name.*
- *Comment 7496431087: the owner's rulings on the bundle's words. "Hash" replaces "SHA-256" in the trace attribute's reader line, and "source" stays. The citing step's line and its three outcome lines say "named" and "read". The value row gains a second line on what a cited value does not show, and the places row gains lines for a cited value that does not match the answer text.*

*The new words of that ruling were read by a words check, ruled in comment 7499403825, which changed one phrase of text for hosts in the places row. The owner then ruled the check's other notes, in comment 7519280098: the citing step's line says the model "asked to cite values", the refused line says the site "could not read a value from the model's request", the value row's second line says "the request to the source", and the places lines say a cited value "is not where this record says it is".*

**Design note, draft.** Sprint CV-1 (anchor: npstorey/civic-ai-tools-website#837), phase CV1a. Written 2026-12-03 from the
corpus the phase contract names, for the seat's check, and to land in the hub with CV1b's pull request once its cards
are ruled. It changes no normative text and proposes none.

**Folded 2026-12-04 (UTC)** after a fresh check of the first version made twelve findings. Where a card's
recommendation or its detail moved in the fold, the card says so and why.

**Folded a second time 2026-12-04 (UTC)** after a re-check of the fold confirmed its four blocking fixes and made
three new findings. The second fold changes five things and nothing else: the trace attribute's row, reworded to
stay true of a record with CV-2's shape (sections 5.2 and 6); a pass of the rows check over that row (section 10);
the cost of card CV1a-12's narrower form of B; the anchor lines behind card CV1a-8; and what the reworded rows
still promise about the key (section 6, card CV1a-4). No card's recommendation moved.

**What is ruled** (the anchor's "G0 rulings"; the seat's G1 rulings, anchor comments 7387862090 and 7388373783):
the AI names each value's location in a step the site answers, and the site writes the figure (G0-1 = A); a row is
named by its number in the result as the site numbered it for the AI, counted from 1 (G1-1 = A); the list is in the
signed record from CV-1, as an extension (G0-4 = A); the record's answer text reads as a normal answer, figures in
place, with the list beside it (G0-5 = A); the site delivers a value once when the AI typed it directly before its own
reference (G1-5 = A); computed figures are CV-2's. Everything else in this note is a hypothesis until the phase that
builds it measures it, and every choice the note makes is a card in section 7.

**Where each line was read.** A citation is an alias and a line, read at the commit below and re-read by
the phase's premise script, kept in the project's planning repository (section 8).

| Alias | Repository and commit | File |
|---|---|---|
| `SPEC` | hub `119f5114` (`main`; specification v0.1.18, `SPEC:4`, `SPEC:24`) | `docs/architecture/typed-standards-specification.md` |
| `OQ` | hub `119f5114` | `docs/architecture/open-questions.md` |
| `PROV`, `PRESENT` | hub `119f5114` | `packages/civic-typed-harness/src/capture/provenance.ts`, `present-span.ts` |
| `BTEST` | hub `119f5114` | `packages/civic-typed-harness/src/civicaitools-v1-bundle.test.ts` |
| `SHACL` | hub `119f5114` | `docs/research/machine-readable-spec/shapes/typed-standards.shacl.ttl` (research, not normative) |
| `ADR38`, `ADRREADME`, `RESEARCH` | hub `119f5114` | `docs/adr/0038-civicaitools-v1-producer-profile-subtype.md`, `docs/adr/README.md`, `docs/research/README.md` |
| `PROF`, `CANON`, `PTEST` | typedstandards `17cd982d` (`main`) | `packages/verify-core/src/profiles.ts`, `canonicalization.ts`, `producer-profile-subtypes.test.ts` |
| `LOOP` | website `587183a8` (`main`) | `src/lib/model-loop/run-tool-loop.ts` |
| `PACK`, `ROUTE` | website `587183a8` | `src/lib/evidence/packager.ts`, `src/app/api/evidence/route.ts` |
| `REC`, `MAP`, `ATTR`, `REG` | website `587183a8` | `src/lib/output-format/record.ts`, `map-part.ts`, `attribute-names.ts`, `registry.ts` |
| `NBROUTE`, `SYNTH`, `NBPROMPT` | website `587183a8` | `src/app/api/query-notebook/route.ts`, `src/lib/notebook-author/synthesize.ts`, `src/lib/notebook-author/prompt.ts` |
| `DIALOG`, `NOTEBOOK` | website `587183a8` | `src/components/PublishEvidenceDialog.tsx`, `src/lib/notebook.ts` |
| `WEBPROF`, `SHIM`, `PKG` | website `587183a8` | `src/lib/evidence/profiles.ts`, `src/lib/evidence/verify-core/profiles.ts`, `package.json` |
| `VCPKG` | typedstandards `17cd982d` | `packages/verify-core/package.json` |
| `CITE`, `WHOLE`, `ROWS` | website `5b3c024c` (branch `cv0/harness`) | `scripts/cv0/citing-step.mjs`, `whole-results.mjs`, `rows.mjs` |
| `REPORT` | a file kept in the project's planning repository (sha256 `80cf1af3…`) | CV0's report, as saved |
| `ANCHOR` | a file kept in the project's planning repository (sha256 `be98dae8…`) | the anchor's body as saved |

The bundle is `docs/profiles/ai-assisted-analysis/civicaitools-v1/bundle.json`: revision 5 at hub `119f5114` (48
rows, 7 never-carried entries, sha256 `9946c58f…`, byte-equal to the anchor's base `8b4349f`), and OF-1's parked
revision 6 at `d62ad360` (55 rows). Both are read by script (the phase's bundle reader and its rows check).

G1's ruled memo is a page kept in the project's planning repository (sha256 `0e167bbf…`), read as text; the
three sentences this note takes from it are re-found by the phase's search script. Counts "of the sitting" are from the CV0
results file (sha256 `74ae8a9c…`) and its whole results, by the scripts of section 10.

## 0. In short

1. **A cited value is one cell of a result a source returned, read by code.** The record would keep seven things
   about it: a number, the value as returned, the text shown, the call, the row, the column and where the figure
   stands in the answer text. The call and the row point into things the record already holds. The value does not:
   the record holds the hash of the result it was read from, not the result (section 1).
2. **It is not a typed claim, and CV-1 does not make it one.** Of the six properties every claim requires, a cited
   value has none whole, three in part, and lacks three: a subject, a scope and a confidence (section 2).
3. **One sentence of the anchor does not survive the ruled design, and one holds only on a condition.** The ruled
   list holds no cell that says what a cited row is, so a reader cannot check a sentence against its row from the
   list, on a published record or on the live page (card CV1a-11). And the hub's part is "a pull request, a patch
   tag and a pin" only if the citing step is recorded as the map's step is; with an operation type of its own it
   needs a harness release first, as the map's step did (card CV1a-10).
4. **Three lines of the specification bear on a record's `output`, and the anchor measured none of them.** The
   specification defines `output` as "The assistant's final response text" (`SPEC:439`). Of a full-text record it
   requires that `output` "MUST be the rendered output of executing the notebook" (`SPEC:807`). And the capture
   label these records carry says the platform "captured the bytes as the model streamed" (`SPEC:753`). Under
   G0-5 = A the record's `output` is the model's text with the site's figures set in. Card CV1a-12 asks how that is
   read, and states what CV2 must then do to the notebook.
5. **The specification has no shape for a value read by code.** Its `AnalyticalDerivation` describes a translating
   model and its prompt. Section 4 states the gap. It is a note.
6. **CV1b's rows are drafted:** one for the list and one for each of its seven fields, in the bundle's row shape,
   checked by script, plus one for the trace attribute. With no cited value the list and its seven fields are
   absent. The trace attribute is absent then too, unless the site took out a reference it could not resolve, as it
   would have in 8 of the sitting's 58 by-number runs with no citation. Every word is a draft for G0b (section 5).
7. **Fourteen cards** (section 7). Eight bear on the rows' final words: the key (CV1a-1), the unit of a place
   (CV1a-5), the number (CV1a-6), which cells may be cited (CV1a-7), the trace attribute (CV1a-8), the classes and
   the never-carried entries (CV1a-9), the members' names (CV1a-13) and a row the AI was not shown (CV1a-14). Three
   should be ruled before CV2's contract issues: CV1a-10, CV1a-11 and CV1a-12.

## 1. What a cited value records

### 1.1 The run, as ruled, and what exists of it today

- **The step.** With the instance setting on, the run offers one more step, which the site answers itself. The AI
  sends a list of locations, each a call, a row and a column. The site reads each value from the whole result that
  call returned, gives it a number, and answers with the numbers and the values. The AI then writes its answer with
  a reference where each figure belongs, and the site writes the figure there.
- **What is built.** Nothing in the site. The website at `main` has no citing step and no writer of the list. The
  loop has one step of this kind, the map's present step: a call the loop answers itself, over the calls before it
  and their whole results, recorded as a tool call and a span at the same position (`LOOP:180`, `LOOP:1263`). A
  site step keeps no result of its own (`LOOP:173`, `LOOP:1279`). The loop admits one such step in a run
  (`LOOP:464`, `LOOP:224`).
- **Three facts of the loop the design rests on.** The AI sees a result cut to a bound, 50,000 characters by default
  (`LOOP:491`), while a present step is handed the whole result. A result has rows when it is a JSON array or an
  object with a `data` array (`LOOP:970`); nothing else has a row and a column to name. And an ordinary answer is
  whole before any of it is delivered (`LOOP:1783`), so the site can write the figures in first; the anchor's
  premise 6 leaves the path that streams to CV2.
- **The closest built shape is the CV0 harness,** which ran the citing step as the loop's present step under a
  borrowed name (`CITE:282`). By number, the AI sent `{ call, row, column }` (`CITE:14`), and the harness recorded
  each accepted location as `{ n, call, row, column, valueAsReturned }` (`CITE:43`, `ROWS:114`). It wrote no figure
  into any answer: the answers it kept hold the reference marks.
- **The precedent for the record is the map's extension.** A map run writes what it presented on the trace's root
  span (`ATTR:10`), and at publish the packager writes `extensions["org.civicaitools.output-format"]` from that
  span and from nothing else (`REC:9`, `REC:243`, `PACK:730`, `REG:33`). The record page draws from the record's own
  copy (`MAP:10`, `MAP:244`). Absence there means "not recorded" (`REC:15`).

### 1.2 The list, field by field

The shape this note works with (card CV1a-1 rules the key and the container, card CV1a-13 the members' names):

```
extensions["org.civicaitools.cited-values"] = { values: [ { n, value, shown, call, row, column, places } ] }
```

Design item 4 of the anchor names seven fields. Each is below with its type, where in the run it comes from, and
what the record already holds that it points into.

| Field | Type | Where in the run it comes from | What the record already holds that it points into |
|---|---|---|---|
| `n`, the number | whole number, 1 or more | The site gives it when it accepts a location. The harness gave the next number from 1 across the run, and gave a repeated location its earlier number (`CITE:36`). Card CV1a-6 asks whether the record keeps that number or one counted in reading order. | Nothing at website `main`. It is the number of the mark in the reader's view, and of the reference in the AI's text, which the record does not keep. |
| `value`, the value as returned | the cell's JSON value; in the sitting, text in 576 of 576 accepted citations (the phase's second census) | Code reads it from the whole result the call returned, which the loop keeps for a present step only (`LOOP:1464`), at the row and column named (`CITE:9`, `CITE:216`). An empty cell is refused (`CITE:28`, `CITE:195`). Card CV1a-7 asks which cells may be cited. | No bytes. The record holds the whole result's SHA-256 on the call's span (`LOOP:1469`), the same hash on the call's data response in the graph (`PROV:570`, `PROV:571`, `PROV:595`), and the result's row count (`PACK:577`). It holds no row and no cell (`PACK:578`). **A dependency:** that hash is the hash of the source's result only if CV2 keeps the site's row numbers out of what the loop hashes. In the harness the loop received the numbered text and hashed that (`ROWS:101`, `WHOLE:14`). |
| `shown`, the text shown | text | The site formats `value` (the anchor's design item 3). The harness did not. This note's worked example uses the format of CV0's hand-read page as a stand-in (`REPORT:726`). | The bytes of `output` at each place. A reader can check this field against the record alone. |
| `call`, the call's position | whole number, 1 or more | The number the loop shows the AI on the first line of each result (`LOOP:199`, `LOOP:1040`), which is the call's position in the run's calls with the site's own steps counted (`LOOP:1037`). The packager writes `queries[]` from those calls in order (`PACK:570`; `SPEC:435`). | `queries[call - 1]`: the tool, its arguments, and the row and column counts. The harness refuses a location that names one of the site's own steps (`CITE:51`). The call's span is at the same position (`LOOP:1263`); in the five fixture records the tool-call spans and `queries[]` name the same tools in the same order (the phase's fixture output-hash read). Through the span's hash, the graph's data response. |
| `row`, the row's position | whole number, 1 or more | In the harness, the rows of the whole result are numbered before the loop cuts it for the AI (`WHOLE:13`, `WHOLE:33`). The cut keeps the first rows (`LOOP:909`, `LOOP:905`), so a number the AI was shown is the row's position in the whole result. The site settles it; the AI copies it. Card CV1a-14 asks what the site does with a number the AI was not shown. | A bound only: `queries[call - 1].resultRows` is the whole result's row count (`LOOP:991`, `LOOP:1462`, `PACK:577`). The record holds no row. |
| `column` | text | The AI names it, and the site checks it against the keys of the result's rows. | Nothing by name. `resultColumns` is a count, of the first row's keys (`LOOP:991`, `PACK:578`). Where the call asked the source to compute a column, its name is in the call's own arguments in `queries[]`. |
| `places`, where the figure stands | a list of pairs of offsets into `output` | The site's writing of the figure. The harness did not do it. Card CV1a-5 rules the unit. | `output` (`PACK:760`), which can be a BlobRef (`PACK:163`). |

Three things the table shows:

- **The call's position counts the site's own steps.** In the sitting every cited call had at least one site step
  before it (56 of 56 run-and-call pairs, the phase's second census), so the position is never the call's count among the
  calls a source answered.
- **The citing step is itself a `queries[]` entry.** Its arguments, the locations as the AI sent them, are in the
  record verbatim, on the entry and on its span (`LOOP:1284`), the refused ones among them. The list adds what code
  settled: the number, the value, the text shown and the places.
- **The list is signed, and is outside the content hash of a `datHere` record.** The envelope hash is over the whole
  package, an unknown extension key included (`CANON:88`; `SPEC:515`). Under `dathere-ag-jupyter/v1` the content
  hash is over the notebook alone (`CANON:123`, `CANON:129`). verify-core reads no other extension key.

### 1.3 The trace attribute (design item 5)

- **Today.** The synthesis span carries `output.hash`, a hash of the text the loop returns as the answer
  (`LOOP:1733`, `LOOP:1792`), and `output.length` beside it, counted in UTF-16 units (`LOOP:1734`, `LOOP:1793`). In
  the five fixture records `output.hash` equals the SHA-256 of the record's `output`, and `output.length` equals its
  length in UTF-16 units; in two of the five that differs from its length in bytes
  (the phase's fixture output-hash read). The anchor's design item 5 does not mention `output.length`.
- **Nothing reads `output.hash`.** Outside tests and fixtures, the website's `src` and `scripts` hold the two lines
  that write it and no line that reads it; the hub's packages and typedstandards' packages hold none (section 8,
  the searches). The graph hashes the record's `output` itself (`PROV:251`, `PROV:296`). So the equality the anchor
  keeps is one a reader can check, and no check enforces it. The publish route takes the answer text, the trace and
  the calls from the same request (`ROUTE:491`, `ROUTE:493`, `ROUTE:494`).
- **As designed.** `output.hash` stays the hash of the record's `output`. A new attribute holds the hash of the AI's
  text as written.
  - *Type:* text, a SHA-256 in hex, as `output.hash` is.
  - *Where it comes from:* the model's final message, before the site changes it (the same text `LOOP:1792` hashes
    today).
  - *What it points into:* nothing in the record. The AI's text as written is not kept. The attribute states that a
    text existed and what its hash was.
- **The site changes the AI's text in three ways,** under the rulings as they stand:
  1. it writes a cited figure where the AI wrote a reference to it (design item 3);
  2. it takes out a copy of the value that the AI typed directly before that reference (G1-5 = A; in the sitting
     146 of 597 references follow one, `REPORT:701`);
  3. it takes out a reference it could not resolve (CV2's criterion, `ANCHOR:512`).
- **The third happens with no cited value.** In the sitting, 8 of the 58 by-number runs with no accepted citation
  still hold reference marks, 45 in all (the phase's second census; `REPORT:745`). In such a run the site changes the AI's
  text and sets no figure in. So the attribute's presence follows "the site changed the text", not "the list
  exists", and its row is written to be true of four cases:

  | The record | The list | The attribute |
  |---|---|---|
  | No cited value, and the site changed nothing | absent | absent |
  | No cited value, and the site took out a reference it could not resolve | absent | **present** |
  | Cited values (figures written in; a typed copy taken out where there was one) | present | present |
  | Published before the site wrote the attribute | absent | absent |

  A reader cannot tell the first case from the fourth by the record, so the row reads absence as not stated.
  Section 6 reads the same row against a fifth case, a record with CV-2's shape, for which the second fold
  reworded it.
- **Two of the anchor's criteria for CV2 meet in the second case.** "An answer with no citation is delivered as the
  base delivers it" (`ANCHOR:514`), and "No reference the site could not resolve appears in any delivered answer"
  (`ANCHOR:512`). The base would deliver the reference the AI wrote. This note takes `ANCHOR:512` to govern, so
  the site takes the reference out. That is a reading; CV2's contract has to say which holds. Two more lines of
  the anchor read with `ANCHOR:514` and against that reading (`ANCHOR:546`, `ANCHOR:547`; `ANCHOR:63`). Card
  CV1a-8 states all four, and covers the attribute's name and `output.length`.

### 1.4 What a reader can check, and from what

| The check | From the record alone | With the result the call returned |
|---|---|---|
| The text at each place is `shown` | yes | |
| `call` names a `queries[]` entry that a source answered | yes | |
| `row` is within the rows the call returned | yes, where `resultRows` is recorded | |
| `value` is the cell at `row` and `column` | no | yes: hash the result, compare with the call's `tool.response_hash`, read the cell |
| What the row is (its other cells) | no | yes |
| `output` is what the trace hashed | yes, by hand: `output.hash` | |
| The AI's text as written | no; its hash alone, on a record whose text the site changed | |

The fourth row's check rests on the dependency of section 1.2: `tool.response_hash` has to be the hash of the result
the source returned, not of a text the site numbered.

**The live page is no better placed than a published record.** While a run is on screen the page holds each call's
entry, with the result's row and column counts and no row: that is what the loop's `tool_result` event carries
(`LOOP:1462`, `LOOP:1477`). The whole result is kept in the loop, for the site's own step, and nowhere else
(`LOOP:1464`). So "what the row is" is something no surface of the site can show today, live or published.

A result is live data. A reader who asks the source again may get other rows, and no published record keeps a result
(the anchor's premise 4, which holds). So for most readers a cited value is the producer's signed statement of what
it read, not a value they can re-derive.

### 1.5 A worked example, computed

The phase's worked-example script builds the proposed list from one counted part-2 run of the CV0 sitting under naming by
number: one roster model on question Q4, "What are the top 10 complaint types in NYC 311 data this year?" (results
file sha256 `74ae8a9c…`, harness `5b3c024c`, plan `60aedc28…`; the run's key is in the output file,
the worked example's output for Q4, sha256 `9e5d6e8a…`).

- **The run's calls:** call 1 is the site's `load_source`; call 2 is the source's `get_data`, which returned 10 rows;
  call 3 is the citing step, accepted. The AI was shown all 10 rows of call 2.
- **The AI cited 10 locations,** each `{ call: 2, row: k, column: "count" }`, and wrote 11 references: citation 1
  stands twice, in the opening sentence and in the table.
- **The list, as this note proposes it** (the format of `shown`, the numbers and the unit of `places` are
  stand-ins; cards CV1a-5 and CV1a-6):

```json
{"values":[{"n":1,"value":"581937","shown":"581,937","call":2,"row":1,"column":"count","places":[[67,74],[202,209]]},{"n":2,"value":"347015","shown":"347,015","call":2,"row":2,"column":"count","places":[[240,247]]},{"n":3,"value":"283453","shown":"283,453","call":2,"row":3,"column":"count","places":[[273,280]]},{"n":4,"value":"180078","shown":"180,078","call":2,"row":4,"column":"count","places":[[308,315]]},{"n":5,"value":"170449","shown":"170,449","call":2,"row":5,"column":"count","places":[[350,357]]},{"n":6,"value":"132130","shown":"132,130","call":2,"row":6,"column":"count","places":[[389,396]]},{"n":7,"value":"119554","shown":"119,554","call":2,"row":7,"column":"count","places":[[424,431]]},{"n":8,"value":"79765","shown":"79,765","call":2,"row":8,"column":"count","places":[[451,457]]},{"n":9,"value":"68507","shown":"68,507","call":2,"row":9,"column":"count","places":[[486,492]]},{"n":10,"value":"66519","shown":"66,519","call":2,"row":10,"column":"count","places":[[520,526]]}]}
```

- **What it shows.**
  - `value` is the text the source returned, and `shown` differs from it in every entry.
  - The result's columns are `complaint_type` and `count`. The list holds the `count` cell of each of the 10 rows and
    no `complaint_type` cell, so it does not say which complaint type row 3 is. The answer's table names one beside
    each figure; that name is the AI's text.
  - `count` is a column the call's own arguments made: the call grouped by complaint type.
  - The two hashes of design item 5 differ: the AI's text as written hashes to `220da4a7…`, the text with the
    figures set in to `38bb45fe…`.
  - The harness recorded this call as having 3 columns. Its rows have 2: the third is the site's own row-number
    field, which the loop received with the result (`ROWS:101`). Section 7's list for CV2 carries this.
- **The checks, each of which can fail** (the script prints `RESULT: PASS`): the run is counted; every whole result
  reads back with its recorded hash; every reference resolved; every value equals the cell at its row and column in
  the whole result read back from disk; the bytes of `output` at every place are `shown`; no two places overlap; a
  planted wrong row fails the value check.
- **Two more runs** are saved the same way: question Q5, where the AI cited a label column and a count of the same
  rows, so the list does say which row is which (the worked example's output for Q5); and question Q2, a percentage
  question, where the list holds three counts, one of them standing in three places, and the two percentages and the
  two totals they rest on are typed by the AI and uncited (the worked example's output for Q2).

### 1.6 The same list, over every citing run of the sitting

Counted by the phase's list census script and its second census script over the 99 counted part-2 runs under naming by number, of which
41 cite. These are one run of each model on each question; they are counts of this sitting, not rates.

| Measure | Count |
|---|---|
| Runs whose every listed value equals its cell in the whole result | 41 of 41 |
| Values in the lists; places | 335; 357 |
| Values with more than one place | 21 of 335 |
| Accepted citations the answer never used | 11, in 2 runs |
| Runs where the step's numbers are not the order of first place in the answer; runs with a gap in the numbers | 14 of 41; 2 of 41 |
| Runs with a place whose byte offsets differ from its UTF-16 offsets | 21 of 41 |
| Values by written form: whole number, decimal, date or timestamp, other text | 248, 24, 16, 47 |
| Cells of the cited calls' whole results that are objects | 25 of 5,853 |
| Cited rows of which the list holds one cell only | 217 of 261 |
| Cited locations whose call asked the source to group or to aggregate | 264 of 346 |
| Cited locations whose row is past the rows the AI was shown | 0 of 346 (1 of the 56 cited calls was cut) |
| Runs that called the citing step more than once | 1 of 41 |
| The list as compact JSON | mean 881 characters, largest 3,338 |

## 2. What a cited value lacks to be a typed claim

### 2.1 The carrier, and the reservation

- Section 8.11 of the specification runs from `SPEC:1170` to `SPEC:1421`; its extension mechanism is at `SPEC:1379`
  and its prohibitions at `SPEC:1406`.
- A typed claim's carrier "is the signed node itself, not a `claims.jsonld` companion file" (`SPEC:1172`): a
  `content/claim/v1` envelope with its own `nodeId` and signature (`SPEC:1195`), which can be verified, withdrawn,
  superseded, corroborated or contradicted on its own (`SPEC:1207`).
- The name is reserved: the three typed sub-types "are reserved name-only until that adopter is identified"
  (`SPEC:1174`). Open question Q5 holds the timing (`OQ:67`, `OQ:72`) and its resolution criteria (`OQ:73`).
- **A cited value is none of that.** It is a member of an extension of a `content/analysis/v1` record. It has no
  node, no signature of its own and no lifecycle. It is signed only as part of the record that carries it. CV-1 uses
  no reserved name and mints no node, so it does not touch Q5.
- The route CV-1 takes is the one the specification gives any producer: "Implementations MAY add fields under
  `extensions` keyed by reverse-DNS identifiers", such content is advisory, and it "MUST NOT change the meaning of
  fields defined in this specification" (`SPEC:515`). Card CV1a-12 is about that last clause.

### 2.2 The six required properties (`SPEC:1246`), one by one

| Required property | Line | A cited value | Why |
|---|---|---|---|
| `dcterms:identifier`, "Stable claim ID, unique within the package" | `SPEC:1250` | **has in part** | `n` is unique within the record's list and fixed once the record is signed. It is a number that identifies a cited value, not the identifier of a claim, and nothing gives it an `@id`. |
| `ts:subject`, a URI, "What the claim is about" | `SPEC:1251` | **lacks** | It has `column`, a name one result spelled. It is not a URI and not a metric. In 264 of the sitting's 346 by-number citations the call grouped or aggregated, where a column's name can be one the call's own arguments gave it. |
| `ts:scope`, "Geographic and temporal bounds of the claim" | `SPEC:1252` | **lacks** | It states no place and no period. The call's arguments in `queries[]` bound the query, as query text. The cells that would say what the row is are not in the record (217 of 261 cited rows). The specification refuses an implicit scope (`SPEC:1412`). |
| `ts:confidence`, "Method-derived confidence" | `SPEC:1253` | **lacks** | It asserts none. See principle 6 below. |
| `prov:wasDerivedFrom`, "At least one entity from the source analysis's provenance graph" | `SPEC:1254` | **has in part** | The entity exists: the graph gives each source call's result a data response named by the result's hash (`PROV:570`, `PROV:571`), and `call` leads to it through the call's span. A claim cites such entities from within its own envelope (`SPEC:1203`). The list names the call by position, not the entity by its identifier. |
| `ts:derivedVia`, a `ts:AnalyticalDerivation`, "Link to the analytical step that produced the claim" | `SPEC:1255` | **has in part** | The step exists: the citing step is a call and a span, which is what Q4's stakes ask for ("typed claims need a trace step they can point at", `OQ:62`; Q4 is `OQ:58`). No `ts:AnalyticalDerivation` describes it: section 4. |

**One thing a cited value adds to the graph's statement.** Today the graph says the whole answer was derived from
every data response of the run (`PROV:751`). A cited value says that one span of the answer came from one response,
at one row and column. The graph has no place for that; the list does.

### 2.3 The principles and the conformance list

- **Principle 4,** "Translation is itself an analytical step" (`SPEC:1189`). Its rule is conditional: it binds
  "when a typed claim is generated by extracting structure from an LLM's prose output". A cited value is not made
  that way. The AI names a location before it writes, and code reads the value. No prose is read, so nothing is
  translated. Two acts of the model remain, and neither is attested: choosing the location, and writing the words
  around the reference. The hazard principle 4 names, a precise form taken for a precise analysis, is still there
  in another shape: an exact figure with a mark, beside a sentence the model wrote. CV0's hand read of 80 sampled items found 79 that
  agree, one that could not be told, and no sentence about another row than the one cited, which rules out a true
  share above about 9% to 11% a way (G1's memo, rows 4 and 5); it does not make the share zero.
- **Principle 5,** "Falsifiable by construction" (`SPEC:1190`), is about claim types. A cited value's one statement
  can be contradicted, by the result it was read from. The record holds that result's hash.
- **Principle 6,** "Confidence MUST be derivable, not asserted" (`SPEC:1191`; `SPEC:1309`). A cited value asserts no
  confidence, so the principle is not engaged. A claim made from one would need a method, and the starting set has
  none for a value read exactly by code: `ts:NotApplicable` is for a claim that "is qualitative or definitional"
  and needs a description (`SPEC:1331`, `SPEC:1333`). Conformance item 4 asks that every confidence value be
  "traceable to a method recorded in the source analysis's trace (or in the claim node's own structured payload
  when the claim was generated outside an AI synthesis loop)" (`SPEC:1214`). That parenthesis is section 8.11's one
  mention of a claim made outside an AI synthesis loop; section 4 returns to it. This is an observation for CV-3,
  not a proposal.
- **The nearest claim shape is `ts:ObservationClaim`,** "a metric had a specific value within a scope at a point in
  time", which adds `ts:metric`, `ts:value` and `ts:unit` (`SPEC:1374`). A cited value has a value. It has no
  metric and no unit, and its value is not always a number: in the sitting 67 of 597 resolved references cite text
  and 21 a date or a timestamp (`REPORT:741`).
- **The reserved evidence sub-type.** The specification's `evidence` value is for "captured observations or
  analytical artifacts" (`SPEC:385`), which reads closer to what a citation states than `claim` does. The anchor
  names CV-3 as a `content/claim/v1` node. Which reserved sub-type a cited value would become is CV-3's question;
  this note only records that the specification offers two.

## 3. What a cited value does not state

### 3.1 The anchor's items, re-checked against the ruled design

The anchor: "A cited figure states one thing: this number is the value the named call returned, at the named row and
column, when the run was made."

| The anchor's item | Under the ruled design |
|---|---|
| It states the value the named call returned, at the named row and column, when the run was made. | **Holds, as the producer's statement.** The site reads the whole result, not the cut text the AI saw. The record cannot show it to a reader who does not hold the result (section 1.4). "Figure" is loose: the step reads any cell, and one in seven of the sitting's references cites text or a date. |
| It does not state that the sentence around it describes that value correctly. | **Holds.** Nothing in the design reads the sentence. |
| It does not state that the query was the right one for the question. | **Holds.** The call's arguments are in `queries[]` for a reader to judge. |
| It does not state that the source's data is right. | **Holds.** |
| "A reader checks the first of those by opening the citation, which shows the call, the row's position and the column." | **Does not hold as written, under the ruled list.** The citation shows a position, and the list holds no cell that says what the row at that position is: of 217 of the sitting's 261 cited rows the list holds one cell only. That is so under either way of naming a row: design item 4's list has seven fields and none of them is a label (`ANCHOR:385`). What naming by number takes away is narrower. By value, the AI named each row by the value of one of its columns (`CITE:12`), so those words would have been in the record as the citing call's own arguments (`LOOP:1284`), and the harness kept them (`CITE:44`). By number, which G1 ruled, the arguments hold a position. The live page shows no row either (section 1.4). From the record, a reader can check a sentence against the call's arguments and the row's position, and no further. Card CV1a-11. |

### 3.2 What the ruled design adds to that list

A cited value also does not state:

1. **What the row is.** `row` is a position in one result (above).
2. **That the row is a record of the source's dataset.** In 264 of 346 citations the call grouped or aggregated: the
   row is a row of that query's answer, and its position depends on the order the call asked for.
3. **What the column measures, or its unit.** `column` is a name in one result.
4. **That the value is a number.**
5. **That the AI was shown the row.** By number, the harness refuses a row only past the whole result (`CITE:25`,
   `CITE:190`), so a row past the cut would be accepted. It did not happen in the sitting's 346 citations. Card
   CV1a-14 asks whether the site refuses it; the draft row for `row` is written for a site that does.
6. **That every figure from the data is cited,** or that an uncited number is the AI's own invention (G0-3 = A). About
   half the sitting's answers to figure questions used the step at all (36 of 75 each way, G1's memo).
7. **That the text around the figures is the AI's text as written.** By G1-5 = A the site removes a copy of the
   value typed directly before its reference; in the sitting 146 of 597 references follow one (`REPORT:701`). The
   record keeps a hash of the text as written, not the text.
8. **That `shown` equals `value`.** The site formats it, and has to: 49 of the sitting's 597 references cite a
   decimal of six or more places (`REPORT:737`). Both are in the record.
9. **That the source would return the same value now,** or the same row at that position.
10. **Anything about a computed figure.** A share, a difference or a change is in no cell (CV-2).

## 4. The specification note: a value read by code

This is the note of the anchor's premise 9. It proposes no normative text.

- **What the specification asks.** Every claim "MUST link to the analytical step that produced it", through
  `ts:derivedVia`, a `ts:AnalyticalDerivation`, and "This is what makes the LLM-to-claim translation auditable"
  (`SPEC:1337`, `SPEC:1255`). The vocabulary calls it "the *AnalyticalDerivation* link from claim to LLM extraction
  trace" (`SPEC:1242`). The specification gives it by example: a trace reference (`SPEC:1342`), a translating model
  (`SPEC:1343`), its prompt (`SPEC:1348`), and a span of the source output as a byte range (`SPEC:1353`). Its first
  stated purpose is to make "clear that the structured claim is a *translation* of LLM prose" (`SPEC:1360`). The
  same payload is a MUST on the `attestation/wasDerivedFrom/v1` node (`SPEC:1364`), where it describes "which model
  performed the extraction, against what prompt, over which source span" (`SPEC:1202`). The guard against
  translation laundering reads the derivation as a prompt and a span (`SPEC:1416`). The hub's research shapes, which
  are not normative, require the model and the prompt, one of each (`SHACL:449`, `SHACL:450`).
- **What triggers it.** The rule on the attestation is stated by the two types, not by how the claim was made: "when
  source is `content/analysis/v1` with `untyped` content and target is a typed content sub-type, `derivationMethod`
  MUST carry a `ts:AnalyticalDerivation`" (`SPEC:1440`). Principle 4's own sentence is narrower: it binds when
  structure is extracted "from an LLM's prose output" (`SPEC:1189`).
- **The gap.** If CV-3 mints a claim from a cited value, the source is an analysis with untyped content and the
  target is a typed sub-type, so `SPEC:1440` applies. The step that produced the value is a reading by code, at a
  call, a row and a column the model named in an earlier step. There is no translating model and no translation
  prompt to state. The specification has no shape, today, for a derivation that is a reading by code, and no words
  that say whether its rule is meant to bind one.
- **The one place section 8.11 looks past the model.** Conformance item 4 lets a confidence method be recorded "in
  the claim node's own structured payload when the claim was generated outside an AI synthesis loop" (`SPEC:1214`).
  So the section does contemplate a claim that no model's prose produced. That allowance is about where a
  confidence method is recorded. The derivation has no such alternative: its model and its prompt are stated with
  no second form (`SPEC:1343`, `SPEC:1348`). And a cited value is not that case on its face: it is made inside the
  loop, in a step the site answers, at a location a model chose.
- **What of a cited value would fit the existing shape.** A trace reference fits: the citing step is a span. A span
  of the source output fits: the figure's place in `output`, which is why card CV1a-5 recommends the unit the
  specification's own example uses, a byte range. The model and the prompt do not fit.
- **What the step consists of,** as facts for CV-3's charter and not as text for the specification: code read the
  value, at a call, a row and a column, from a result whose hash the record holds; and before that a model chose the
  location, under a tool definition and guidance that the record keeps in its tools and its system prompt. Whether a
  reading by code is a second kind of derivation, a wider reading of the first, or outside the rule, is a normative
  choice. This note makes none and drafts no wording for one.
- **Where it sits among the open questions.** Q5 gates the build-out of typed claims on an adopter (`OQ:72`,
  `OQ:73`). Nothing here meets its criteria. The gap bears on Q5 when Q5 is next opened. Card CV1a-2 proposes a
  dated status note under Q5 that points to this section, as another entry of that file carries (`OQ:56`).

## 5. CV1b's rows

### 5.1 The row shape, measured

The phase's rows check reads every row of the bundle at hub `119f5114` (48) and at `d62ad360` (55):

- every row has the same seven members in the same order, `id`, `path`, `values`, `absent`, `carriedBy`,
  `sentence`, `class`, each text and none empty; the hub's own test asserts that key list (`BTEST:528`);
- `class` is one of the three the bundle's `classes` member defines, `shows`, `may-show`, `never-invents`
  (`BTEST:311`);
- no `sentence` may hold one of four phrases, "this site" among them (`BTEST:383`), which is why the drafts say
  "the site that ran this question";
- a never-carried entry has `id`, `fact` and `rule`.

**The precedent for an extension's rows** is the parked revision 6, which adds one row for each member of the
output-format extension (`preset`, `outcome`, `counts`, `map`), each `may-show`, and three rows for the present
step's span and its activity in the graph. Its extension rows state their absence of the whole key ("the whole
org.civicaitools.output-format key is absent", the bundle reader's list of the rows revision 6 adds). The first version's drafts followed
that form. The fold's do not: they state absence of the list, for the reason section 6 gives. That key's rows are
OF-1's and are not this note's to change.

**What a bundle revision touches in the hub,** measured from the parked branch's own commits
(the phase's read of revision 6's commits). The branch left `main` before `main` gained the present step's harness change, so it
holds six commits: three that are its own copy of that change, and three that are the revision. The revision's three
(`git diff --stat 7de00a4 d62ad36`) change six files: `bundle.json`, `bundle.md` beside it, an amendment to
ADR-0038, the specification's version lines in its `.md` and `.html`, and three lines of the harness's bundle test.
The test's larger change, which pins the count of rows (`BTEST:672`), is in the branch's first commit, beside the
present span's red. A revision moves the bundle's digest, the verifier's pin and the tag in the bundle's own URL
(`ADR38:126`, `ADR38:220`; `PROF:95`, `PROF:96`). On the verifier's side that pin is a patch release (`ADR38:67`)
and a new copy of the bundle for its test, which reads a committed copy that has to be byte-identical to the hub's
file (`PTEST:5`, `PTEST:22`). The drafts name no revision number and no tag.

**What the map's step asked of the hub before its rows could be written** (the precedent for card CV1a-10). On
`main`, the harness's reading of a present span and ADR-0033's amendment 6 merged as hub pull request npstorey/civic-ai-tools#339, and
harness 0.16.0 was released as npstorey/civic-ai-tools#340: twelve files, none of them the bundle's. Both merged before revision 6, which
is still parked. *Corrected in the fold:* the first version of this note read a two-dot diff between the anchor's
base and the branch's head, which shows those two merges backwards beside the revision's own changes; four of its
ten files are theirs.

**The version rule.** The subtype's name moves to `civicaitools-v2` "when a declared field changes meaning, is
removed, or a v1 reader statement (§4) would be false of the record" (`ADR38:66`). "An added entry with an absence
rule, a new reader sentence, a corrected citation" stays `v1` (`ADR38:67`; the bundle's `versionRule` says both).
Each draft below is an added entry with an absence rule. Section 6 reads each drafted statement against the first
half of the rule: a later revision may add, and may not make a statement drafted here false.

**Whether a v1 sentence would be false of a record with cited values.** The phase's answer-words script lists every
sentence of revision 5 that names the answer, the output or the synthesis. Two rows bear on the answer text:

- `civic.contentHash` says a reader "hashes the content it holds and compares". It stays true: the graph's output
  entity carries the hash of the record's `output` itself (`PROV:251`, `PROV:296`).
- `notebook.provenance` says of a skeleton notebook that "the answer was authored in chat", and of an executed one
  that "the answer was derived from computed data". Neither says who typed each character, and this note reads
  neither as made false. CV1b's research check should read the first against a record whose answer the site wrote
  figures into.

### 5.2 The drafts

- **With no cited value, the eight rows for the list and its fields are absent:** the list is absent, never present
  and empty, and each field's row is absent wherever the list is. That is the anchor's second criterion for CV1,
  which is about the rows for the fields of the list (`ANCHOR:496`).
- **The ninth row, the trace attribute, follows another condition.** It is absent when the site changed nothing in
  the AI's text. An answer with no cited value from which the site took out a reference carries it (section 1.3).
- **The list's sentence says that the site set each cited figure into the answer text.**
- **The check.** The phase's rows check checks those three things; reads the trace attribute's row against the four
  cases of section 1.3; reads each row under the key against the version rule (section 6) and against card
  CV1a-11's open option; checks each row against the measured shape; plants thirty-two wrong rows that must each be
  refused; and prints `RESULT: PASS`. Run on the first version of these rows it fails with 36 problems, ten of them
  on the trace attribute's row (the rows check's output on the first version). The first version of the check asked of that row only
  that its absence rule hold the words "no cited value", and so could not fail on it.
- **The second fold's pass.** The check now also reads the trace attribute's row against a record with CV-2's
  shape (section 6), and plants four more wrong rows, thirty-six in all. Run on the first fold's rows it fails
  with 3 problems (the rows check's output on the first fold's rows), and on the re-check's planted row, which the first fold's check
  passed, with 4 (the rows check's output on that planted row). Section 10 says what the check is not.

The rows' one source is the phase's draft rows file; the phase's rows renderer writes them here.

<!-- ROWS:BEGIN -->
**The rows, as drafted.** Each of the nine has the seven members of a bundle row. The words are drafts.

#### `citedValues.values`

- **path:** extensions["org.civicaitools.cited-values"].values[]
- **values:** A list of at least one entry, in the order of their numbers: the values of the answer that are cited to a result a source returned. Each entry is one cell of the rows a source returned to a call of the run, read by code. The model named the cell in a step the site that ran the question answered itself: a call, by the number shown at the start of its result; a row, by the number the site showed beside it; and a column. Code read the value from the whole result that call returned, not from the part of it the model was shown and not from the model's text, and wrote the entry's shown text into output at each of the entry's places. Each entry is { n, value, shown, call, row, column, places }, keys in that order, every key on every entry. The list states, of each entry, that the call returned that value at that row and column when the run was made. It does not state that the words around a figure describe the value, that the call was the right one for the question, that the source's data is right, or that the source would return the same value, or the same row at that position, now. About a number in output that no place of this list covers, this list states nothing.
- **absent:** When the answer has no cited value, this list is absent: it is never present and empty. The org.civicaitools.cited-values key is absent too wherever it would hold no member. The list is absent on every record before the producer wrote it: no record of the reference host carried it when this draft was written (website 587183a has no writer of the key). Absent reads as: the record names no value as read from a source's result and set into the answer. Where the list is absent a host draws no mark and no list from it, shows no count of it, and never reads a number in the answer as cited to a source's result, or as not cited.
- **carriedBy:** No fixture or published record carries it when this draft was written. As planned, the reference host writes it when a run's answer cites a value. The key has no other member when this draft was written.
- **sentence (draft for G0b):** Under the answer, the entries in the order of their numbers, with one line by the host. For one entry: 'The site that ran this question set the 1 cited figure listed here into the answer text, from the data a source returned.' For more: 'The site that ran this question set each of the {count} cited figures listed here into the answer text, from the data a source returned.' {count} is the number of entries of this list, as the host writes numbers. Absent: nothing.
- **class:** may-show

#### `citedValues.values.n`

- **path:** extensions["org.civicaitools.cited-values"].values[].n
- **values:** A whole number, 1 or more: the entry's number. No two entries of this key share one. It is the number the figure's mark carries wherever the answer is shown, and the number of the entry's line in the list. Within this list the numbers rise in the order in which the entries' figures first stand in the answer text. A number identifies an entry within this record only, and says nothing about the value. A number that no entry of this list carries states nothing.
- **absent:** Present on every entry of the list. Absent wherever the list itself is absent (see citedValues.values).
- **carriedBy:** No fixture or published record carries it when this draft was written.
- **sentence (draft for G0b):** The small number beside a cited figure, and the same number on that entry's line of the list: '{n}'. A host shows this number only beside the figure at this entry's places. Absent: nothing.
- **class:** may-show

#### `citedValues.values.value`

- **path:** extensions["org.civicaitools.cited-values"].values[].value
- **values:** The cell's value as the source returned it: the value of the column that column names, in the row at the position row gives, of the whole result of the call that call names. It is text, a number, true or false. Text stays text: a count a source returns as the text "581937" is recorded as that text, with no separator, rounding or unit added. A number is recorded as the producer's JSON parser read it, a double-precision number, so a number a source wrote with more digits than that holds is recorded as the nearest such number. It is never null, a list or an object: a cell with no value, or with a value made of parts, is not cited. This list does not hold the result the value was read from. The record holds that result's SHA-256, as tool.response_hash on the call's span and as civic:contentHash on the call's data response in the graph, and its row count, in queries[].resultRows. A reader who holds the same result can check the value; a reader who holds only this list and those hashes cannot.
- **absent:** Present on every entry of the list. Absent wherever the list itself is absent (see citedValues.values).
- **carriedBy:** No fixture or published record carries it when this draft was written.
- **sentence (draft for G0b):** In a cited figure's detail, and on its line of the list: 'As the source returned it: {value}', the value as the record writes it, shown as text and never rendered as markup. A host shows it wherever it differs from shown. Absent: nothing.
- **class:** may-show

#### `citedValues.values.shown`

- **path:** extensions["org.civicaitools.cited-values"].values[].shown
- **values:** Text of at least one character: what the site that ran the question wrote into output for this value, the same text at every one of the entry's places. It is value in the form the site gives a figure (for example "581,937" for the text "581937"), so it can differ from value in its separators, in how many decimals it keeps, or in a unit. Code writes it from value, never from the model's text. A reader can check it against the record alone: the bytes of output at each place are exactly this text.
- **absent:** Present on every entry of the list. Absent wherever the list itself is absent (see citedValues.values).
- **carriedBy:** No fixture or published record carries it when this draft was written.
- **sentence (draft for G0b):** The cited figure as the answer shows it: '{shown}'. A host draws the mark on exactly the text at the entry's places and shows this text, never text of its own, as the figure. Absent: nothing.
- **class:** may-show

#### `citedValues.values.call`

- **path:** extensions["org.civicaitools.cited-values"].values[].call
- **values:** A whole number, 1 or more: the position in queries[], counted from 1, of the call whose result the value was read from. queries[] holds every call of the run in order, the site's own steps among them (a load, a search, and the step in which the model named this cell), so the position counts those too; it is the number the site showed the model at the start of that call's result. The entry at that position is a call a source answered and that is not marked failed, never one of the site's own steps. It carries the tool and the arguments the call sent.
- **absent:** Present on every entry of the list. Absent wherever the list itself is absent (see citedValues.values).
- **carriedBy:** No fixture or published record carries it when this draft was written.
- **sentence (draft for G0b):** In a cited figure's detail: 'Returned by: {the host's words for the call at that position in queries[]}', the call named as the host names it where it lists the run's calls; choosing the figure leads to that call. A host never names a call the record does not hold at that position. Absent: nothing.
- **class:** may-show

#### `citedValues.values.row`

- **path:** extensions["org.civicaitools.cited-values"].values[].row
- **values:** A whole number, 1 or more: the position, counted from 1, of the row in the whole result the call returned, in the order the source returned its rows. It is the number the site showed the model beside that row; the site, not the model, counted it. Where the call's queries[] entry carries resultRows, it is not greater than that. It is a position in that one result and nothing more: it is not an identifier of a record in the source's dataset, this list holds no other cell of the row, and the same call sent again may return another row at that position.
- **absent:** Present on every entry of the list. Absent wherever the list itself is absent (see citedValues.values).
- **carriedBy:** No fixture or published record carries it when this draft was written.
- **sentence (draft for G0b):** In a cited figure's detail: 'Row {row} of the {resultRows} rows returned', or 'Row {row} of the rows returned' where the call's entry carries no resultRows. From this list a host says nothing of the row beyond its position. Absent: nothing.
- **class:** may-show

#### `citedValues.values.column`

- **path:** extensions["org.civicaitools.cited-values"].values[].column
- **values:** Text of at least one character: the name of the column the value was read from, spelled as the result's rows spell it. The model named it, and the site checked that the result's rows carry it. Where the call asked the source to work a column out (a count, a sum, a column under another name), the name is the one the call's own arguments gave it, so a reader reads it beside queries[].arguments. It is a name in that one result: the record does not say what the column measures, or in what unit.
- **absent:** Present on every entry of the list. Absent wherever the list itself is absent (see citedValues.values).
- **carriedBy:** No fixture or published record carries it when this draft was written.
- **sentence (draft for G0b):** In a cited figure's detail: 'Column: {column}', as written, shown as text and never rendered as markup. Absent: nothing.
- **class:** may-show

#### `citedValues.values.places`

- **path:** extensions["org.civicaitools.cited-values"].values[].places[]
- **values:** A list of at least one place, in the order the places stand in the answer text. Each place is [start, end], two whole numbers: offsets into the UTF-8 bytes of output, start counted from 0 and end the offset just past the figure's last byte, so end less start is the length of shown in bytes. The bytes of output from start to end are exactly shown. No two places of this list overlap, in one entry or in two. A value the answer gives twice has two places. Where output is a BlobRef, the offsets are into the bytes the BlobRef names.
- **absent:** Present on every entry of the list, with at least one place. Absent wherever the list itself is absent (see citedValues.values).
- **carriedBy:** No fixture or published record carries it when this draft was written.
- **sentence (draft for G0b):** Where the cited figure stands: a host draws the entry's mark and number on exactly these bytes of the answer text, once for each place. Where the bytes at a place are not the entry's shown text, a host draws no mark for that entry and says that the record's cited values do not match its answer text. Absent: nothing.
- **class:** may-show

#### `trace.synthesisSpan.outputWrittenHash`

- **path:** trace.resourceSpans[].scopeSpans[].spans[name="synthesis"].attributes[key="output.written_hash"]
- **values:** 64 lowercase hex characters: the SHA-256 of the answer text as the model wrote it, on a record whose answer text the site that ran the question changed. This row names three ways the site changes the model's text: it writes a cited value's shown text where the model wrote a reference to that value; it takes out a copy of that value which the model typed directly before the reference; and it takes out a reference it could not resolve. The third can happen in an answer with no cited value, so a record can carry this attribute and no cited value. About any other change the site made to the text, this row states nothing. The record does not hold the text as written: output is the text after the site's changes, and the same span's output.hash is the SHA-256 of output, so on a record that carries this attribute the two hashes differ. The places of the cited values say where the site wrote those values, and say nothing of where it took text out.
- **absent:** Absent when the site changed nothing in the model's text. An answer with no cited value is not always such an answer: one from which the site took out a reference it could not resolve carries the attribute. Absent also on every record published before the producer wrote the attribute. The record does not say which of those is the case, so absent reads as not stated: a host says nothing about a text as written, and does not state that the site changed nothing.
- **carriedBy:** No fixture or published record carries it when this draft was written. In the five fixture records of the reference host at website 587183a, output.hash is the SHA-256 of output.
- **sentence (draft for G0b):** May be shown with the record's trace: 'The site that ran this question changed the answer text after the model wrote it. The text as the model wrote it is not in this record. Its SHA-256 is {hex short}.' Absent: nothing.
- **class:** may-show

**One never-carried entry, as drafted** (the bundle's `neverCarried` shape, `id`, `fact`, `rule`; card CV1a-9 asks whether CV1b adds it).

#### `citedValues.writtenText` (never carried)

- **fact (draft for G0b):** The answer text as the model wrote it, on a record whose answer text the site changed.
- **rule (draft for G0b):** Never enters such a record. output is the text after the site's changes, and the trace states the written text's SHA-256 alone (see trace.synthesisSpan.outputWrittenHash). No host rebuilds the written text from output and the cited values, and none presents a rebuilt text as the model's.

**One never-carried entry drafted for one ruling only, and not recommended** (cards CV1a-9 and CV1a-11).

#### `citedValues.result` (never carried, on a condition)

- **condition:** Only if card CV1a-11 is ruled A and its option B is closed: the record then never keeps a row of a result. Under B the record keeps whole cited rows and this entry is false; while B is open it is left out.
- **fact (draft for G0b):** The result a cited value was read from: the rows a source returned to the call.
- **rule (draft for G0b):** Never enters a record of this subtype. The record keeps that result's SHA-256 and its row count, and of its rows only the cells the list names. No host shows a row, or another cell of a cited row, as if the record carried it. A host that shows more of the result asks the source again, and says that the source may answer differently now.

<!-- ROWS:END -->

### 5.3 Rows CV1b will also need, not drafted here

Their shape waits on a card or on CV2's contract.

| Row | Waits on | Precedent |
|---|---|---|
| The citing step's span: its operation type, and that no host shows the call as a call to a source (class `shows`) | Card CV1a-10 | `trace.presentSpan.operationType` in revision 6 |
| The citing step's outcome on its span, and the same in the graph | Card CV1a-10 | `trace.presentSpan.presentOutcome`, `civic.presentOutcome` |
| `environment.toolDefinitions`, `civic.toolName`, `civic.operationType`, `civic.sourceId`: each names the site's own steps, and gains the citing step | CV2's tool name | revision 6 changed these four and `trace.loadSpan.operationType` for the present step |
| The row for whatever of a cited row the record keeps | Card CV1a-11, ruled B or C | none |
| The never-carried entry for the result | Card CV1a-11, ruled A with B closed | drafted in section 5.2, on that condition |

### 5.4 Which draft strings follow a card

Each line of this table is a choice the rows make. Each is a card; none is settled by its row.

| If this is ruled otherwise | These change |
|---|---|
| CV1a-1, the key or the container | every `path`; the key's name in the list's absence rule |
| CV1a-5, the unit of a place | `places`' values; `shown`'s last sentence |
| CV1a-6, the number | `n`'s values ("the numbers rise in the order in which the entries' figures first stand"); the list's "in the order of their numbers" stays |
| CV1a-7, which cells may be cited | `value`'s values |
| CV1a-8, the trace attribute | the ninth row's `path`, values, absence rule and sentence; the never-carried entry for the written text |
| CV1a-9, classes and never-carried entries | each `class`; the never-carried entry |
| CV1a-11, whether the record keeps a cited row | ruled A with B closed, CV1b adds the conditional never-carried entry; ruled B, a row is drafted for the kept rows, and `row`'s and `value`'s words on what the list does not hold stay true |
| CV1a-13, the members' names and the rows' ids | every `id` and `path`; the list's "{ n, value, shown, call, row, column, places }" |
| CV1a-14, a row the AI was not shown | `row`'s "the number the site showed the model beside that row"; the list's "by the number the site showed beside it" |

Four more lines rest on something CV2 or CV-2 has yet to fix. They are dependencies, not choices of this note:

| If this turns out otherwise | These change |
|---|---|
| CV2's loop hashes a result with the site's row numbers in it (section 1.2) | `value`'s "that result's SHA-256, as tool.response_hash"; the fourth check of section 1.4 |
| CV2's contract names another change the site makes to the AI's text in CV-1 | the ninth row's "This row names three ways": CV1b adds the fourth to the row. As reworded in the second fold the row is not made false by it. |
| CV-2 writes a computed or a stated figure into the answer text (section 6's shape) | nothing in the ninth row as reworded in the second fold. Under the first fold's words ("in three ways and in no other", and its absence rule) that would be `civicaitools-v2` (card CV1a-4). |
| CV-2 puts an entry with no place into `values` (section 6) | `places`' "at least one place"; that would be `civicaitools-v2` |

### 5.5 For G0b

- **Every `sentence`, `values`, `absent`, `fact` and `rule` above is a draft.** None has been through a research
  check. CV1b uses the words G0b rules.
- **"The AI" or "the model".** The anchor's reader tables say "the AI". The bundle's rows say "the model"
  throughout. The drafts follow the bundle.
- **"Figure".** The anchor's words are about figures. The step reads any cell, and 88 of the sitting's 597
  references cite text, a date or a timestamp (`REPORT:741`). The list's sentence says "cited figures" because
  CV1's third criterion does. Card CV1a-7 bears on whether that word is true of every record.
- **"Listed here".** The list's sentence counts "the {count} cited figures listed here", so that the count stays
  true of a record that later holds other kinds of cited figure (section 6).
- **"Took out".** The trace attribute's row says the site "takes out" a typed copy of a value and a reference it
  could not resolve. Those are this note's words for two acts CV2 has yet to build.
- **The detail's labels** ("As the source returned it", "Returned by", "Row … of the … rows returned", "Column") are
  this note's, written so each row has a sentence. The words memo owns them.

## 6. How CV-2 would extend the list

Hypotheses only. CV-2 is chartered at CV-1's close; its starting hypothesis is G1-4 = B with the owner's notes: a
computed figure is calculated in the notebook and cited from it, in a Sandbox session, with a treatment that tells a
cited value from a cited computed figure.

**The constraint.** The subtype's name moves to `v2` "when a declared field changes meaning, is removed, or a v1
reader statement (§4) would be false of the record" (`ADR38:66`). So CV-2 may add, and may not make a statement of a
v1 row false of any record.

**The shape** (card CV1a-4, option A): CV-2 adds lists beside `values`, under the same key, and leaves `values`
alone.

```
extensions["org.civicaitools.cited-values"] = {
  values:   [ { n, value, shown, call, row, column, places } ],     // v1, unchanged: every entry stands in the answer
  computed: [ { n, shown, formula, from: [ … ], places, … } ],      // CV-2: a figure computed from cells of results
  stated:   [ { n, name, value, shown, places } ]                   // CV-2: a figure the site itself stated, by name
}
```

**Each drafted statement, read against that shape.** The first version of this note named three statements an
extension could break and recommended this shape as keeping them. The check found that the shape would have made
other statements of the first version's rows false, which the version rule calls `v2`. The table takes each
statement the check named and four more the fold found, says whether the shape would make the first version's words
false of a record, and gives what the fold drafts instead.

| The first version's statement | Would the shape make it false of a record? | The fold |
|---|---|---|
| The list's absence rule: with no cited value "the whole org.civicaitools.cited-values key is absent" | **Yes.** A map answer that cites only the site's own stated counts, the anchor's second carrier (`ANCHOR:308`), would carry the key, with `stated`, and no cited value. | Reworded: the list is absent, never present and empty; the key is absent wherever it would hold no member. |
| Each field's absence rule: "Absent only where the whole org.civicaitools.cited-values key is absent" | **Yes,** of the same record. | Reworded: "Absent wherever the list itself is absent". |
| `places`: every entry has "at least one place" | **Yes, as this section was first written.** It made each number a computed figure is computed from an entry of `values`, and an input the answer never shows has no place. | The statement stays. The shape moves: an input the answer does not show is not an entry of `values` (below). |
| `n`: "The numbers run from 1 in the order in which the figures first stand in the answer text, and none is skipped" | **Yes.** One sequence of numbers across the lists leaves gaps among the numbers of `values`. | Reworded: within this list the numbers rise in that order; a number no entry of this list carries states nothing. |
| `n`'s sentence: "A host shows no number beside a figure the list does not hold" | **Yes.** A later host shows a number beside a computed figure. | Reworded: "A host shows this number only beside the figure at this entry's places." |
| The list: of a number no place covers, "the record does not say where such a number came from" | **Yes.** A later list would say where a computed figure came from. | Reworded: "About a number in output that no place of this list covers, this list states nothing." |
| `places`: "No two places of the record overlap" | Not if CV-2's producer keeps it so. But the row spoke for lists it does not define. | Reworded: "No two places of this list overlap". |
| The list's sentence: "each of the {count} cited figures" | **In part.** A v1 host would count this list's entries in an answer that holds other cited figures. | Reworded: "each of the {count} cited figures listed here". |
| The list: every key on every entry; each entry a cell of a result a source returned | No under A. Yes under B (card CV1a-4). | Unchanged. |
| `n`: "No two entries of this key share one" | No under A, with one sequence of numbers. | Unchanged. |

The phase's rows check refuses the first version's wording in six of these lines (the two absence rules, the two
statements about `n`, the uncovered number, and the places of the record), and fails on the first version of the
rows for each (the rows check's output on the first version). It also requires that the `places` row keep "at least one place".

**The ninth row, read in the second fold.** The table above never read the trace attribute's row, and the first
fold's words for it broke the same rule. Under the shape, a `computed` and a `stated` entry each have `shown` and
`places`, so the site writes those figures into `output` as it writes a cited value's. The record that shows it is
the one the table's first line names: a map answer that cites only the site's own stated counts (`ANCHOR:308`). It
has no cited value and no reference the site could not resolve, the site wrote into it, and it carries the
attribute.

| The first fold's statement, on the ninth row | Would the shape make it false of a record? | The second fold |
|---|---|---|
| values: "The site changes the model's text in three ways and in no other" | **Yes.** Writing a computed or a stated figure in is a fourth way. | Reworded: "This row names three ways the site changes the model's text", and "About any other change the site made to the text, this row states nothing." |
| absent: the site changed nothing "for an answer with no cited value in which the model wrote no reference the site could not resolve" | **Yes,** of the record above. | Reworded: "An answer with no cited value is not always such an answer: one from which the site took out a reference it could not resolve carries the attribute." |
| values: "The places of the cited values say where the site wrote" | **Yes, read as every place the site wrote.** The place of a computed or a stated figure is in another list. | Reworded: "say where the site wrote those values". |
| values: "nothing in the record says where it took text out" | Not under the shape as drawn. But the row spoke for lists it does not define. | Reworded: the places of the cited values "say nothing of where it took text out". |
| values: `output` "is the text after those changes" | No: it is the text after those changes and any other. | Reworded for plainness: "after the site's changes". |
| values: the attribute is the hash of the text as the model wrote it, on a record whose text the site changed; on such a record the two hashes differ. The sentence: "The site that ran this question changed the answer text after the model wrote it." The never-carried entry for the written text. | No. | Unchanged. |

A false v1 reader statement is `civicaitools-v2` (`ADR38:66`), so the first fold's row would have forced a new
subtype name on the first record with a computed or a stated figure. The reworded row is true of the four cases of
section 1.3 and of that record. It does not name the key, so it holds under card CV1a-4's option C as under A.
The phase's rows check now refuses the first fold's wording in the first three lines of this table and the re-check's
planted sentence, "No figure in output other than a cited value's shown text was written by the site"
(the rows check's outputs on the first fold's rows and on the planted sentence).

**What the rewording gives up, stated exactly.** *Corrected in the second fold:* this section and the first fold's
report said no row now promised that a record with no cited value has no key. One row still does, of CV-1's
records.

- **The key.** The list's absence rule says the list is absent with no cited value, and that the key "is absent
  too wherever it would hold no member". On a record whose key could hold nothing but `values`, which is every
  record CV-1's producer writes, the two together still say that a record with no cited value has no key. CV2's
  criterion says the same (`ANCHOR:514`). What no row says any longer is that this holds of every record: a later
  record whose key holds another list carries the key with no cited value.
- **The numbers.** No row promises that the numbers run from 1 with none skipped. Under card CV1a-6 B, CV-1's
  producer numbers so. That is its behaviour and not the bundle's statement.
- **The site's changes** (second fold). The ninth row no longer says that the three changes it names are the only
  ones, or that an answer with no cited value and no unresolved reference is unchanged. Under the rulings as they
  stand both hold of every record CV-1's producer writes (section 9, item 16). They are its behaviour and not the
  bundle's statement.

That is the trade on card CV1a-4.

- **A computed figure** carries its formula and what it was computed from, as the anchor's outline has it. Where an
  input is itself shown in the answer, `from` can name it by the number of its entry in `values`. **An input the
  answer does not show is not an entry of `values`:** it has no place, and the v1 row says every entry has one.
  CV-2 carries such an input inside the computed entry, or in a list of its own, by call, row and column; which is
  CV-2's to define. Under G1-4 = B the entry would also name where in the notebook it was computed; that member is
  CV-2's to define, and a standard session, which has no notebook, is CV-2's to answer.
- **A figure the site itself stated** is the anchor's second carrier (premise 8): a map's counts, named, not located
  by call, row and column. Its name points into what the record already holds beside the format asked, the
  output-format extension's `counts`.
- **One sequence of numbers** runs across the lists, so a mark's number names one entry. That is why the v1 row for
  `n` says "No two entries of this key share one", not "of this list", and why it no longer says the numbers of
  this list have no gap.
- **A host tells the kinds apart by the list an entry is in,** which gives the owner's "slightly different visual
  treatment" something in the record to stand on.
- **A v1 reader of a CV-2 record** reads `values` and, with the words of the two folds, is told nothing false by
  the nine rows drafted here, as far as the tables above read them. After the first fold that was not so: the
  ninth row was false of such a record. The reader does not see the computed figures; their absence from its page
  says nothing, which is what `may-show` means.

Each added list is an added entry with an absence rule: `v1` under the version rule (`ADR38:67`), a bundle
revision, as CV1b is. **Not measured:** no CV-2 record and no CV-2 row exists. The table reads drafted words against
a hypothesised shape, and a statement it calls safe is safe only against that shape.

## 7. Cards

Each card is a choice this note makes or an open question it found. The recommendation is the note's; the ruling is
the seat's or the owner's.

### CV1a-1. The extension's key, and the list's container

The record needs a key under `extensions`, and the list sits in it directly or inside an object.

- **A (recommended).** `org.civicaitools.cited-values`, an object with one member, `values`, the list.
- **B.** `org.civicaitools.citations`, the same container.
- **C.** A member of the existing `org.civicaitools.output-format` key.
- **D.** Key A, with the list as the key's value and no object around it.

**Why A.** The anchor's name for the thing is "cited values"; the form follows the existing keys (`REG:33`). "Citation"
is already the guidance's word for naming a dataset (the anchor's premise 2), and the specification's for the
citation graph between nodes (`SPEC:1180`).
C fails on the design: the step is offered whenever the instance setting is on, whatever format the run was asked
in (the anchor's design item 1), and a run asked in no format carries no output-format key (`REC:11`). An object
lets CV-2 add a list beside `values` without touching it (section 6); D closes that.
*Reworded in the fold:* the first version called C's failure "a ruled fact" about an "Auto" run. The G1 rulings speak
of standard and Sandbox sessions (anchor comment 7388373783) and of no format. The recommendation did not move.

**The trade.** A costs one level of nesting in every path. Renaming the key later is a `v2` change.

### CV1a-2. Where this note lands in the hub

The hub has three homes a note could take:

- ADRs, "Numbered, immutable records of settled project decisions" (`ADRREADME:3`);
- architecture documents, among them the specification and the open questions;
- `docs/research/`, "Point-in-time research documents. Each file carries its own status line; none of these is a
  decision — decisions land in" the ADRs and the open-questions registry (`RESEARCH:3`).

Each bundle revision so far is recorded as an amendment to ADR-0038 (`ADR38:183`, `ADR38:247`, `ADR38:299`,
`ADR38:356`). An open question's entry carries dated status notes, and the one this card takes as its precedent
points to a study in `docs/research/` and to the ADR that decided (`OQ:56`).

- **A.** Three places. This note as `docs/architecture/cited-values.md`, a design note. A dated status note under Q5
  in `open-questions.md` pointing to its section 4. And CV1b's amendment to ADR-0038 for the bundle revision, as
  revisions 2 to 5 have, citing the note.
- **B.** A new ADR for cited values, with section 4 as a consequence, and the ADR-0038 amendment.
- **C.** No separate file: the note's content inside the ADR-0038 amendment, and the Q5 status note.
- **D (recommended).** A's three places, with the note in `docs/research/` under a status line, listed in that
  directory's README as its other files are.

**Moved in the fold, from A to D.** The first version said the hub had no directory of design notes, and gave "no
status line or lifecycle" as A's trade. The check found the directory it had not read. `docs/research/` already
holds point-in-time documents that are not decisions, each with a status line, and the precedent this card cites
(`OQ:56`) is that same arrangement: a study there, a status note under the open question, and the decision in an
ADR.

**Why D.** The note decides nothing normative and settles nothing about typed claims, so it is not an ADR's one
decision. The rulings it rests on are the revision's, and ADR-0038's amendment is where a revision's rulings go.
Q5's entry is where a reader looking for the state of typed claims will look. D gives the note the status line A
lacked without implying a decision.

**The trade.** The directory's other files are evaluations and studies, and this is a design note that a bundle
revision cites for its reasons; a reader of the specification looks in `docs/architecture/` first, which is A's
case. B gives the note a status and a lifecycle and implies a decision the sprint did not take. C keeps one record
and buries the specification note in a producer profile's ADR.

### CV1a-3. Which bundles carry the rows

The hub has one bundle, `civicaitools-v1`. The anchor: "The rows go into every bundle that a record carrying cited
values can declare: v1, and v2 once it exists."

- **A (recommended).** `civicaitools-v1` now. A later subtype's bundle carries the same rows from its first revision
  if its producer writes the key, copied into that bundle, which is pinned by its own digest.
- **B.** `civicaitools-v1` only; a later bundle refers to it.
- **C.** A shared file both bundles include.

**Why A.** A bundle is one file pinned by its bytes (`PROF:95`, `PROF:96`), and none of its fifteen top-level members
refers to another bundle or to a shared file (the bundle reader's list of the bundle's top-level members). A is the anchor's sentence.

**The trade.** Two copies of the words can drift. The second bundle's revision re-checks them against the first.

### CV1a-4. How CV-2 extends the list

Section 6.

- **A (recommended).** Lists beside `values` under the same key, one sequence of numbers. An input of a computed
  figure that the answer does not show is never an entry of `values`.
- **B.** One list; each entry carries a `kind`, and the members that do not apply are absent.
- **C.** A second extension key for computed and stated figures.

**Moved in the fold, in its detail and not in its letter.** The first version recommended A as a shape that left
every v1 statement true. It did not. As section 6 then drew it, A made four statements of the first version's rows
false of a CV-2 record, by the check's reading: the list's absence rule, each field's absence rule, `places`' "at
least one place" and `n`'s "none is skipped". The fold found two more (section 6's table). A false v1 reader
statement is `civicaitools-v2` (`ADR38:66`). The fold keeps A and changes
two things so that it holds: the v1 rows now speak for the list and not for the key (section 6's table), and A
keeps an unshown input out of `values`.

**Why A.** B makes "every key is on every entry" false of a CV-2 record, which is `v2`. C splits one sequence of
numbers and one set of places across two keys, so no single row can say that numbers are unique or that places do
not overlap. With the fold's wording the v1 rows stay true under A and under C alike, so CV-1 closes neither.

**The second fold: the recommendation did not move; the ninth row joined the rewording.** The re-check found that
the first fold's row for the trace attribute was false of a record with A's shape: it said the site changes the
text "in three ways and in no other", and that an answer with no cited value and no unresolved reference is
unchanged, and under A the site also writes computed and stated figures in. The row is reworded to name the three
changes and state nothing of any other (section 6's second table). Nothing drafted now needs `civicaitools-v2`
under A, as far as section 6 reads the rows.

**The trade, stated exactly** (corrected in the second fold; the first fold said no row promised the first of
these at all). The reworded rows give up three statements about every later record. Each still holds of the
records CV-1's producer writes:

- *No cited value, no key.* The list's row still says the key is absent wherever it would hold no member, so on a
  CV-1 record, whose key holds nothing but `values`, no cited value still means no key. The rows no longer say so
  of a record whose key holds another list.
- *Numbers from 1 with no gap.* No row says it. CV-1's producer numbers so under card CV1a-6 B.
- *The site's changes are the three named, and no others.* No row says it. Under the rulings as they stand CV-1's
  producer makes those three and no other (section 9, item 16).

**The other course** is to keep the stronger words, the first version's for the list and the first fold's for the
trace attribute, and accept that A's first added list is `civicaitools-v2`: a new subtype name, a new bundle and
a new verifier row, for one added list. A reader that wants every cited thing in reading order merges the lists
by place. This is a hypothesis for CV-2's charter; what it asks of CV-1 is the object around the list (CV1a-1) and
the rows' wording.

### CV1a-5. The unit of a figure's place

A place is two offsets into the answer text. The text holds characters outside ASCII in 24 of the sitting's 41 citing
runs, and in 21 of them a place's offsets differ between units (the phase's list census).

- **A (recommended).** Offsets into the UTF-8 bytes of `output`, start from 0, end just past the figure.
- **B.** Offsets in UTF-16 code units, as a JavaScript string counts.
- **C.** Offsets in Unicode code points.

**Why A.** The record's hashes are over bytes. The specification's own span of an output is a byte range
(`SPEC:1353`), so a place could become a `ts:sourceOutputSpan` unchanged. A reader in any language can check "the
bytes at the place are `shown`" without knowing how the producer's language counts.

**The trade.** The site's own code and a browser slice strings in UTF-16 units, so the renderer converts, and a
conversion error marks the wrong text; the check above catches it. B is what the trace already does for
`output.length` (`LOOP:1734`) and what `tool.response_size_bytes` holds despite its name (`LOOP:1470`), and it ties
the record to one language's string model.

**Also on this card:** one place for each entry, or a list. In the sitting 21 of 335 values stand in more than one
place. The drafts use a list, `places`, with one entry for each number.

### CV1a-6. The number, and a citation the answer never uses

The step numbers locations as it accepts them. The answer may use them in another order (14 of 41 runs), skip one
(2 of 41), or never use one (11 accepted citations, in 2 runs by number; 16 over both ways, `REPORT:748`).

- **A.** The record keeps the step's numbers. A citation with no place is not in the list.
- **B (recommended).** The site renumbers from 1 in the order the figures first stand in the answer text. A citation
  with no place is not in the list.
- **C.** The step's numbers; a citation with no place is in the list, with an empty `places`.

**Why B.** The reader's view puts a small number beside each figure and the same numbers in a list under the answer.
Under A a reader meets 3, 1, 2, or 1, 2, 4. The AI's reference is not in the record, so nothing a reader holds
disagrees with the new number.

**The trade.** B is one more change the site makes between the AI's text and `output`, and the number in the record
is no longer the number in the step's reply to the AI, which matters only to someone replaying the trace. C keeps
the step's whole outcome in the list and breaks "at least one place", and with it the list's meaning as the figures
of the answer.

### CV1a-7. Which cells may be cited, and how the value is written

The harness accepted any cell that is not null (`CITE:195`). Every accepted value in the sitting was text, and every
cited call, under both ways of naming a row, was to one tool of one source (the phase's second census). The whole results
of the calls cited by number also hold 25 cells that are objects, of 5,853; that count is of naming by number alone.

- **A (recommended).** Text, a number, true or false. A list or an object is refused. Text stays text; a number is
  recorded as the site's JSON parser read it.
- **B.** Always text: the cell's text, or for a number the digits exactly as the source wrote them.
- **C.** Figures only: a cell that does not read as a number or a date is refused.

**Why A.** It records what was returned in the type it was returned in, and needs no scanner of the result's raw
text. C would refuse the label cells that say what a row is (section 3.1), which some models already cite.

**The trade.** Under A a number a source writes with more digits than a double holds is recorded as the nearest
double, and the row says so; B avoids that and needs the raw token. Under A the word "figure" in the reader's
sentences is not true of every cited value. **Not measured:** a source that returns numbers as JSON numbers.

### CV1a-8. The trace attribute: its name, when it is present, and `output.length`

Section 1.3.

- **A (recommended).** `output.written_hash` on the synthesis span, present whenever the site changed the AI's text
  and absent otherwise. `output.hash` and `output.length` both keep describing the record's `output`.
- **B.** The same, and a second new attribute for the written text's length.
- **C.** `output.hash` becomes the hash of the AI's text, and a new attribute holds the hash of the record's
  `output`.
- **D.** As A, but present only on a record that has the list.

**Why A.** `output.hash` then still equals the hash of the content a reader holds, as in the five fixtures. Tying
presence to "the site changed the text" and not to "the list exists" covers a run where the site took out a
reference it could not resolve and cited nothing (8 runs of the sitting's 58 with no accepted citation). Under D the
site would change the AI's text in such a run and the record would say nothing of it.

**What A means for the rows, stated in the fold.** Under A the ninth row is not absent on every record with no
cited value: the record of such a run carries it. The first version's row called the attribute the hash of the text
"before the site … set the cited figures in", which is false of that record, left out what G1-5 = A takes out, and
sat under two sentences that called all nine rows absent with no cited value. The fold rewrites the row over the four
cases of section 1.3. **The recommendation did not move.** The anchor's criterion for CV1 is about the rows for the
fields of the list (`ANCHOR:496`), and those eight are absent with no cited value. Whether a ninth row may be
present then is this card's question to the seat.

**A tension in the anchor that A leans on.** Four lines of the anchor bear on an answer in which the AI wrote a
reference and the site accepted no citation, as in the 8 runs:

| The anchor | Its words | In such an answer |
|---|---|---|
| CV2's criterion, `ANCHOR:512` | "No reference the site could not resolve appears in any delivered answer" | the site takes the reference out, so it changes the text |
| CV2's criterion, `ANCHOR:514` | "An answer with no citation is delivered as the base delivers it, and its record has no cited-values key" | the site changes nothing; the base would deliver the reference the AI wrote |
| Every phase's criterion, `ANCHOR:546`, `ANCHOR:547` | "A record whose answer cites nothing never changes" | the record is the base's; under A its `output` and its trace both differ |
| What an API client sees, `ANCHOR:63` | "A record whose answer cites nothing has no such key, and its bytes do not change" | the same; a trace attribute changes its bytes |

**A takes `ANCHOR:512` to govern.** One line reads for that and three read against it. A's ground is that
`ANCHOR:512` is the one line written for this case, and the other three speak of an answer that cites nothing
without saying whether the AI wrote a reference in it. That is a reading, and the seat's to rule. If `ANCHOR:514`
governs, with the two lines beside it, the site changes nothing in such an answer, the second case of section 1.3
never arises, and A and D are the same.

**Stated in the second fold.** The first fold showed two of the four lines here and named the governing one "the
second" on this card and "the first" in section 9; both meant `ANCHOR:512`. The ninth row was also reworded, to
stay true of a record with CV-2's shape (section 6). **The recommendation did not move.**

**The trade.** The name is this note's placeholder; CV2's contract owns it, and the ninth draft row follows it. C is
what the anchor's design item 5 rules out.

**Also on this card, for CV2:** nothing reads `output.hash` today (section 1.3). Once the site writes into the
answer, that equality is the one tie between a record's answer text and its trace. Whether the packager or the
verifier checks it is not this note's to settle.

### CV1a-9. The rows' classes, and the never-carried entries

- **A (recommended).** All nine rows `may-show`. Add one never-carried entry now: the answer text as the model
  wrote it, on a record whose text the site changed. Add the entry for the result a value was read from only if
  card CV1a-11 is ruled A with its option B closed.
- **B.** The list's row `shows`; the rest `may-show`.
- **C.** A, with no never-carried entry at all.
- **D.** Both never-carried entries now, as the first version recommended.

**Moved in the fold, from D to A.** The first version recommended both entries now, while card CV1a-11 said that
keeping nothing of a cited row now "does not close" keeping the whole row later. Both cannot stand. The entry for
the result says the record keeps "of its rows only the cells the list names". Under CV1a-11's option B the record
keeps whole cited rows, so the entry would be false of such a record. A never-carried entry is "the profile's
strongest reader statement" (`ADR38:113`), and a false v1 reader statement is `civicaitools-v2` (`ADR38:66`). So
the entry waits on CV1a-11, and section 5.2 drafts it under that condition. Two rows were reworded for the same
reason: `row` and `value` now say what the list does not hold, not what the record never holds.

**Why A.** `shows` is defined for "A host that shows the sources a run reached". The answer text of a cited record
reads as a normal answer without the list, so a page that omits the list says nothing false, which is `may-show`.
The parked revision 6 classes its extension rows the same way. The entry for the written text states, in the
bundle's own form, a thing a reader is likely to assume the record holds.

**The trade.** Under A a host may show a cited record's answer with no marks, and its reader cannot tell cited
figures from typed ones, as today. A never-carried entry binds every later revision: once the bundle says the
written text never enters such a record, keeping that text later is `civicaitools-v2`. Keeping a hash and not the
text is the ruled design (the anchor's design item 5); C promises nothing and gives up the reader statement. The
row for the citing step's span is a different case and would be `shows` (section 5.3).

### CV1a-10. How the citing step is recorded, and what that asks of the hub

CV2's criterion: "The citing step is recorded as a call and a span of its own and is never sent to a source." The
hub's harness, which builds the record's graph, reads three kinds of step as the site's own: a load, a search and a
present step (`PROV:545`). A present span is known by its operation type (`PRESENT:24`) and may not carry a source's
attributes (`PRESENT:35`). Any other tool call is given a source (`PROV:656`).

- **A (recommended).** An operation type of its own. The hub's harness learns it, as it learned the present step:
  a harness release and an amendment to ADR-0033, before or with CV1b. The bundle gains the span's rows.
- **B.** Recorded as `present_result`, as the CV0 harness ran it. No harness change.
- **C.** CV1b ships the list's rows only. The span's rows follow in a later revision, when CV2's contract has
  settled the type.

**What the anchor says, and on what condition it holds.** Premise 9: "CV2's citing step is recorded as a call and a
span, as the map's step is, so the step exists" (`ANCHOR:329`), and "So CV1b is a hub pull request, a patch tag and
a pin" (`ANCHOR:336`). The second sentence holds under B, where the step is recorded in the map step's own operation
type. Under A it holds for the bundle and leaves out what the harness needs first. So the claim is conditional. The
first version labelled it failed; section 8 now lists it as holding on a condition.

**The precedent, measured** (the phase's read of revision 6's commits; section 5.1). The map's step took A's road: the
harness's reading of a present span and ADR-0033's amendment 6 merged as hub pull request npstorey/civic-ai-tools#339, harness 0.16.0 was
released as npstorey/civic-ai-tools#340, and both were on `main` before revision 6's rows, which are still parked. And "a pin" is two
things on the verifier's side: a patch release (`ADR38:67`) and a new byte-identical copy of the bundle for its
test (`PTEST:5`, `PTEST:22`).

**Why A.** Under B a map run cannot offer both steps, since the loop admits one present step (`LOOP:464`,
`LOOP:224`); revision 6's present rows, which say the step's arguments are a result and a label, would be false of
a citing call; and a host could tell the two only by a tool's name.

**The trade.** A adds a hub phase the anchor's table does not list: a harness change, an ADR-0033 amendment and a
harness release ahead of the span's rows, as the map's step had. The website cannot record a citing step until
that release is out. C keeps CV1b small and makes two bundle revisions of one. **This is the seat's to order.**

### CV1a-11. Whether the record keeps anything of a cited row beside the cited cell

Section 3.1. The ruled list holds a row's position and nothing that says what the row is, under either way of
naming a row; naming by number also takes the row's label out of the citing call's own arguments. No surface of the
site holds the row: not a published record's page, and not the live page (section 1.4). The anchor tells a reader
to check a sentence against its row "by opening the citation".

- **A (recommended for CV1b's rows now).** Nothing more, as the anchor's design item 4 lists. The anchor's sentence
  is reworded: from the record, a reader checks a sentence against the call's arguments and the row's position.
- **B (recommended to put to the owner before CV2's contract issues).** The record also keeps each cited row whole,
  once, beside the list.
- **C.** The AI may name a label column for a citation, and the site reads that cell too.

**Measured for B** (the phase's second census): over the sitting's 41 citing runs, the 261 cited rows are 41,732 characters
of JSON, a mean of 1,018 a run beside a list of 881, and 6,797 in the largest run. 18 of the 261 rows have more than
10 columns, and one has 95.

**Why A now, and B to the owner.** A is the ruled list and blocks nothing. B is what makes the reader's check
possible, on the live page and on a published record's page alike; neither holds a row today.

**A now does not close B, on one condition the fold adds.** CV1b adds no never-carried entry that says the record
keeps nothing of a cited row (card CV1a-9). With such an entry in the bundle, B would make a v1 reader statement
false and would be `civicaitools-v2` (`ADR38:66`, `ADR38:113`). The first version drafted that entry and said on
this card that A did not close B; the two disagreed. The drafted rows are now worded to stay true under B: they say
what the list does not hold. Rows for the kept cited rows are then an added entry with an absence rule, `v1`. If
the owner rules A and closes B, the conditional entry of section 5.2 can be added. **The two recommendations on
this card did not move.**

**The trade.** B publishes, in a signed record, cells of a source's row that the answer never mentioned; a dataset's
rows can name a business or a person, and a wide row carries many columns. C rests on advice, and the map sprint
measured the limit of advice. Under A the mark on a published record leads to a position in a result no reader
holds.

### CV1a-12. The record's `output`, against the specification's three statements about it

Under G0-5 = A, in a record with cited values, `output` is the assistant's text as the site changed it: figures set
in at the places the list names, a typed copy of a value taken out under G1-5 = A, and an unresolved reference taken
out. The anchor measured none of the specification's statements about `output`.

**What the specification says of `output`,** at hub `119f5114`:

1. **Its definition.** "The assistant's final response text, or a BlobRef" (`SPEC:439`). An extension "MUST NOT
   change the meaning of fields defined in this specification" (`SPEC:515`). The record's graph says the same in
   its own terms: the output was generated by the synthesis, and the synthesis is associated with the model
   (`PROV:749`, `PROV:735`). It has no activity for the site's writing.
2. **Requirement 5 of the full-text content profile.** `output` is section F of that profile, "The rendered answer"
   (`SPEC:796`), and it "MUST be present (inline or BlobRef) and MUST be the rendered output of executing the
   notebook against the documented runtime at publish time" (`SPEC:807`). A package that fails one of the profile's
   requirements is reported "malformed-for-`datHere`" (`SPEC:811`). Nothing tests this one: the profile's
   requirements 3 to 6 "are producer obligations that no v0.1 check tests" (`SPEC:813`). *The check found this
   statement; the first version did not read it.*
3. **The capture label.** Every record the site's publish dialog makes carries `chat-flow-stream` (`DIALOG:326`),
   which the specification defines as "the publishing platform captured the bytes as the model streamed to the
   calling client. Verbatim by construction at the wire layer" (`SPEC:753`). *Found in the fold; neither the first
   version nor the check read it.*

**Which line makes a full-text record of this subtype carry that profile.** The check cited `SPEC:783`. That line
is one long paragraph. It opens as the general introduction to content profiles, and its last sentence is the one
that binds: a record of this subtype "carries the `datHere` content profile (a full-text record, bound by
§8.7.1-§8.7.4) or the `default` one (a hash-only record)". Three other places say the same:

- the profile's requirements bind "A conformant `datHere`-content-profile package" (`SPEC:801`) and "apply only
  when `metadata.contentProfile == "datHere"`" (`SPEC:811`), so it is the label that binds;
- ADR-0038 says of the label that it is "carried by a full-text record, whose §8.7 requirements stay binding on it"
  (`ADR38:58`);
- the site's publish dialog sets the label whenever the reader publishes the full text of the question
  (`DIALOG:309`).

A hash-only record carries `default`, and requirement 5 does not apply to it.

**Which fixture records carry which profile** (the phase's fixture-profile read, the five at website `587183a8`):

| | Count of 5 |
|---|---|
| Carry the `datHere` label, each with a notebook stamped `executed` | 4 |
| Carry no label, with an unstamped notebook whose answer is a markdown cell | 1 |
| Carry `default`; carry a notebook stamped `skeleton` | 0; 0 |
| Declare this subtype | 1 |
| The cell that holds the answer holds the whole of `output` in its source | 5 (a string literal in the 4 executed; verbatim in the fifth) |
| A rendered output of that cell equals `output` | 3 of the 4 executed; the fourth keeps no cell outputs |
| The answer's cell runs the model's own code | 0 |

**How the site meets requirement 5 today, and what CV2 must do to keep meeting it.**

- **A Sandbox session, whose notebook is executed.** The notebook's synthesis cell is built from the loop's final
  text (`NBROUTE:490`; `SYNTH:56`, `SYNTH:208`). The cell renders that text from a string literal, alone or as the
  fallback behind the model's own code (`NBPROMPT:363`, `NBPROMPT:391`). The same variable is sent on as the
  record's answer (`NBROUTE:579`). So `output` is what the notebook renders because the two are one text.
  **CV2's requirement:** the site writes the figures in before the notebook is built, so that the text handed to
  the synthesis cell and the text published as `output` are still one text, the one with the figures set in. A
  notebook built from the AI's text as written would render reference marks where `output` shows figures, and
  every full-text Sandbox record with a cited value would fail requirement 5. The list's places are offsets into
  that one text.
- **A standard session, whose notebook is not executed.** The notebook is built in the browser at publish, from the
  same `output` the request sends (`DIALOG:291`, `DIALOG:317`). Its answer cell is that text as markdown
  (`NOTEBOOK:541`), and it is stamped `skeleton` (`NOTEBOOK:590`). The specification admits both forms
  (`SPEC:806`), and says of a skeleton that its answer cell "carries a hardcoded markdown answer that is NOT
  re-derived from cell outputs" (`SPEC:850`). **What such a record carries:** the same text in that cell and in
  `output`, figures in place, and nothing that renders them again. CV2 adds nothing there, so long as the page
  holds one answer text.
- **A hash-only record.** The `default` profile; requirement 5 does not bind it (`SPEC:811`).

**Not measured:** a synthesis cell that runs the model's own code. No fixture has one, so whether `output` equals
what such a cell renders is unmeasured today, before any cited value. Where a reference would stand inside that
code is CV2's to settle (section 9).

**The options.**

- **A (recommended).** Read the three statements as they stand. `output` is the response text as the producer
  delivered it, which for a full-text record is what its notebook renders. The ADR-0038 amendment for CV1b's
  revision records that reading, for the definition and for the capture label. The list's row and the trace
  attribute state what the site wrote. CV2 meets requirement 5 as above. No specification text changes.
- **B.** A later specification revision words `output`, and the capture label, for a producer that sets cited
  figures into the text. That is normative text, which the anchor puts outside CV-1.
- **C.** The record's `output` keeps the AI's text with its reference marks, and a host sets the figures in when it
  draws the answer. This reopens G0-5.

**The recommendation did not move in the fold; its grounds did.** The first version's "Why A" said the
specification's readers treat `output` as bytes to hash. That left out the specification's strongest statement
about `output`, requirement 5, and it left out the capture label.

**Why A.** Requirement 5 already defines a full-text record's `output` by what the producer's notebook renders, not
by who typed each character. It supports A's reading, and it is a requirement CV2 has to meet. The specification's
other readers treat `output` as bytes to hash (`PROV:251`; verify-core's raw-bytes rule hashes it as given,
`CANON:119`). Every byte the site wrote is named by a place in a signed list, and the text as written is committed
by a hash.

**The trade.** The capture label cuts the other way. `chat-flow-stream` says the bytes are the model's, verbatim at
the wire layer, and the specification asks surfaces to show that label so that readers do not conflate "signed"
with "verbatim" (`SPEC:775`). In a cited record the bytes of `output` are not verbatim: the record keeps the hash
of the verbatim text and not the text. A reader who holds the specification and not the bundle will take every
character of `output` as the model's. A rests on a reading that the label's words do not bear on their face, and a
cold read may call it a divergence. B removes the doubt and costs a normative edit.

**A narrower form of B, and its full cost** (restated in the second fold; the first fold named this form and gave
one clause of one line for it). The form is a new value in the capture vocabulary for a text the platform changed
after capture. The specification does say the vocabulary applies "unless a subtype's guidance bundle explicitly
constrains or extends the parent vocabulary", and the same sentence ends "v0.1 has no subtype-level overrides"
(`SPEC:757`). Three more places close the bundle-only route today:

- the specification: "v0.1 verifiers resolve the vocabulary by profile type and do not check the subtype"
  (`SPEC:764`), and "The subtype row does not change the capture vocabulary, which stays the profile type's"
  (`SPEC:771`);
- verify-core: its table of capture values is keyed by profile type (`PROF:10`, `PROF:11`), and its own comment
  on the subtype table says the row "does not change the capture vocabulary" and that check #15 "reads the table
  above, not this one" (`PROF:65`, `PROF:66`);
- the site: the publish route resolves the vocabulary by profile type from verify-core's table and refuses a
  value outside it (`ROUTE:380`, `ROUTE:381`). It reaches the published verify-core package through two
  re-exports (`WEBPROF:8`, `SHIM:6`), at the version range `^0.15.4` (`PKG:36`).

So a new capture value is not a bundle edit. It is three changes: a normative edit to the specification (a new
value in the profile type's vocabulary, or the subtype-level override v0.1 does not have); a verify-core release
whose table carries the value; and a site release that takes that verify-core and sends the value. Until the
table the publish route reads carries the value, the route refuses it. The form is not narrower than B in kind:
it is still normative text, and it adds two releases.

**Not measured:** what check #15 reports for a record that carries a value outside the table, since the check
was not run; and the table inside the package version the site has installed. The table read here is
typedstandards' `main`, which is version 0.16.0 (`VCPKG:3`), outside the site's range.

**This is the owner's to rule, with G0-5 in view.**

### CV1a-13. The list's member names, and the rows' ids

The rows name the list's members `n`, `value`, `shown`, `call`, `row`, `column` and `places`, and take ids of the
form `citedValues.values.<member>`. The first version chose those names in its sentences; they are a choice. The
anchor names the seven fields in words and gives no key (`ANCHOR:385`). The harness's record called the value
`valueAsReturned` (`CITE:43`).

- **A (recommended).** The names above.
- **B.** The harness's name for the value, `valueAsReturned`; the rest as A.
- **C.** Longer names throughout, such as `number`, `valueAsReturned`, `textShown`, `callPosition`, `rowPosition`.

**Why A.** `value` and `shown` are a pair a reader meets together, and each row says what its member is. The record
already names things this briefly beside them (`queries[].resultRows`, `PACK:577`).

**The trade.** `value` does not say "as returned" and `n` does not say what it numbers, so a reader of the raw JSON
without the bundle gets less from A than from C. A name cannot change once a record carries it: renaming a member
is `civicaitools-v2`. The anchor gives the same list to API clients (`ANCHOR:62`), so CV2's contract fixes the
names for the record and the routes together. The ids follow the paths; CV1b may restyle them to the bundle's own.

### CV1a-14. A row number the AI was not shown

The loop cuts a long result for the AI and keeps the first rows (`LOOP:909`); the site reads the whole result. By
number, the harness refused a row only past the whole result (`CITE:25`, `CITE:190`). It would accept a number past
the cut, which the AI could only have counted or guessed. In the sitting 0 of 346 citations named such a row, and 1
of the 56 cited calls was cut (the phase's second census).

- **A (recommended).** The site refuses a row number it did not show the AI, with a sentence saying so and no
  number, as it answers any location that does not exist.
- **B.** The site accepts any row of the whole result, as the harness did.

**Why A.** "The AI does not count" is the design's rule for calls and for rows (`ANCHOR:372`), and the way of
naming a row that G1-1 = A ruled is the one where "the site numbers the rows in the result it shows the AI, and the
AI gives the number" (`ANCHOR:378`). A number the AI was not shown is a count.
Under A the row for `row` can say "the number the site showed the model beside that row", as the draft does.

**The trade.** Under A a value in a row past the cut cannot be cited from that call, and the AI has to ask the
source for fewer rows. Under B the draft loses "showed", and a wrong row past the cut is one that neither the AI
nor a reader saw. **Not measured:** how often a figure an answer needs sits past the cut. The first version made
this choice in a sentence; the draft is still written for A.

### For CV2's contract (found on the way; not cards)

1. **The site's row-number field must not enter the call's record.** In the worked run the harness counted it as a
   column (3 for a result whose rows have 2), because the loop received the numbered text (`ROWS:101`). The same
   would hold for the result's hash and size on its span (`LOOP:1469`, `LOOP:1470`). The `value` row and the fourth
   check of section 1.4 depend on this: they say the record holds the hash of the result the source returned.
2. **A result that already has a column with the row field's name.** The harness left it unnumbered (`WHOLE:32`).
3. **A reference with no citation behind it** leaves a place where the AI meant a figure and typed none (45 marks
   in 8 runs by number, `REPORT:745`). Two of the anchor's criteria meet there (`ANCHOR:512`, `ANCHOR:514`; card
   CV1a-8), and CV2's contract has to say which governs. The anchor also says of a record whose answer cites
   nothing that "its bytes do not change" (`ANCHOR:63`), and of every phase that such a record "never changes"
   (`ANCHOR:546`, `ANCHOR:547`); a trace attribute on such a record changes them.
4. **A row the AI was not shown** (card CV1a-14).
5. **`LOOP:195` says of the call number "no record carries it".** With the list, a record does.
6. **Where the publish step reads the list from.** The map's precedent is the trace (`REC:9`); the request carries
   the answer text, the trace and the calls together (`ROUTE:491`, `ROUTE:493`, `ROUTE:494`).
7. **The exact rule for "the same value"** under G1-5 = A, which the seat's ruling already assigns to CV2.
8. **Requirement 5 of the full-text profile** (card CV1a-12). In a Sandbox session the notebook's synthesis cell is
   built from the text with the figures set in, the same text the record publishes (`NBROUTE:490`, `NBROUTE:579`).
   And the contract says what the site does with a reference that stands inside the model's own synthesis code.
9. **The names of the list's members** (card CV1a-13), for the record and for the routes together.

## 8. The premise table

Every `file:line` this note relies on, read at its named commit by the phase's premise script, which fails if a line does not
hold the words the note takes from it. The phase's coverage script checks that every citation in the note is a row of this
table. The lines the fold added are in it, each marked "fold" in its last column; the second fold's are marked
"fold 2".

**How a corpus claim is labelled.** A claim that the source does not bear out is *failed*. A claim that holds under
one reading of the design and not under another is *conditional*, and the table says on what. The first version
labelled both kinds failed.

**The website's lines against the anchor's.** The anchor cites the website at `495c9b5`. From there to `main`
(`587183a8`) one of the files this note cites changed, `run-tool-loop.ts`, by seven added lines in two places: six
after line 107 and one after line 1178. So each of the anchor's lines in that file is 6 or 7 lower than its line
here, and its words are unchanged. From `1237fc8`, where the first ORCH re-bound them, to `main`, none of the six
website files changed.

**Searches the note relies on** (each re-run by the premise script's companion, the phase's search script): no line of the
website's `src` or `scripts` at `587183a8`, tests and JSON aside, reads `output.hash`; none in the hub's packages at
`119f5114` or in typedstandards' packages at `17cd982d` names it; verify-core's source names one extension key.

<!-- PREMISES:BEGIN -->
**Counts.** 203 lines read, each holding the words the note takes from it: 178 held (31 at the line the corpus cites, 147 cited by this note alone and found again on its re-read) and 25 moved (the words are there, at another line than the corpus cites). 44 of the 203 were added in the fold and 14 in the second fold. 1 corpus claim failed: the source does not bear it out. 1 holds only on a condition. Both kinds are listed under the table.

| # | Where (read at the named commit) | The corpus cites | Status | What the note takes from it |
|---|---|---|---|---|
| 1 | hub `119f511` `docs/architecture/typed-standards-specification.md:4` | contract `:4` | held | the specification is v0.1.18 |
| 2 | hub `119f511` `docs/architecture/typed-standards-specification.md:24` | contract `:24` | held | its tag |
| 3 | hub `119f511` `docs/architecture/typed-standards-specification.md:385` | not cited | held | what the reserved evidence sub-type is for |
| 4 | hub `119f511` `docs/architecture/typed-standards-specification.md:435` | not cited | held | queries[] holds every call |
| 5 | hub `119f511` `docs/architecture/typed-standards-specification.md:439` | not cited | held | how the specification defines output (card CV1a-12) |
| 6 | hub `119f511` `docs/architecture/typed-standards-specification.md:515` | anchor `:514` | moved | a new extension needs no specification change; it must not change a defined field's meaning |
| 7 | hub `119f511` `docs/architecture/typed-standards-specification.md:1170` | anchor `:1169` | moved | section 8.11 starts here (the contract: :1170) |
| 8 | hub `119f511` `docs/architecture/typed-standards-specification.md:1172` | anchor `:1171` | moved | a typed claim's carrier (the contract: :1172) |
| 9 | hub `119f511` `docs/architecture/typed-standards-specification.md:1174` | anchor `:1173` | moved | content/claim/v1 is reserved (the contract: :1174) |
| 10 | hub `119f511` `docs/architecture/typed-standards-specification.md:1189` | anchor `:1188` | moved | principle 4 and its condition (the contract: :1189) |
| 11 | hub `119f511` `docs/architecture/typed-standards-specification.md:1190` | not cited | held | principle 5 |
| 12 | hub `119f511` `docs/architecture/typed-standards-specification.md:1191` | anchor `:1190` | moved | principle 6 (the contract: :1191) |
| 13 | hub `119f511` `docs/architecture/typed-standards-specification.md:1195` | not cited | held | a claim is a node of its own |
| 14 | hub `119f511` `docs/architecture/typed-standards-specification.md:1202` | not cited | held | what the attestation's derivation describes |
| 15 | hub `119f511` `docs/architecture/typed-standards-specification.md:1203` | not cited | held | what a claim derives from |
| 16 | hub `119f511` `docs/architecture/typed-standards-specification.md:1207` | not cited | held | a claim has a lifecycle of its own |
| 17 | hub `119f511` `docs/architecture/typed-standards-specification.md:1214` | not cited | held | conformance item 4, with its parenthesis (fold: the first version quoted it without) |
| 18 | hub `119f511` `docs/architecture/typed-standards-specification.md:1242` | not cited | held | what the vocabulary says the derivation links to |
| 19 | hub `119f511` `docs/architecture/typed-standards-specification.md:1246` | anchor `:1245` | moved | the required-properties table (the anchor: :1245-1254; measured :1246-1255) |
| 20 | hub `119f511` `docs/architecture/typed-standards-specification.md:1250` | not cited | held | required property 1 |
| 21 | hub `119f511` `docs/architecture/typed-standards-specification.md:1251` | not cited | held | required property 2 |
| 22 | hub `119f511` `docs/architecture/typed-standards-specification.md:1252` | not cited | held | required property 3 |
| 23 | hub `119f511` `docs/architecture/typed-standards-specification.md:1253` | not cited | held | required property 4 |
| 24 | hub `119f511` `docs/architecture/typed-standards-specification.md:1254` | anchor `:1253` | moved | required property 5 (the anchor's range, :1245-1254, is the whole table at its commit) |
| 25 | hub `119f511` `docs/architecture/typed-standards-specification.md:1255` | not cited | held | required property 6 |
| 26 | hub `119f511` `docs/architecture/typed-standards-specification.md:1309` | not cited | held | a confidence names a method |
| 27 | hub `119f511` `docs/architecture/typed-standards-specification.md:1331` | not cited | held | the one method that gives no number |
| 28 | hub `119f511` `docs/architecture/typed-standards-specification.md:1333` | not cited | held | and what it requires |
| 29 | hub `119f511` `docs/architecture/typed-standards-specification.md:1337` | anchor `:1336` | moved | the derivation (the anchor: :1336-1355; the contract: :1337-1364) |
| 30 | hub `119f511` `docs/architecture/typed-standards-specification.md:1342` | not cited | held | the derivation's trace reference |
| 31 | hub `119f511` `docs/architecture/typed-standards-specification.md:1343` | not cited | held | the translating model |
| 32 | hub `119f511` `docs/architecture/typed-standards-specification.md:1348` | not cited | held | its prompt |
| 33 | hub `119f511` `docs/architecture/typed-standards-specification.md:1353` | not cited | held | the specification's own span of an output is a byte range |
| 34 | hub `119f511` `docs/architecture/typed-standards-specification.md:1360` | not cited | held | the derivation's first purpose |
| 35 | hub `119f511` `docs/architecture/typed-standards-specification.md:1364` | contract `:1364` | held | the derivation on the attestation |
| 36 | hub `119f511` `docs/architecture/typed-standards-specification.md:1374` | not cited | held | the nearest claim shape |
| 37 | hub `119f511` `docs/architecture/typed-standards-specification.md:1379` | contract `:1379` | held | section 8.11.6 |
| 38 | hub `119f511` `docs/architecture/typed-standards-specification.md:1406` | contract `:1406` | held | section 8.11.7 |
| 39 | hub `119f511` `docs/architecture/typed-standards-specification.md:1412` | not cited | held | an implicit scope does not conform |
| 40 | hub `119f511` `docs/architecture/typed-standards-specification.md:1416` | not cited | held | the laundering guard reads the derivation as a prompt and a span |
| 41 | hub `119f511` `docs/architecture/typed-standards-specification.md:1421` | contract `:1421` | held | section 8.11 ends here |
| 42 | hub `119f511` `docs/architecture/typed-standards-specification.md:1440` | contract `:1440` | held | the rule is triggered by the two types, not by how the claim was made |
| 43 | hub `119f511` `docs/architecture/open-questions.md:58` | contract `:58` | held | Q4 |
| 44 | hub `119f511` `docs/architecture/open-questions.md:62` | anchor `:62` | held | Q4's stakes |
| 45 | hub `119f511` `docs/architecture/open-questions.md:67` | anchor `:67` | held | Q5 |
| 46 | hub `119f511` `docs/architecture/open-questions.md:72` | not cited | held | Q5's direction |
| 47 | hub `119f511` `docs/architecture/open-questions.md:73` | not cited | held | Q5's resolution criteria |
| 48 | hub `119f511` `packages/civic-typed-harness/src/capture/provenance.ts:251` | not cited | held | the graph hashes the record's output itself |
| 49 | hub `119f511` `packages/civic-typed-harness/src/capture/provenance.ts:296` | not cited | held | and states it on the output entity |
| 50 | hub `119f511` `packages/civic-typed-harness/src/capture/provenance.ts:545` | not cited | held | the harness knows three kinds of step the site answers (the evidence on the conditional claim below) |
| 51 | hub `119f511` `packages/civic-typed-harness/src/capture/provenance.ts:570` | not cited | held | a source call's result gets an entity |
| 52 | hub `119f511` `packages/civic-typed-harness/src/capture/provenance.ts:571` | not cited | held | named by the result's hash |
| 53 | hub `119f511` `packages/civic-typed-harness/src/capture/provenance.ts:595` | not cited | held | and carrying it |
| 54 | hub `119f511` `packages/civic-typed-harness/src/capture/provenance.ts:656` | not cited | held | any other call states a source |
| 55 | hub `119f511` `packages/civic-typed-harness/src/capture/provenance.ts:735` | not cited | held | the graph associates the synthesis with the model |
| 56 | hub `119f511` `packages/civic-typed-harness/src/capture/provenance.ts:749` | not cited | held | and says the output was generated by it |
| 57 | hub `119f511` `packages/civic-typed-harness/src/capture/provenance.ts:751` | not cited | held | the graph derives the whole output from every data response |
| 58 | hub `119f511` `packages/civic-typed-harness/src/capture/present-span.ts:24` | not cited | held | a present span is known by its operation type |
| 59 | hub `119f511` `packages/civic-typed-harness/src/capture/present-span.ts:35` | not cited | held | what the harness refuses on one |
| 60 | hub `119f511` `packages/civic-typed-harness/src/civicaitools-v1-bundle.test.ts:311` | not cited | held | the three classes |
| 61 | hub `119f511` `packages/civic-typed-harness/src/civicaitools-v1-bundle.test.ts:383` | not cited | held | the phrases no sentence may hold |
| 62 | hub `119f511` `packages/civic-typed-harness/src/civicaitools-v1-bundle.test.ts:528` | not cited | held | a row's seven members, in order |
| 63 | hub `119f511` `packages/civic-typed-harness/src/civicaitools-v1-bundle.test.ts:672` | not cited | held | the hub test pins the count of rows |
| 64 | hub `119f511` `docs/research/machine-readable-spec/shapes/typed-standards.shacl.ttl:449` | not cited | held | the research shapes require a translating model |
| 65 | hub `119f511` `docs/research/machine-readable-spec/shapes/typed-standards.shacl.ttl:450` | not cited | held | and its prompt |
| 66 | hub `119f511` `docs/adr/README.md:3` | not cited | held | what an ADR is |
| 67 | hub `119f511` `docs/architecture/typed-standards-specification.md:1180` | not cited | held | the specification's own use of "citation" |
| 68 | hub `119f511` `docs/architecture/open-questions.md:56` | not cited | held | an open question's entry carries dated status notes |
| 69 | hub `119f511` `docs/adr/0038-civicaitools-v1-producer-profile-subtype.md:183` | not cited | held | revision 2 is an amendment to ADR-0038 |
| 70 | hub `119f511` `docs/adr/0038-civicaitools-v1-producer-profile-subtype.md:247` | not cited | held | revision 3 likewise |
| 71 | hub `119f511` `docs/adr/0038-civicaitools-v1-producer-profile-subtype.md:299` | not cited | held | revision 4 likewise |
| 72 | hub `119f511` `docs/adr/0038-civicaitools-v1-producer-profile-subtype.md:356` | not cited | held | revision 5 likewise |
| 73 | hub `119f511` `docs/adr/0038-civicaitools-v1-producer-profile-subtype.md:67` | not cited | held | an added row stays v1 |
| 74 | hub `119f511` `docs/adr/0038-civicaitools-v1-producer-profile-subtype.md:126` | not cited | held | what a revision moves |
| 75 | hub `119f511` `docs/adr/0038-civicaitools-v1-producer-profile-subtype.md:220` | not cited | held | a revision is also a tag |
| 76 | typedstandards `17cd982` `packages/verify-core/src/profiles.ts:95` | anchor `:95` | held | the verifier's pin is at the v0.1.17 address (the contract: :85-95) |
| 77 | typedstandards `17cd982` `packages/verify-core/src/profiles.ts:96` | not cited | held | and at revision 5's digest |
| 78 | typedstandards `17cd982` `packages/verify-core/src/canonicalization.ts:88` | not cited | held | the envelope hash is over the whole package, an unknown extension key included |
| 79 | typedstandards `17cd982` `packages/verify-core/src/canonicalization.ts:119` | not cited | held | the raw-bytes rule hashes output as given |
| 80 | typedstandards `17cd982` `packages/verify-core/src/canonicalization.ts:123` | not cited | held | the one extension key verify-core reads |
| 81 | typedstandards `17cd982` `packages/verify-core/src/canonicalization.ts:129` | not cited | held | under dathere-ag-jupyter/v1 the content hash is over the notebook alone |
| 82 | website `587183a` `src/lib/output-format/record.ts:9` | not cited | held | the map's extension is written from the trace, not from the request's own copy |
| 83 | website `587183a` `src/lib/output-format/record.ts:15` | not cited | held | the precedent's absence rule |
| 84 | website `587183a` `src/lib/output-format/record.ts:243` | not cited | held | where the map's extension is written |
| 85 | website `587183a` `src/lib/output-format/registry.ts:33` | not cited | held | the precedent's key |
| 86 | website `587183a` `src/lib/output-format/map-part.ts:10` | anchor `:10` | held | the record page draws from the record's own copy |
| 87 | website `587183a` `src/lib/output-format/map-part.ts:244` | anchor `:244` | held | the reader of that copy (the anchor: :241-244) |
| 88 | website `587183a` `src/lib/output-format/attribute-names.ts:10` | not cited | held | the map rides on a root-span attribute |
| 89 | website `587183a` `src/app/api/evidence/route.ts:491` | not cited | held | the publish route takes the trace from the request |
| 90 | website `587183a` `src/app/api/evidence/route.ts:493` | not cited | held | and the answer text |
| 91 | website `587183a` `src/app/api/evidence/route.ts:494` | not cited | held | and the calls |
| 92 | website `587183a` `src/lib/evidence/packager.ts:163` | not cited | held | the answer text can be a BlobRef |
| 93 | website `587183a` `src/lib/evidence/packager.ts:570` | anchor `:570` | held | queries[] is every call, in order |
| 94 | website `587183a` `src/lib/evidence/packager.ts:577` | anchor `:577` | held | a call's row count (the anchor: :570-578) |
| 95 | website `587183a` `src/lib/evidence/packager.ts:578` | anchor `:578` | held | and its column count; no row and no value |
| 96 | website `587183a` `src/lib/evidence/packager.ts:730` | not cited | held | the packager's one call that writes an extension from the trace |
| 97 | website `587183a` `src/lib/evidence/packager.ts:760` | not cited | held | output is passed through as given |
| 98 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:173` | anchor `:167` | moved | a step the site answers keeps no result |
| 99 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:180` | anchor `:174` | moved | the present step (the anchor: :173-184) |
| 100 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:195` | anchor `:189` | moved | the call number today |
| 101 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:199` | not cited | held | the call number's line |
| 102 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:224` | not cited | held | the loop admits one present step |
| 103 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:464` | not cited | held | one, by its options |
| 104 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:491` | anchor `:485` | moved | the bound |
| 105 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:905` | anchor `:899` | moved | the cut by rows (the anchor: :895-899) |
| 106 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:909` | not cited | held | the cut keeps the first rows, so a shown row's number is its position in the whole result |
| 107 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:970` | anchor `:964` | moved | what the loop reads as rows (the anchor: :961-973) |
| 108 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:991` | not cited | held | resultRows is the whole result's rows; resultColumns the first row's keys |
| 109 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:1037` | anchor `:1031` | moved | the AI does not count (the anchor: :1030-1031) |
| 110 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:1040` | anchor `:1034` | moved | the number is shown only under a present step (the anchor: :1034-1038) |
| 111 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:1263` | not cited | held | a site step is a call and a span |
| 112 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:1279` | anchor `:1272` | moved | and keeps no result |
| 113 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:1284` | not cited | held | its arguments are on its span |
| 114 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:1462` | anchor `:1455` | moved | the row and column counts |
| 115 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:1464` | anchor `:1457` | moved | a result is kept whole only for a present step (the anchor: :1456-1457) |
| 116 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:1469` | anchor `:1462` | moved | the whole result's hash is on the call's span (the anchor: :1462-1463) |
| 117 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:1470` | anchor `:1463` | moved | and its size, counted in UTF-16 units |
| 118 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:1733` | anchor `:1726` | moved | output.hash on the answering turn |
| 119 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:1734` | not cited | held | output.length beside it, in UTF-16 units |
| 120 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:1783` | anchor `:1776` | moved | an ordinary answer is whole before it is delivered (the anchor: :1774-1777) |
| 121 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:1792` | anchor `:1785` | moved | output.hash on the ordinary path |
| 122 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:1793` | not cited | held | output.length beside it |
| 123 | website `5b3c024` `scripts/cv0/citing-step.mjs:9` | not cited | held | the step reads the whole result |
| 124 | website `5b3c024` `scripts/cv0/citing-step.mjs:14` | not cited | held | what the AI sends, by number |
| 125 | website `5b3c024` `scripts/cv0/citing-step.mjs:25` | not cited | held | a row is refused only past the whole result, not past what the AI was shown |
| 126 | website `5b3c024` `scripts/cv0/citing-step.mjs:28` | not cited | held | an empty cell is not cited |
| 127 | website `5b3c024` `scripts/cv0/citing-step.mjs:36` | not cited | held | how the harness numbers |
| 128 | website `5b3c024` `scripts/cv0/citing-step.mjs:43` | not cited | held | what the harness recorded of a citation |
| 129 | website `5b3c024` `scripts/cv0/citing-step.mjs:44` | not cited | held | only naming by value kept what the AI named the row by |
| 130 | website `5b3c024` `scripts/cv0/citing-step.mjs:51` | not cited | held | a site step cannot be cited |
| 131 | website `5b3c024` `scripts/cv0/citing-step.mjs:190` | not cited | held | the row check |
| 132 | website `5b3c024` `scripts/cv0/citing-step.mjs:195` | not cited | held | the cell check: any value that is not null is accepted, an object included |
| 133 | website `5b3c024` `scripts/cv0/citing-step.mjs:216` | not cited | held | the value is the cell as parsed |
| 134 | website `5b3c024` `scripts/cv0/citing-step.mjs:282` | not cited | held | the step ran as the loop's present step, under a borrowed name |
| 135 | website `5b3c024` `scripts/cv0/whole-results.mjs:13` | not cited | held | rows are numbered in the whole result, before the cut |
| 136 | website `5b3c024` `scripts/cv0/whole-results.mjs:32` | not cited | held | a result that already has the row field is not numbered |
| 137 | website `5b3c024` `scripts/cv0/whole-results.mjs:33` | not cited | held | the numbering |
| 138 | website `5b3c024` `scripts/cv0/rows.mjs:101` | not cited | held | the loop received the numbered text, so its column count includes the row field |
| 139 | website `5b3c024` `scripts/cv0/rows.mjs:114` | not cited | held | where a run keeps its citations |
| 140 | CV0's report as saved (sha256 `80cf1af3…`) `:701` | not cited | held | the doubled value, measured |
| 141 | CV0's report as saved (sha256 `80cf1af3…`) `:726` | not cited | held | the hand-read page's format, this note's stand-in for shown |
| 142 | CV0's report as saved (sha256 `80cf1af3…`) `:737` | not cited | held | long decimals |
| 143 | CV0's report as saved (sha256 `80cf1af3…`) `:741` | not cited | held | a cited value is not always a figure |
| 144 | CV0's report as saved (sha256 `80cf1af3…`) `:745` | not cited | held | marks with no citation behind them |
| 145 | CV0's report as saved (sha256 `80cf1af3…`) `:748` | not cited | held | accepted and never used |
| 146 | hub `119f511` `docs/architecture/typed-standards-specification.md:753` | not cited | held | fold: the capture label these records carry |
| 147 | hub `119f511` `docs/architecture/typed-standards-specification.md:757` | not cited | held | fold: a subtype's bundle may constrain or extend the capture vocabulary (fold 2: and the same sentence says v0.1 has no subtype-level overrides) |
| 148 | hub `119f511` `docs/architecture/typed-standards-specification.md:775` | not cited | held | fold: why the label is shown |
| 149 | hub `119f511` `docs/architecture/typed-standards-specification.md:783` | fold contract `:783` | held | fold: the binding sentence, the last of a paragraph that opens as the general introduction |
| 150 | hub `119f511` `docs/architecture/typed-standards-specification.md:796` | fold contract `:796` | held | fold: output is section F of the full-text profile |
| 151 | hub `119f511` `docs/architecture/typed-standards-specification.md:801` | not cited | held | fold: whom the profile's requirements bind |
| 152 | hub `119f511` `docs/architecture/typed-standards-specification.md:806` | not cited | held | fold: a notebook that was not executed conforms |
| 153 | hub `119f511` `docs/architecture/typed-standards-specification.md:807` | fold contract `:807` | held | fold: requirement 5 |
| 154 | hub `119f511` `docs/architecture/typed-standards-specification.md:811` | fold contract `:811` | held | fold: what failing a requirement is called, and that the label binds |
| 155 | hub `119f511` `docs/architecture/typed-standards-specification.md:813` | not cited | held | fold: no check tests requirement 5 |
| 156 | hub `119f511` `docs/architecture/typed-standards-specification.md:850` | not cited | held | fold: what a skeleton notebook's answer cell is |
| 157 | hub `119f511` `docs/adr/0038-civicaitools-v1-producer-profile-subtype.md:58` | not cited | held | fold: ADR-0038 binds the profile on a full-text record |
| 158 | hub `119f511` `docs/adr/0038-civicaitools-v1-producer-profile-subtype.md:66` | fold contract `:66` | held | fold: the version rule's first half |
| 159 | hub `119f511` `docs/adr/0038-civicaitools-v1-producer-profile-subtype.md:113` | fold contract `:113` | held | fold: what a never-carried entry is |
| 160 | hub `119f511` `docs/research/README.md:3` | not cited | held | fold: the hub's home for a document that is not a decision (card CV1a-2) |
| 161 | typedstandards `17cd982` `packages/verify-core/src/producer-profile-subtypes.test.ts:5` | not cited | held | fold: the verifier's test reads a committed copy of the bundle |
| 162 | typedstandards `17cd982` `packages/verify-core/src/producer-profile-subtypes.test.ts:22` | not cited | held | fold: and reads it here |
| 163 | website `587183a` `src/app/api/query-notebook/route.ts:490` | fold contract `:490` | held | fold: the Sandbox route hands the loop's final text to the notebook (the fold contract: :482-490) |
| 164 | website `587183a` `src/app/api/query-notebook/route.ts:579` | not cited | held | fold: and sends the same variable on as the record's answer |
| 165 | website `587183a` `src/lib/notebook-author/synthesize.ts:56` | not cited | held | fold: the final answer becomes the synthesis cell's body |
| 166 | website `587183a` `src/lib/notebook-author/synthesize.ts:208` | not cited | held | fold: where the synthesis cell is built |
| 167 | website `587183a` `src/lib/notebook-author/prompt.ts:363` | not cited | held | fold: the cell carries the text as a string literal |
| 168 | website `587183a` `src/lib/notebook-author/prompt.ts:391` | not cited | held | fold: and renders it |
| 169 | website `587183a` `src/components/PublishEvidenceDialog.tsx:291` | not cited | held | fold: a standard session's notebook is built at publish from the same output |
| 170 | website `587183a` `src/components/PublishEvidenceDialog.tsx:309` | not cited | held | fold: a full-text record gets the datHere label, a hash-only one default |
| 171 | website `587183a` `src/components/PublishEvidenceDialog.tsx:317` | not cited | held | fold: the request's output |
| 172 | website `587183a` `src/components/PublishEvidenceDialog.tsx:326` | not cited | held | fold: the capture label the dialog sends |
| 173 | website `587183a` `src/lib/notebook.ts:541` | not cited | held | fold: a skeleton notebook's answer cell is the answer text as markdown |
| 174 | website `587183a` `src/lib/notebook.ts:590` | not cited | held | fold: and the notebook is stamped skeleton |
| 175 | website `587183a` `src/lib/model-loop/run-tool-loop.ts:1477` | not cited | held | fold: what the live page is sent of a result: the call's entry, with counts and no row |
| 176 | website `587183a` `src/lib/output-format/record.ts:11` | not cited | held | fold: a run asked in no format carries no output-format key (card CV1a-1) |
| 177 | website `5b3c024` `scripts/cv0/citing-step.mjs:12` | not cited | held | fold: by value, the AI named a row by a column's value, in the citing call's own arguments |
| 178 | website `5b3c024` `scripts/cv0/whole-results.mjs:14` | not cited | held | fold: the harness's loop received the numbered text, so it hashed that |
| 179 | the anchor's body as saved (sha256 `be98dae8…`) `:62` | not cited | held | fold: the anchor gives the same list to API clients |
| 180 | the anchor's body as saved (sha256 `be98dae8…`) `:63` | not cited | held | fold: the anchor on a record whose answer cites nothing |
| 181 | the anchor's body as saved (sha256 `be98dae8…`) `:308` | not cited | held | fold: the second carrier, a figure the site itself stated |
| 182 | the anchor's body as saved (sha256 `be98dae8…`) `:329` | not cited | held | fold: premise 9 on how the citing step is recorded |
| 183 | the anchor's body as saved (sha256 `be98dae8…`) `:336` | not cited | held | fold: the claim that holds on a condition |
| 184 | the anchor's body as saved (sha256 `be98dae8…`) `:372` | not cited | held | fold: the design's rule for calls and rows |
| 185 | the anchor's body as saved (sha256 `be98dae8…`) `:378` | not cited | held | fold: naming a row by number, as designed |
| 186 | the anchor's body as saved (sha256 `be98dae8…`) `:385` | not cited | held | fold: design item 4's list has no label |
| 187 | the anchor's body as saved (sha256 `be98dae8…`) `:496` | not cited | held | fold: CV1's second criterion is about the rows for the fields of the list |
| 188 | the anchor's body as saved (sha256 `be98dae8…`) `:512` | not cited | held | fold: one of two criteria that meet in an answer with an unresolved reference and no citation |
| 189 | the anchor's body as saved (sha256 `be98dae8…`) `:514` | not cited | held | fold: the other |
| 190 | hub `119f511` `docs/architecture/typed-standards-specification.md:764` | fold 2 contract `:764` | held | fold 2: verifiers resolve the capture vocabulary by profile type |
| 191 | hub `119f511` `docs/architecture/typed-standards-specification.md:771` | fold 2 contract `:771` | held | fold 2: the subtype row does not change the capture vocabulary |
| 192 | typedstandards `17cd982` `packages/verify-core/src/profiles.ts:10` | fold 2 contract `:10` | held | fold 2: verify-core's table of capture values (the fold 2 contract: :10-15) |
| 193 | typedstandards `17cd982` `packages/verify-core/src/profiles.ts:11` | not cited | held | fold 2: keyed by profile type |
| 194 | typedstandards `17cd982` `packages/verify-core/src/profiles.ts:65` | fold 2 contract `:65` | held | fold 2: verify-core's comment on the subtype table (the fold 2 contract: :65-66) |
| 195 | typedstandards `17cd982` `packages/verify-core/src/profiles.ts:66` | fold 2 contract `:66` | held | fold 2: check #15 reads the profile-type table |
| 196 | typedstandards `17cd982` `packages/verify-core/package.json:3` | not cited | held | fold 2: typedstandards' main is verify-core 0.16.0 |
| 197 | website `587183a` `src/app/api/evidence/route.ts:380` | fold 2 contract `:380` | held | fold 2: the publish route resolves the capture vocabulary by that function |
| 198 | website `587183a` `src/app/api/evidence/route.ts:381` | not cited | held | fold 2: and refuses a value outside it |
| 199 | website `587183a` `src/lib/evidence/profiles.ts:8` | not cited | held | fold 2: the route's import is a re-export |
| 200 | website `587183a` `src/lib/evidence/verify-core/profiles.ts:6` | not cited | held | fold 2: of the published verify-core package |
| 201 | website `587183a` `package.json:36` | not cited | held | fold 2: at this version range |
| 202 | the anchor's body as saved (sha256 `be98dae8…`) `:546` | fold 2 contract `:546` | held | fold 2: the every-phase criterion (the fold 2 contract: :546-547) |
| 203 | the anchor's body as saved (sha256 `be98dae8…`) `:547` | fold 2 contract `:547` | held | fold 2: and its end |

**Corpus claims that did not survive.**

| Claim | What was measured |
|---|---|
| The anchor, "What a citation states": "A reader checks the first of those by opening the citation, which shows the call, the row's position and the column." | The ruled list (the anchor's design item 4) holds a row's position and no cell that says what the row is, under either way of naming a row. In the sitting, the list would hold one cell only of 217 of 261 cited rows (the phase's list census). Naming by value would have put the row's label in the record as the citing call's own arguments, and the harness kept it (`scripts/cv0/citing-step.mjs:12`, `:44` at `5b3c024`); naming by number, which G1 ruled, puts a position there. The live page holds no row either: the loop's `tool_result` event carries the call's entry, with the result's counts (`src/lib/model-loop/run-tool-loop.ts:1462`, `:1477` at `587183a`). Card CV1a-11. |

**Corpus claims that hold only on a condition.**

| Claim | On what condition |
|---|---|
| The anchor, premise 9: "So CV1b is a hub pull request, a patch tag and a pin." | **Holds if** the citing step is recorded as the map's step is, in the map step's own operation type (card CV1a-10, option B); the same premise says the step is recorded "as the map's step is". **Does not hold as the whole of the hub's part if** the step has an operation type of its own (option A), as CV2's criterion "a call and a span of its own" can be read: at hub `119f511` the harness reads three kinds of step as the site's own (`packages/civic-typed-harness/src/capture/provenance.ts:545`) and gives any other call a source (`:656`), so it has to learn the new type first. The map's step went that way: hub pull requests npstorey/civic-ai-tools#339 and npstorey/civic-ai-tools#340 merged before revision 6's rows (the phase's read of revision 6's commits). Under either reading "a pin" is a verify-core patch release and a new copy of the bundle for its test. |
<!-- PREMISES:END -->

## 9. What could not be measured

1. **Anything the site does with a cited value.** No site code exists. The format of `shown`, the places, the
   numbers in reading order, the removal of a typed copy and the trace attribute are designs. The worked example
   uses stand-ins for the first three and says so.
2. **Whether a record with the new key passes verify-core.** Its envelope hash covers an unknown key (`CANON:88`)
   and its checks read no other extension. No record was built: that needs the signing key, which no agent session
   handles. The parked revision 6's record is the same case and is unmerged.
3. **Whether `output.hash` equals the hash of `output` on live runs.** It does in the five fixtures. The anchor
   assigns the live measurement to CV2.
4. **A cell that is a JSON number, and any source but one.** Every cited call of the sitting was to one tool of one
   source, and all 576 accepted values were text.
5. **A row past the cut.** The harness would accept it; none of 346 citations named one, and one cited call was cut
   (card CV1a-14).
6. **How often a reader needs the row's other cells.** 217 of 261 is how often the list would not hold them. Whether
   readers miss them is a question for a person's read, which CV0's hand read did not ask.
7. **Whether the order of tool-call spans always matches `queries[]`.** It does in the five fixtures, and the loop
   says of a site step that it is a call and a span at the same position. No test pins it for every call.
8. **Rates.** Every count from the sitting is one run of a model on a question. A difference between two models or
   two ways is not shown to be real, and the model the site serves was not in the roster (G1's memo).
9. **Whether the words are right.** Every sentence is a draft. G0b's research check has not run.
10. **Whether `SPEC:439` was written with a producer's own writing in mind.** The line is read; its intent is not on
    record in the corpus. The same holds for the capture label (`SPEC:753`): whether "verbatim" was meant to cover a
    text the platform changes after it captured the model's bytes.
11. **Requirement 5 where the synthesis cell runs the model's own code.** No fixture has such a cell (0 of the 4
    executed), so whether `output` is what that cell renders is unmeasured today. Whether a reference can stand
    inside the model's code in a Sandbox answer was not measured either: the sitting's by-number runs were not read
    for it.
12. **Whether anything would refuse a full-text record whose `output` is not what its notebook renders.** The
    specification says no v0.1 check tests requirement 5 (`SPEC:813`). verify-core was not run against such a
    record.
13. **A skeleton record, a hash-only record, and more than one record of this subtype.** Of the five fixtures none
    is stamped `skeleton`, none carries `default`, and one declares this subtype. What the note says of those
    records is read from the site's code, not from a record.
14. **CV-2's shape.** It is a hypothesis. Section 6's table reads drafted words against it; no CV-2 row, record or
    charter exists to read them against.
15. **Which of the anchor's lines governs an answer with an unresolved reference and no citation.** The note takes
    `ANCHOR:512` to govern, against `ANCHOR:514` and the two lines that read with it (`ANCHOR:546`, `ANCHOR:547`;
    `ANCHOR:63`). That is a reading, and card CV1a-8 says what changes under the other.
16. **Whether the site makes any change to the AI's text beyond the three of section 1.3.** They are the changes
    the rulings imply. CV2's contract may name another. Since the second fold the ninth row names the three and
    states nothing of any other, so a fourth would leave the row true and incomplete.
17. **Two things behind card CV1a-12's narrower form of B** (second fold). What verify-core's check #15 reports for
    a record whose capture value is outside the profile type's table: the check was not run. And the table inside
    the verify-core version the site has installed: the site depends on `^0.15.4` (`PKG:36`), and the table read
    here is typedstandards' `main`, version 0.16.0 (`VCPKG:3`).

## 10. Scripts and outputs

All are kept in the project's planning repository. None makes a network call or a model call. Each output was written by
its script in the session that wrote the note. The fold added two scripts, changed three (the rows check,
the rows renderer, the premise script, with the coverage script's list of aliases), and re-ran the scripts of this table.
Every output the fold did not change was reproduced byte for byte. One exception: the worked example was re-run
for question Q4, the run of section 1.5, and not for Q5 and Q2, whose saved outputs are the first session's.

**The second fold** changed the rows check (pass E, four more planted rows), the premise script (its lines, marked
"fold 2") and the coverage script (four aliases), added a rewording-plant script, and re-ran the rows check, the premise
table and the coverage check. It re-ran no other script, and changed no row but the ninth.

**What the rows check is, and is not.** It pins the drafts' exact phrases: the list's absence rule must hold one
phrase word for word, each field's another, and the trace attribute's row is read by pattern. So it refuses
rewordings that are true of every record case. The re-check made two (the re-check's file of rewordings), and the
same two made on the rows as they now stand are both refused (the rows check's output on them, 2
problems). It also cannot refuse a false sentence written in words no pattern of it knows: the first fold's check
had no pattern for the re-check's planted sentence and printed PASS on it. The check tests these drafts against
the cases this note names. It is not CV1b's gate once G0b rewords the sentences.

| Script | What it does | Output |
|---|---|---|
| the corpus-hash script | hashes every corpus file and resolves every named commit | its output |
| the worked-example script and its list library | builds the proposed list from one run and checks it | its outputs for Q4, Q5 and Q2 |
| the list census script and the second census script | the counts of sections 1.6, 3 and 7 | their two outputs |
| the results-shape script | the shape of the sitting's results file | its output |
| the fixture output-hash script | `output.hash` and `output.length` in the five fixture records | its output |
| the plan-texts script | the citing step's model-facing texts for naming a row by number | its output |
| the bundle reader | the bundle at three commits: its members, its row shape, the rows revision 6 adds | four outputs: the members, the row shape, the added rows and the paths |
| the answer-words script | every sentence of revision 5 that names the answer, the output or the synthesis | its output |
| the rows check, the rows renderer and the draft rows file | section 5: the drafts, their check and their place in this note | the check's output; on the first version of the rows and of this note, where it fails, a second output; second fold: on the first fold's rows, where it fails, a third, and on the re-check's planted row, where it fails, a fourth |
| the rewording-plant script (second fold) | makes the re-check's two true rewordings on the rows as they now stand, to show the check refuses them | the reworded rows and the rows check's output on them |
| the fixture-profile script (fold) | card CV1a-12: each fixture record's content profile, its notebook's stamp, and where its `output` sits in the notebook | its output |
| the revision-commits script (fold) | section 5.1 and card CV1a-10: the files revision 6's own commits change, and what `main` gained before them | its output |
| the premise, search and coverage scripts | section 8 | the premise script's output (and a second, the run that wrote the table here), and the search and coverage scripts' outputs |
| a file reader, a comments index and a memo-text reader | readers: a file at a commit with line numbers, the anchor's comments, the G1 memo's text | none kept |

The first agent of this phase left the bundle reader, the comments index, the corpus-hash script,
the fixture output-hash script, the list library, the list census script, the memo-text reader, the results-shape script, the file reader and
the worked-example script. Each was read before it was used and re-run here; its three saved outputs were reproduced byte
for byte.
