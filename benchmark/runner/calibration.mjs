#!/usr/bin/env node
// The probes' calibration (anchor P0's rule; the seat's ruling on "the
// calibrated bound", hub #302 comment 6617296646).
//
//   - characters per token: per model, the fewest characters of a request
//     body's JSON per billed prompt token over the two-question probe's
//     requests, less 10%. A lower figure means more tokens per character, so
//     the estimate errs high. The reservation and every bound read it.
//   - the largest billed completion: per model, the most completion tokens
//     any one request billed (reasoning tokens included), over the
//     two-question probe's rows, the open-weight probe's rows of its winner,
//     and, for Haiku 5.5, R5's committed rows. "The calibrated bound" counts
//     each completion at twice it (run.mjs, plan.mjs); the reservation does
//     not: it keeps the 4,000-token limit.
//
// A probe run writes calibration.json from its own rows (schema
// civic-calibration/1, characters per token and its own completions). The
// file the evaluations and the calibrated bound read is this command's:
//
//   node benchmark/runner/calibration.mjs --probe <two-question probe's run dir>
//     --open-weight-probe <open-weight probe's run dir> --out <file>
//
// which reads R5's committed rows from benchmark/runs/2026-10-11-r5/rows.jsonl
// and writes schema civic-calibration/2 (its fields: `CALIBRATION_FIELDS`).
//
// S3-C's MODE (benchmark/preregistration/s3c.md, "The calibration"), schema
// civic-calibration/3, selected by `--stub-probe`:
//
//   node benchmark/runner/calibration.mjs --stub-probe <the stub probe's run dir>
//     --s1-run <S1's committed evaluations run dir> --out <file>
//
// It differs from S1's mode in three stated ways: it reads every request of a
// row that returned usage, the requests under `stub` among them; it reads no
// R5 rows and no open-weight probe; and the completion allowance is twice the
// largest billed completion, at most the 4,000-token limit. Per model it takes
// the fewer characters per token and the larger completion of its two
// sources. S1's mode, above, is unchanged.
//
// S6's MODE (benchmark/preregistration/s6.md, "The calibration"), schema
// civic-calibration/4, selected by `--s6-probe`:
//
//   node benchmark/runner/calibration.mjs --s6-probe <this round's probe's run dir>
//     --s3c-run <S3-C's committed run dir> --open-weight-probe <S1's committed
//     open-weight probe dir> --out <file>
//
// S3-C's rule over three sources: per model, the fewest characters per token
// and the largest completion over this round's probe and the committed source
// it has (S3-C's run for Haiku 5.5 and GLM-5.3-Flash; S1's open-weight probe,
// its rows of MiMo-V2.6-Flash, for that model). S1's and S3-C's modes are
// unchanged.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { jsonDocument } from './writer.mjs';
import { MAX_TOKENS } from './app-texts.mjs';

/** The calibration's rule, as the file states it. */
export const CALIBRATION_RULE =
  "per model, the fewest characters of a request body's JSON per billed prompt token over the probe's requests that returned usage, less 10%, rounded down to four places";

/** The share taken off the fewest characters per token. */
export const CALIBRATION_MARGIN = 0.1;

/** Every request of a row that returned usage: `{ chars, promptTokens }`. */
export function rowRequests(row) {
  const out = [];
  const add = (r) => {
    if (r && typeof r.promptChars === 'number' && r.usage?.prompt_tokens > 0) out.push({ chars: r.promptChars, promptTokens: r.usage.prompt_tokens });
  };
  if (Array.isArray(row.requests) && row.requests.length) row.requests.forEach(add);
  else add(row.first);
  add(row.second);
  add(row.request);
  return out;
}

/** The calibration over a probe's rows: per model slug, its characters per
 *  token and what it was read from. */
export function calibrate(rows) {
  const byModel = {};
  for (const row of rows) {
    if (!row.model) continue;
    for (const r of rowRequests(row)) {
      const ratio = r.chars / r.promptTokens;
      const m = (byModel[row.model] ??= { requests: 0, fewest: Infinity, at: null });
      m.requests++;
      if (ratio < m.fewest) {
        m.fewest = ratio;
        m.at = { key: row.key, chars: r.chars, promptTokens: r.promptTokens };
      }
    }
  }
  const models = {};
  for (const [slug, m] of Object.entries(byModel)) {
    const floor4 = (x) => Math.floor(x * 1e4) / 1e4;
    models[slug] = { charsPerToken: floor4(m.fewest * (1 - CALIBRATION_MARGIN)), fewestCharsPerToken: floor4(m.fewest), requests: m.requests, fewestAt: m.at };
  }
  return { schema: 'civic-calibration/1', rule: CALIBRATION_RULE, models };
}

/** A request's billed completion: its `completion_tokens`, which OpenRouter
 *  reports with reasoning tokens included; where its reasoning tokens are
 *  reported as larger, those. */
export const billedCompletion = (usage) => Math.max(Number(usage?.completion_tokens ?? 0), Number(usage?.completion_tokens_details?.reasoning_tokens ?? 0));

/** Every request of a row that returned usage, its usage. */
function usagesOf(row) {
  const reqs = Array.isArray(row.requests) && row.requests.length ? [...row.requests] : [row.first];
  return [...reqs, row.second, row.request].filter((r) => r?.usage).map((r) => r.usage);
}

/** The largest billed completion of `model` over `rows`: `{ requests,
 *  largest }`. */
export function completionsOf(rows, model) {
  let requests = 0;
  let largest = 0;
  for (const row of rows) {
    if (row.model !== model) continue;
    for (const u of usagesOf(row)) {
      requests++;
      largest = Math.max(largest, billedCompletion(u));
    }
  }
  return { requests, largest };
}

/** The completion rule and the bound's rule, as the file states them. */
export const COMPLETION_RULE =
  "per model, the most completion tokens one request billed (completion_tokens, which carries reasoning tokens; the reasoning tokens where reported larger), over the two-question probe's rows, the open-weight probe's rows of its winner, and for Haiku 5.5 R5's committed rows";

/** "The calibrated bound", the seat's ruling (hub #302 comment 6617296646):
 *  its three points and the rules it leaves unchanged, word for word. The
 *  preregistration quotes each. */
export const CALIBRATED_BOUND_POINTS = Object.freeze([
  "each model's calibrated characters per token, from the two-question probe, as preregistered;",
  "each completion at twice the largest billed completion (reasoning included) measured for that model, over the probes' rows and, for Haiku, R5's committed rows;",
  "the open-weight winner at the price ceiling the run's provider routing enforces for it, not at its cheapest listed endpoint.",
]);
export const CALIBRATED_BOUND_UNCHANGED = Object.freeze([
  '`--cap` is set at G3 from that bound, rounded up, and never above $100: the owner\'s G0-3a limit, with $70 the target.',
  'Up to $100 the run keeps option A; above it, option B. No fallback beyond B is ruled: if B\'s calibrated bound also passes $100, the run does not start, and the seat brings it to the owner.',
  'Every row still reserves its full worst case, so recorded spend plus the reservations in flight never pass `--cap`. A cap stop loses only the run order\'s last steps and is reported as such.',
]);

/** The cap limit and the decision between the options. */
export const CAP_LIMIT_USD = 100;
export function capDecision(boundA, boundB) {
  if (boundA <= CAP_LIMIT_USD) return { option: 'A', cap: Math.ceil(boundA) };
  if (boundB <= CAP_LIMIT_USD) return { option: 'B', cap: Math.ceil(boundB) };
  return { option: null, cap: null };
}

/** The fields of a civic-calibration/2 file. */
export const CALIBRATION_FIELDS = Object.freeze({
  schema: '"civic-calibration/2"',
  rule: 'the characters-per-token rule (CALIBRATION_RULE)',
  completionRule: 'the largest-completion rule (COMPLETION_RULE)',
  openWeight: "the open-weight probe's winner, the model the two-question probe ran beside Haiku 5.5",
  sources: "each run read, by run id and the sha256 of its rows.jsonl; R5's rows by path and sha256",
  'models.<slug>.charsPerToken': "the calibrated characters per token (the two-question probe's)",
  'models.<slug>.fewestCharsPerToken, requests, fewestAt': 'what it was read from',
  'models.<slug>.largestCompletion': 'the largest billed completion over every source counted for the model',
  'models.<slug>.completionAllowance': 'twice it: what the calibrated bound counts for each completion',
  'models.<slug>.completionsFrom': 'per source, the requests read and the largest completion among them',
});

const sha256 = (text) => createHash('sha256').update(text).digest('hex');
const readRows = (path) => readFileSync(path, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

/** The civic-calibration/2 file from the three sources' texts. */
export function combine({ probe, openWeightProbe, r5 }) {
  const winner = openWeightProbe.meta.openWeightProbe?.winner;
  if (!winner) throw new Error("the open-weight probe's meta.json names no winner");
  const probeModels = [...new Set(probe.rows.map((r) => r.model).filter(Boolean))].sort();
  const HAIKU = 'anthropic/claude-haiku-5.5';
  if (JSON.stringify(probeModels) !== JSON.stringify([HAIKU, winner].sort())) {
    throw new Error(`the two-question probe ran ${probeModels.join(', ')}; it must run Haiku 5.5 and the open-weight probe's winner, ${winner}`);
  }
  const cpt = calibrate(probe.rows).models;
  const models = {};
  for (const slug of [HAIKU, winner]) {
    const from = { probe: completionsOf(probe.rows, slug) };
    if (slug === winner) from.openWeightProbe = completionsOf(openWeightProbe.rows, slug);
    if (slug === HAIKU) from.r5 = completionsOf(r5.rows, slug);
    const largest = Math.max(...Object.values(from).map((f) => f.largest));
    if (!(cpt[slug]?.charsPerToken > 0) || !(largest > 0)) throw new Error(`${slug}: the probes give no figure`);
    models[slug] = { ...cpt[slug], largestCompletion: largest, completionAllowance: 2 * largest, completionsFrom: from };
  }
  return {
    schema: 'civic-calibration/2',
    rule: CALIBRATION_RULE,
    completionRule: COMPLETION_RULE,
    openWeight: winner,
    sources: {
      probe: { runId: probe.meta.runId, rowsSha256: probe.rowsSha256 },
      openWeightProbe: { runId: openWeightProbe.meta.runId, rowsSha256: openWeightProbe.rowsSha256, winner },
      r5: { path: r5.path, rowsSha256: r5.rowsSha256 },
    },
    models,
  };
}

// --- S3-C's mode: civic-calibration/3 ---------------------------------------

/** Every request of a row that returned usage, the requests under `stub`
 *  among them (and a probe row's forced answering request): `{ chars,
 *  promptTokens, usage }`. */
export function stubRowRequests(row) {
  const out = [];
  const add = (r) => {
    if (r && typeof r.promptChars === 'number' && r.usage) out.push({ chars: r.promptChars, promptTokens: r.usage.prompt_tokens, usage: r.usage });
  };
  if (Array.isArray(row.requests) && row.requests.length) row.requests.forEach(add);
  else add(row.first);
  add(row.second);
  add(row.request);
  if (row.stub) {
    (row.stub.requests ?? []).forEach(add);
    if (row.stub.shapeCheck?.sent && row.stub.shapeCheck.usage) add(row.stub.shapeCheck);
  }
  return out;
}

/** One source's figures, per model slug: the fewest characters per billed
 *  prompt token less 10%, floored to four places as S1's rule floors it, and
 *  the largest billed completion. */
export function sourceFigures(rows) {
  const byModel = {};
  for (const row of rows) {
    if (!row.model) continue;
    for (const r of stubRowRequests(row)) {
      const m = (byModel[row.model] ??= { requests: 0, fewest: Infinity, at: null, completionRequests: 0, largestCompletion: 0 });
      m.completionRequests++;
      m.largestCompletion = Math.max(m.largestCompletion, billedCompletion(r.usage));
      if (!(r.promptTokens > 0)) continue;
      m.requests++;
      const ratio = r.chars / r.promptTokens;
      if (ratio < m.fewest) {
        m.fewest = ratio;
        m.at = { key: row.key, chars: r.chars, promptTokens: r.promptTokens };
      }
    }
  }
  const floor4 = (x) => Math.floor(x * 1e4) / 1e4;
  return Object.fromEntries(
    Object.entries(byModel).map(([slug, m]) => [
      slug,
      { charsPerToken: floor4(m.fewest * (1 - CALIBRATION_MARGIN)), fewestCharsPerToken: floor4(m.fewest), requests: m.requests, fewestAt: m.at, completions: { requests: m.completionRequests, largest: m.largestCompletion } },
    ]),
  );
}

/** The rules of civic-calibration/3, as the file states them. */
export const STUB_CALIBRATION_RULE =
  "per model, the fewest characters of a request body's JSON per billed prompt token, less 10%, rounded down to four places, over every request of a row that returned usage (the requests under stub among them), in the stub probe's rows and S1's committed run; the fewer of the two sources";
export const STUB_COMPLETION_RULE =
  'per model, the most completion tokens one request billed (completion_tokens, which carries reasoning tokens; the reasoning tokens where reported larger), over the same requests; the larger of the two sources. The allowance is twice it, at most the 4,000-token limit';

/** The civic-calibration/3 file from its two sources: the stub probe's run
 *  and S1's committed evaluations. Each is `{ meta, rows, rowsSha256 }`. */
export function combineStub({ stubProbe, s1Run }) {
  const probeModels = [...new Set(stubProbe.rows.map((r) => r.model).filter(Boolean))].sort();
  const HAIKU = 'anthropic/claude-haiku-5.5';
  if (probeModels.length !== 2 || !probeModels.includes(HAIKU)) throw new Error(`the stub probe ran ${probeModels.join(', ') || 'no model'}; it must run Haiku 5.5 and the open-weight model`);
  const fromProbe = sourceFigures(stubProbe.rows);
  const fromS1 = sourceFigures(s1Run.rows);
  const models = {};
  for (const slug of probeModels) {
    const a = fromProbe[slug];
    const b = fromS1[slug];
    if (!b) throw new Error(`${slug}: S1's run has no request of this model`);
    const charsPerToken = Math.min(...[a, b].filter((x) => x.requests > 0).map((x) => x.charsPerToken));
    const largest = Math.max(a.completions.largest, b.completions.largest);
    if (!(charsPerToken > 0) || !(largest > 0)) throw new Error(`${slug}: the two sources give no figure`);
    models[slug] = { charsPerToken, largestCompletion: largest, completionAllowance: Math.min(2 * largest, MAX_TOKENS), from: { stubProbe: a, s1Run: b } };
  }
  return {
    schema: 'civic-calibration/3',
    rule: STUB_CALIBRATION_RULE,
    completionRule: STUB_COMPLETION_RULE,
    sources: {
      stubProbe: { runId: stubProbe.meta.runId, rowsSha256: stubProbe.rowsSha256 },
      s1Run: { runId: s1Run.meta.runId, rowsSha256: s1Run.rowsSha256 },
    },
    models,
  };
}

// --- S6's mode: civic-calibration/4 -----------------------------------------

/** The rules of civic-calibration/4 (benchmark/preregistration/s6.md, "The
 *  calibration"), as the file states them. */
export const S6_CALIBRATION_RULE =
  "per model, the fewest characters of a request body's JSON per billed prompt token, less 10%, rounded down to four places, over every request of a row that returned usage, in each source the model has: this round's probe (every model), S3-C's committed run (Haiku 5.5 and GLM-5.3-Flash) and S1's committed open-weight probe (MiMo-V2.6-Flash); the fewest of its sources";
export const S6_COMPLETION_RULE =
  'per model, the most completion tokens one request billed (completion_tokens, which carries reasoning tokens; the reasoning tokens where reported larger), over the same requests; the largest of its sources. The allowance is twice it, at most the 4,000-token limit';

/** Which committed source each model of this round reads, beside the probe. */
export const S6_SOURCES = Object.freeze({
  'anthropic/claude-haiku-5.5': 's3cRun',
  'z-ai/glm-5.3-flash': 's3cRun',
  'xiaomi/mimo-v2.6-flash': 'openWeightProbe',
});

/** The civic-calibration/4 file from its three sources: this round's probe
 *  (`s6Probe`), S3-C's committed evaluations (`s3cRun`) and S1's committed
 *  open-weight probe (`openWeightProbe`). Each is `{ meta, rows, rowsSha256 }`.
 *  The probe must have run exactly the models `S6_SOURCES` names. */
export function combineS6({ s6Probe, s3cRun, openWeightProbe }) {
  const probeModels = [...new Set(s6Probe.rows.map((r) => r.model).filter(Boolean))].sort();
  const want = Object.keys(S6_SOURCES).sort();
  if (JSON.stringify(probeModels) !== JSON.stringify(want)) throw new Error(`the probe ran ${probeModels.join(', ') || 'no model'}; it must run ${want.join(', ')}`);
  const sources = { s3cRun, openWeightProbe };
  const fromProbe = sourceFigures(s6Probe.rows);
  const fromSource = { s3cRun: sourceFigures(s3cRun.rows), openWeightProbe: sourceFigures(openWeightProbe.rows) };
  const models = {};
  for (const slug of want) {
    const other = S6_SOURCES[slug];
    const a = fromProbe[slug];
    const b = fromSource[other][slug];
    if (!b) throw new Error(`${slug}: ${other} has no request of this model`);
    const read = [a, b].filter((x) => x && x.requests > 0);
    const charsPerToken = Math.min(...read.map((x) => x.charsPerToken));
    const largest = Math.max(a?.completions.largest ?? 0, b.completions.largest);
    if (!(charsPerToken > 0) || !(largest > 0)) throw new Error(`${slug}: its sources give no figure`);
    models[slug] = { charsPerToken, largestCompletion: largest, completionAllowance: Math.min(2 * largest, MAX_TOKENS), from: { s6Probe: a ?? null, [other]: b } };
  }
  return {
    schema: 'civic-calibration/4',
    rule: S6_CALIBRATION_RULE,
    completionRule: S6_COMPLETION_RULE,
    sources: {
      s6Probe: { runId: s6Probe.meta.runId, rowsSha256: s6Probe.rowsSha256 },
      ...Object.fromEntries(Object.entries(sources).map(([k, v]) => [k, { runId: v.meta.runId, rowsSha256: v.rowsSha256 }])),
    },
    models,
  };
}

export const R5_ROWS = 'benchmark/runs/2026-10-11-r5/rows.jsonl';
const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));

function main() {
  const args = process.argv.slice(2);
  const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  if (args.includes('--stub-probe')) return mainStub(arg);
  if (args.includes('--s6-probe')) return mainS6(arg);
  const probeDir = arg('--probe');
  const owDir = arg('--open-weight-probe');
  const out = arg('--out');
  if (!probeDir || !owDir || !out) {
    console.error('usage: node benchmark/runner/calibration.mjs --probe <run dir> --open-weight-probe <run dir> --out <file>');
    process.exit(2);
  }
  const run = (dir) => {
    const text = readFileSync(join(dir, 'rows.jsonl'), 'utf8');
    return { meta: JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8')), rows: readRows(join(dir, 'rows.jsonl')), rowsSha256: sha256(text) };
  };
  const probe = run(probeDir);
  const openWeightProbe = run(owDir);
  if (probe.meta.mode !== 'probe') throw new Error(`${probeDir} is not a two-question probe's run (mode ${probe.meta.mode})`);
  if (openWeightProbe.meta.mode !== 'open-weight-probe') throw new Error(`${owDir} is not an open-weight probe's run (mode ${openWeightProbe.meta.mode})`);
  const r5Text = readFileSync(join(REPO_ROOT, R5_ROWS), 'utf8');
  const r5 = { path: R5_ROWS, rows: readRows(join(REPO_ROOT, R5_ROWS)), rowsSha256: sha256(r5Text) };
  if (existsSync(out)) {
    console.error(`${out} exists; give another --out`);
    process.exit(1);
  }
  const cal = combine({ probe, openWeightProbe, r5 });
  writeFileSync(out, jsonDocument(cal));
  for (const [slug, m] of Object.entries(cal.models)) console.log(`${slug.padEnd(36)} ${m.charsPerToken} characters a token; largest completion ${m.largestCompletion} tokens, counted at ${m.completionAllowance}`);
  console.log(`wrote ${out}`);
}

/** S3-C's mode: --stub-probe <run dir> --s1-run <run dir> --out <file>. */
function mainStub(arg) {
  const probeDir = arg('--stub-probe');
  const s1Dir = arg('--s1-run');
  const out = arg('--out');
  if (!probeDir || !s1Dir || !out) {
    console.error('usage: node benchmark/runner/calibration.mjs --stub-probe <run dir> --s1-run <run dir> --out <file>');
    process.exit(2);
  }
  const run = (dir) => {
    const text = readFileSync(join(dir, 'rows.jsonl'), 'utf8');
    return { meta: JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8')), rows: text.split('\n').filter(Boolean).map((l) => JSON.parse(l)), rowsSha256: sha256(text) };
  };
  const stubProbe = run(probeDir);
  const s1Run = run(s1Dir);
  if (stubProbe.meta.mode !== 'probe') throw new Error(`${probeDir} is not a probe's run (mode ${stubProbe.meta.mode})`);
  if (!stubProbe.rows.some((r) => r.transport === 'stub')) throw new Error(`${probeDir}: no row ran under the stub transport`);
  if (s1Run.meta.mode !== 'evaluations') throw new Error(`${s1Dir} is not an evaluations run (mode ${s1Run.meta.mode})`);
  if (existsSync(out)) {
    console.error(`${out} exists; give another --out`);
    process.exit(1);
  }
  const cal = combineStub({ stubProbe, s1Run });
  writeFileSync(out, jsonDocument(cal));
  for (const [slug, m] of Object.entries(cal.models)) console.log(`${slug.padEnd(36)} ${m.charsPerToken} characters a token (stub probe ${m.from.stubProbe.charsPerToken}, S1's run ${m.from.s1Run.charsPerToken}); largest completion ${m.largestCompletion} tokens, counted at ${m.completionAllowance}`);
  console.log(`wrote ${out} (civic-calibration/3)`);
}

/** S6's mode: --s6-probe <run dir> --s3c-run <run dir> --open-weight-probe
 *  <run dir> --out <file>. */
function mainS6(arg) {
  const probeDir = arg('--s6-probe');
  const s3cDir = arg('--s3c-run');
  const owDir = arg('--open-weight-probe');
  const out = arg('--out');
  if (!probeDir || !s3cDir || !owDir || !out) {
    console.error('usage: node benchmark/runner/calibration.mjs --s6-probe <run dir> --s3c-run <run dir> --open-weight-probe <run dir> --out <file>');
    process.exit(2);
  }
  const run = (dir) => {
    const text = readFileSync(join(dir, 'rows.jsonl'), 'utf8');
    return { meta: JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8')), rows: text.split('\n').filter(Boolean).map((l) => JSON.parse(l)), rowsSha256: sha256(text) };
  };
  const s6Probe = run(probeDir);
  const s3cRun = run(s3cDir);
  const openWeightProbe = run(owDir);
  if (s6Probe.meta.mode !== 'probe') throw new Error(`${probeDir} is not a probe's run (mode ${s6Probe.meta.mode})`);
  if (s3cRun.meta.mode !== 'evaluations') throw new Error(`${s3cDir} is not an evaluations run (mode ${s3cRun.meta.mode})`);
  if (openWeightProbe.meta.mode !== 'open-weight-probe') throw new Error(`${owDir} is not an open-weight probe's run (mode ${openWeightProbe.meta.mode})`);
  if (existsSync(out)) {
    console.error(`${out} exists; give another --out`);
    process.exit(1);
  }
  const cal = combineS6({ s6Probe, s3cRun, openWeightProbe });
  writeFileSync(out, jsonDocument(cal));
  for (const [slug, m] of Object.entries(cal.models)) {
    const from = Object.entries(m.from).map(([k, v]) => `${k} ${v ? v.charsPerToken : 'none'}`).join(', ');
    console.log(`${slug.padEnd(36)} ${m.charsPerToken} characters a token (${from}); largest completion ${m.largestCompletion} tokens, counted at ${m.completionAllowance}`);
  }
  console.log(`wrote ${out} (civic-calibration/4)`);
}

const invokedDirectly = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (invokedDirectly) main();
