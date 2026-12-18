# Tables for S6 round 2

Rendered by `benchmark/report/s6-r2-tables.mjs` from the sittings' summaries alone, and from the S6 run's summary (`benchmark/runs/2026-12-12/2026-11-05-run-152340/summary.json`, sha256 `79480a07cce9acc93b9e8dcaa6c88bdffd53377e489090df869b30a7c13d6b8f`, run `2026-11-05-run-152340`) for the read that made the selections.

- Sonnet 5.5: run `2026-11-05-run-171751` of plan `s6-r2-sonnet` (sha256 `af92a94011f4481fde208803172ee310b6adf35abc139ada4404380645851776`), rows `6a0ebf11ff9b25274db0919bf119f2f49bada8149d9994b33dae0a5167c9d0a8`. Rows: 894 complete, 0 error, 0 not started, of 894; spent 45.2451 USD; stop none.
- Opus 5.5: no summary of this sitting was given.

## 1. The decision table

|  | Sonnet 5.5 | Opus 5.5 |
| --- | --- | --- |
| Whether the ruled rule holds on real entries: the ruled shape, first-request accuracy (raw; offered) | 0.7584; 0.7651 (`builder+search-100-sonnet`) | no summary of this sitting was given |
| How the list shown whole does: `flat-100`, first-request accuracy (raw; offered) | 0.7271; 0.7271 | no summary of this sitting was given |
| The cap of 25: reads at the cap; reads cut beyond it; the largest selection | 0 of 149; 0; 23 | no summary of this sitting was given |
| The fast model's read priced at a hundred: the selecting model's read, per question (USD) | 0.002035 (`builder-100-reads-haiku`) | no summary of this sitting was given |

The third and fourth rows are the S6 run's read step `builder-100-reads-haiku`, whose recorded selections both models answered over.

## 2. The comparisons, paired by step id (raw gold for the pairs)

| Comparison | First step | Second step | Model | Raw (first; second) | Offered (first; second) | Pairs | Both | First only | Second only | Neither | McNemar p |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ruled-vs-flat | `builder+search-100-sonnet` | `flat-100-sonnet` | `anthropic/claude-sonnet-5.5` | 0.7584; 0.7271 | 0.7651; 0.7271 | 447 | 312 | 27 | 13 | 95 | 0.038477 |

## 3. The read the selections come from (the S6 run's)

| Read step | Selecting model | Reads | Errors | At the cap (count; share) | Cut beyond it | Selection (largest; median; empty) | Filter recall | Cost (USD) | Per question (USD) | Prompt tokens (median) | Completion tokens (median) | Latency ms (median) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `builder-100-reads-haiku` | `anthropic/claude-haiku-5.5` | 149 | 0 | 0; 0 | 0 | 23; 2; 22 | 0.9597 | 0.303239 | 0.002035 | 19187 | 214 | 2350 |

## 4. Every step and model

| Step | Role | Model | Rows | Complete | Errors | First request (raw) | First request (offered) | Cost (USD) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `builder+search-100-sonnet` | main | `anthropic/claude-sonnet-5.5@medium` | 447 | 447 | 0 | 0.7584 | 0.7651 | 5.8462 |
| `flat-100-sonnet` | main | `anthropic/claude-sonnet-5.5@medium` | 447 | 447 | 0 | 0.7271 | 0.7271 | 39.3989 |
