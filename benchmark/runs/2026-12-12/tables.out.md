# Tables for run `2026-11-05-run-152340`

Rendered by `benchmark/report/s6-tables.mjs` from the scorer's summary alone (`summary.json`, rows `bfc675e0e8d85d27aee0cb6eee4104d8e146f46fd0288b640f709445105f9409`). Rows: 4768 complete, 0 error, 0 not started, of 4768; spent 5.0124 USD; stop none.

## 1. The decision table

|  | Haiku 5.5 | GLM-5.3-Flash | MiMo-V2.6-Flash, its own selections | MiMo-V2.6-Flash, Haiku 5.5's selections | Sonnet 5.5 | Opus 5.5 |
| --- | --- | --- | --- | --- | --- | --- |
| Whether the ruled rule holds on real entries: the ruled shape, first-request accuracy (raw; offered) | 0.7472; 0.7539 (`builder+search-100`) | 0.7606; 0.7673 (`builder+search-100`) | 0.651; 0.6577 (`builder+search-100-mimo`) | 0.6398; 0.6465 (`builder+search-100-mimo-by-haiku`) | unmeasured: no request was sent | unmeasured: no request was sent |
| How the list shown whole does: `flat-100`, first-request accuracy (raw; offered) | 0.6957; 0.6957 | 0.7248; 0.7248 | 0.6376; 0.6376 | 0.6376; 0.6376 | unmeasured: no request was sent | unmeasured: no request was sent |
| The cap of 25: reads at the cap; reads cut beyond it; the largest selection | 0 of 149; 0; 23 | 0 of 149; 0; 23 | 0 of 149; 0; 9 | 0 of 149; 0; 23 | unmeasured: no request was sent | unmeasured: no request was sent |
| The fast model's read priced at a hundred: the selecting model's read, per question (USD) | 0.002035 (`builder-100-reads-haiku`) | 0.002035 (`builder-100-reads-haiku`) | 0.001683 (`builder-100-reads-mimo`) | 0.002035 (`builder-100-reads-haiku`) | unmeasured: no request was sent | unmeasured: no request was sent |

## 2. The comparisons, paired by step id (raw gold for the pairs)

| Comparison | First step | Second step | Model | Raw (first; second) | Offered (first; second) | Pairs | Both | First only | Second only | Neither | McNemar p |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ruled-vs-flat | `builder+search-100` | `flat-100` | `anthropic/claude-haiku-5.5` | 0.7472; 0.6957 | 0.7539; 0.6957 | 447 | 300 | 34 | 11 | 102 | 0.000824 |
| ruled-vs-third | `builder+search-100` | `builder-100` | `anthropic/claude-haiku-5.5` | 0.7472; 0.7383 | 0.7539; 0.745 | 447 | 322 | 12 | 8 | 105 | 0.503445 |
| ruled-vs-flat | `builder+search-100` | `flat-100` | `z-ai/glm-5.3-flash` | 0.7606; 0.7248 | 0.7673; 0.7248 | 447 | 297 | 43 | 27 | 80 | 0.072238 |
| ruled-vs-third | `builder+search-100` | `builder-100` | `z-ai/glm-5.3-flash` | 0.7606; 0.7405 | 0.7673; 0.7494 | 447 | 315 | 25 | 16 | 91 | 0.211024 |
| ruled-vs-flat | `builder+search-100-mimo` | `flat-100` | `xiaomi/mimo-v2.6-flash` | 0.651; 0.6376 | 0.6577; 0.6376 | 447 | 250 | 41 | 35 | 121 | 0.566573 |
| ruled-vs-third | `builder+search-100-mimo` | `builder-100-mimo` | `xiaomi/mimo-v2.6-flash` | 0.651; 0.6264 | 0.6577; 0.6331 | 447 | 258 | 33 | 22 | 134 | 0.177001 |
| setup-vs-setup | `builder+search-100-mimo` | `builder+search-100-mimo-by-haiku` | `xiaomi/mimo-v2.6-flash` | 0.651; 0.6398 | 0.6577; 0.6465 | 447 | 253 | 38 | 33 | 123 | 0.635308 |
| ruled-vs-flat | `builder+search-100-mimo-by-haiku` | `flat-100` | `xiaomi/mimo-v2.6-flash` | 0.6398; 0.6376 | 0.6465; 0.6376 | 447 | 246 | 40 | 39 | 122 | 1 |

## 3. The reads

| Read step | Selecting model | Reads | Errors | At the cap (count; share) | Cut beyond it | Selection (largest; median; empty) | Filter recall | Cost (USD) | Per question (USD) | Prompt tokens (median) | Completion tokens (median) | Latency ms (median) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `builder-100-reads-haiku` | `anthropic/claude-haiku-5.5` | 149 | 0 | 0; 0 | 0 | 23; 2; 22 | 0.9597 | 0.303239 | 0.002035 | 19187 | 214 | 2350 |
| `builder-100-reads-mimo` | `xiaomi/mimo-v2.6-flash` | 149 | 0 | 0; 0 | 0 | 9; 2; 19 | 0.9799 | 0.250807 | 0.001683 | 12032 | 121 | 5031 |

## 4. Every step and model

| Step | Role | Model | Rows | Complete | Errors | First request (raw) | First request (offered) | Cost (USD) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `builder-100-reads-haiku` | builder | `anthropic/claude-haiku-5.5` | 149 | 149 | 0 | n/a | n/a | 0.3032 |
| `builder-100-reads-mimo` | builder | `xiaomi/mimo-v2.6-flash` | 149 | 149 | 0 | n/a | n/a | 0.2508 |
| `builder+search-100` | main | `z-ai/glm-5.3-flash` | 447 | 447 | 0 | 0.7606 | 0.7673 | 0.1908 |
| `builder+search-100` | main | `anthropic/claude-haiku-5.5` | 447 | 447 | 0 | 0.7472 | 0.7539 | 0.3202 |
| `builder+search-100-mimo` | main | `xiaomi/mimo-v2.6-flash` | 447 | 447 | 0 | 0.651 | 0.6577 | 0.25 |
| `flat-100` | main | `z-ai/glm-5.3-flash` | 447 | 447 | 0 | 0.7248 | 0.7248 | 0.6362 |
| `flat-100` | main | `anthropic/claude-haiku-5.5` | 447 | 447 | 0 | 0.6957 | 0.6957 | 1.9519 |
| `flat-100` | main | `xiaomi/mimo-v2.6-flash` | 447 | 447 | 0 | 0.6376 | 0.6376 | 0.2988 |
| `builder+search-100-mimo-by-haiku` | main | `xiaomi/mimo-v2.6-flash` | 447 | 447 | 0 | 0.6398 | 0.6465 | 0.2041 |
| `builder-100` | main | `z-ai/glm-5.3-flash` | 447 | 447 | 0 | 0.7405 | 0.7494 | 0.1552 |
| `builder-100` | main | `anthropic/claude-haiku-5.5` | 447 | 447 | 0 | 0.7383 | 0.745 | 0.3045 |
| `builder-100-mimo` | main | `xiaomi/mimo-v2.6-flash` | 447 | 447 | 0 | 0.6264 | 0.6331 | 0.1467 |
