# Tables for S6 round 2

Rendered by `benchmark/report/s6-r2-tables.mjs` from the sittings' summaries alone, and from the S6 run's summary (`benchmark/runs/2026-12-12/2026-11-05-run-152340/summary.json`, sha256 `79480a07cce9acc93b9e8dcaa6c88bdffd53377e489090df869b30a7c13d6b8f`, run `2026-11-05-run-152340`) for the read that made the selections.

- Sonnet 5.5: run `2026-11-05-run-171751` of plan `s6-r2-sonnet` (sha256 `af92a94011f4481fde208803172ee310b6adf35abc139ada4404380645851776`), rows `6a0ebf11ff9b25274db0919bf119f2f49bada8149d9994b33dae0a5167c9d0a8`. Rows: 894 complete, 0 error, 0 not started, of 894; spent 45.2451 USD; stop none.
- Opus 5.5: run `2026-11-05-run-012013` of plan `s6-r2-opus` (sha256 `bb85763cb5ee7760b820de9a640d275373952824bfafbe16f7a1333482bd79ab`), rows `df439551181cb6180def3697eea88a41bf2d34f6977617c875b9271558c347a8`. Rows: 894 complete, 0 error, 0 not started, of 894; spent 91.4883 USD; stop none.

## 1. The decision table

|  | Sonnet 5.5 | Opus 5.5 |
| --- | --- | --- |
| Whether the ruled rule holds on real entries: the ruled shape, first-request accuracy (raw; offered) | 0.7584; 0.7651 (`builder+search-100-sonnet`) | 0.7696; 0.7763 (`builder+search-100-opus`) |
| How the list shown whole does: `flat-100`, first-request accuracy (raw; offered) | 0.7271; 0.7271 | 0.7494; 0.7494 |
| The cap of 25: reads at the cap; reads cut beyond it; the largest selection | 0 of 149; 0; 23 | 0 of 149; 0; 23 |
| The fast model's read priced at a hundred: the selecting model's read, per question (USD) | 0.002035 (`builder-100-reads-haiku`) | 0.002035 (`builder-100-reads-haiku`) |

The third and fourth rows are the S6 run's read step `builder-100-reads-haiku`, whose recorded selections both models answered over.

## 2. The comparisons, paired by step id (raw gold for the pairs)

| Comparison | First step | Second step | Model | Raw (first; second) | Offered (first; second) | Pairs | Both | First only | Second only | Neither | McNemar p |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ruled-vs-flat | `builder+search-100-sonnet` | `flat-100-sonnet` | `anthropic/claude-sonnet-5.5` | 0.7584; 0.7271 | 0.7651; 0.7271 | 447 | 312 | 27 | 13 | 95 | 0.038477 |
| ruled-vs-flat | `builder+search-100-opus` | `flat-100-opus` | `anthropic/claude-opus-5.5` | 0.7696; 0.7494 | 0.7763; 0.7494 | 447 | 327 | 17 | 8 | 95 | 0.107752 |

## 3. The read the selections come from (the S6 run's)

| Read step | Selecting model | Reads | Errors | At the cap (count; share) | Cut beyond it | Selection (largest; median; empty) | Filter recall | Cost (USD) | Per question (USD) | Prompt tokens (median) | Completion tokens (median) | Latency ms (median) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `builder-100-reads-haiku` | `anthropic/claude-haiku-5.5` | 149 | 0 | 0; 0 | 0 | 23; 2; 22 | 0.9597 | 0.303239 | 0.002035 | 19187 | 214 | 2350 |

## 4. Every step and model

| Step | Role | Model | Rows | Complete | Errors | First request (raw) | First request (offered) | Cost (USD) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `builder+search-100-sonnet` | main | `anthropic/claude-sonnet-5.5@medium` | 447 | 447 | 0 | 0.7584 | 0.7651 | 5.8462 |
| `flat-100-sonnet` | main | `anthropic/claude-sonnet-5.5@medium` | 447 | 447 | 0 | 0.7271 | 0.7271 | 39.3989 |
| `builder+search-100-opus` | main | `anthropic/claude-opus-5.5@medium` | 447 | 447 | 0 | 0.7696 | 0.7763 | 13.1359 |
| `flat-100-opus` | main | `anthropic/claude-opus-5.5@medium` | 447 | 447 | 0 | 0.7494 | 0.7494 | 78.3525 |
