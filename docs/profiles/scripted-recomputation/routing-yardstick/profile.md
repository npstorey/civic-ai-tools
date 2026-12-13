# `scripted-recomputation/routing-yardstick`: the S6 round's two records

This page describes the hub's records of the S6 round under this subtype name, adopted at GA3 (hub #346 comment
7680714690); it is not a subtype registered in the specification or in verify-core, and it adds no specification rule.

**Source.** The text below is GA3's ruling D6 = B, adopted whole: the preregistration's draft of the profile's text
(`benchmark/preregistration/s6.md`, "The two signed records") with the changes the conformance check of the records'
kit proposed (reported on hub #346, comment 7680552439; adopted at GA3, comment 7680714690), the judgment call
included. The committed preregistration is not edited: the run record pins its SHA-256.

**The packages.** They are written by `benchmark/records/s6-records.mjs` and carry the subtype's name in
`producerProfile`; no field of either points at this page. Both carry the capture label `script-run`, the kit's
default (D2 = A). They are kept in `benchmark/runs/2026-12-12/records/` with the script that verifies them from files
and makes no network call, and the owner signs both at one sitting (D3 = A).

## The text

> **`scripted-recomputation/routing-yardstick`.** Two records of one round of the routing benchmark.
>
> *The run record* fingerprints the round's `rows.jsonl`, byte for byte. It names the command that wrote the file
> in its preregistered form (the calibration file's path and the cap are written as placeholders; the arguments as
> run are in `meta.json`), the commit it ran at, the hash of the benchmark's inputs, and, by SHA-256, the plan, the
> calibration file, the run's `meta.json`, its contact ledger and the preregistration. Each row holds what the
> runner kept of a model's return on the day of the run (its tool calls, its token counts, and its text up to 800
> characters), or states that no request was sent, with the runner's marks and costs for it. Running the command
> again sends new requests and returns other bytes, so this record states which file the round produced; it does
> not state that the file can be recomputed, and the specification's sentence for the profile type, that a rerun
> recomputes the same bytes with no AI conversation in the path, does not hold for it.
>
> *The recomputation record* fingerprints the scorer's summary of those rows. It names the scorer's command, the
> commit, the hash of the benchmark's inputs, and, by SHA-256, the run's `rows.jsonl` and `meta.json`, the two files
> of the run the scorer reads, and it names the run record, by the SHA-256 of `rows.jsonl`, as what it is derived
> from. Running that command over those files recomputes the summary byte for byte.
>
> The summary counts the choices the scorer marked correct against the questions' gold. Neither record states that
> the gold is right, that a rerun would choose the same, or anything about an app. No model wrote either package: a
> program read files from disk. Models were called by the run that wrote `rows.jsonl`; what they cost is in the
> rows and in `meta.json`. What they were sent is not in the run's files, which hold each request's length and the
> list of requests made.
