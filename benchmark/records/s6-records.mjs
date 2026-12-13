#!/usr/bin/env node
// The kit that packages the S6 round's two records (hub #346;
// benchmark/preregistration/s6.md, "The two signed records"; runner item 15):
// it writes each record's content, unsigned, in the shape the
// `scripted-recomputation` Producer Profile requires
// (docs/architecture/typed-standards-specification.md, §8.7.5), and checks
// the content against the files it names. It signs nothing and makes no
// network call: the owner signs both at one sitting after GA3 (D3 = A).
//
// Usage (both records carry script-run, the default, by GA3's D2 = A):
//   node benchmark/records/s6-records.mjs --run <run dir> --summary <summary.json>
//     --commit <sha> --inputs-hash <hex> --plan <file> --calibration <file>
//     --preregistration <file> --out <dir> [--capture-method script-run|tool-emitted]
//   node benchmark/records/s6-records.mjs --check <out dir> --run <run dir> --summary <summary.json>
//
// THE TWO RECORDS (s6.md's table):
//   - record 1, the run: `output` is `rows.jsonl` by BlobRef (its SHA-256 and
//     its size); `contentCanonicalization` raw-bytes/v1, so the content hash
//     is the file's SHA-256; `queries[]` the run: the command, the commit,
//     the inputs' hash, and by SHA-256 the plan, the calibration file,
//     `meta.json`, `contact-ledger.md` and the preregistration; no lineage;
//   - record 2, the recomputation: `output` the scorer's `summary.json`,
//     inline; raw-bytes/v1; `queries[]` the scorer's run: the command, the
//     commit, the inputs' hash, and by SHA-256 `rows.jsonl` and `meta.json`;
//     lineage `prov:wasDerivedFrom` record 1, named here by its content hash
//     and bound to record 1's node when the two are signed;
//   - both: `producerProfile` `scripted-recomputation/routing-yardstick`,
//     `type` content/analysis/v1, `cost` `{"model": "none"}`, `skillMetadata`
//     `{}`, `trace` `{"resourceSpans": []}`, and `metadata.captureMethod` the
//     capture label, `script-run` for both by GA3's D2 = A (Card P-10); D3 = A
//     keeps the packages in benchmark/runs/2026-12-12/records/ (Card P-11).
//
// Outside benchmark/runner/ and benchmark/scoring/, so outside the inputs'
// hash. It imports only Node's own modules.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const PRODUCER_PROFILE = 'scripted-recomputation/routing-yardstick';
export const RAW_BYTES = 'https://typedstandards.org/canonicalization/raw-bytes/v1';
export const CONTENT_TYPE = 'content/analysis/v1';
/** The labels the verifier resolves for this profile type; GA3 kept script-run (D2 = A). */
export const CAPTURE_METHODS = Object.freeze(['script-run', 'tool-emitted']);
export const CAPTURE_METHOD_DEFAULT = 'script-run';
export const RECORD_FILES = Object.freeze({ run: 'record-1-run.json', recomputation: 'record-2-recomputation.json' });

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** The two records' content from the files they name (each `{ bytes }` or a
 *  path) and the run's facts. */
export function buildRecords({ rows, meta, ledger, summary, plan, calibration, preregistration, commit, inputsHash, captureMethod = CAPTURE_METHOD_DEFAULT }) {
  if (!CAPTURE_METHODS.includes(captureMethod)) throw new Error(`capture method ${captureMethod}: one of ${CAPTURE_METHODS.join(', ')}`);
  if (!/^[0-9a-f]{40}$/.test(commit ?? '')) throw new Error('--commit: the run commit, 40 hex characters');
  if (!/^[0-9a-f]{64}$/.test(inputsHash ?? '')) throw new Error("--inputs-hash: the inputs' hash, 64 hex characters");
  const summaryText = summary.toString('utf8');
  if (!Buffer.from(summaryText, 'utf8').equals(summary)) throw new Error('summary.json is not valid UTF-8, so it cannot be inlined');
  const rowsSha = sha256(rows);
  const common = { type: CONTENT_TYPE, producerProfile: PRODUCER_PROFILE, contentCanonicalization: RAW_BYTES, metadata: { captureMethod }, cost: { model: 'none' }, skillMetadata: {}, trace: { resourceSpans: [] } };
  const runCommand = `node benchmark/runner/run.mjs --plan benchmark/runner/plans/s6.json --open-weight ${JSON.parse(meta.toString('utf8')).openWeight ?? '<slug>'} --calibration <file> --cap <CAP minus 2>`;
  const scoreCommand = 'node benchmark/scoring/analyze.mjs <run dir> --out <file>';
  const run = {
    ...common,
    contentHash: { sha256: rowsSha },
    output: { ref: `blob:sha256:${rowsSha}`, contentType: 'application/x-ndjson', size: rows.length },
    prompt: { text: runCommand, visibility: 'public' },
    queries: [
      {
        tool: 'benchmark/runner/run.mjs',
        arguments: {
          command: runCommand,
          commit,
          inputsHash,
          sha256: { plan: sha256(plan), calibration: sha256(calibration), 'meta.json': sha256(meta), 'contact-ledger.md': sha256(ledger), preregistration: sha256(preregistration) },
        },
      },
    ],
    summary: "The run record of the S6 benchmark round: it fingerprints the round's rows.jsonl, byte for byte, and pins the plan, the calibration file, meta.json, the contact ledger and the preregistration by SHA-256. A rerun sends new requests and returns other bytes. What the run spent is meta.json's spentUsd, which this record pins by SHA-256.",
  };
  const recomputation = {
    ...common,
    contentHash: { sha256: sha256(summary) },
    output: summaryText,
    prompt: { text: scoreCommand, visibility: 'public' },
    queries: [{ tool: 'benchmark/scoring/analyze.mjs', arguments: { command: scoreCommand, commit, inputsHash, sha256: { 'rows.jsonl': rowsSha, 'meta.json': sha256(meta) } } }],
    lineage: { 'prov:wasDerivedFrom': { record: 'run', contentHash: { sha256: rowsSha } } },
    summary: "The recomputation record of the S6 benchmark round: it fingerprints the scorer's summary of the run's rows; running the scorer's command over rows.jsonl and meta.json recomputes it byte for byte.",
  };
  return { run, recomputation };
}

/** Problems with written records against the files they name; empty when
 *  each content hash, size, inline output and pin holds. */
export function checkRecords({ run, recomputation }, { rows, summary }) {
  const problems = [];
  const rowsSha = sha256(rows);
  if (run.contentHash?.sha256 !== rowsSha) problems.push('record 1: contentHash.sha256 is not the SHA-256 of rows.jsonl');
  if (run.output?.ref !== `blob:sha256:${run.contentHash?.sha256}`) problems.push("record 1: the BlobRef's ref is not the content hash");
  if (run.output?.size !== rows.length) problems.push("record 1: the BlobRef's size is not rows.jsonl's");
  if (recomputation.output !== summary.toString('utf8')) problems.push('record 2: the inline output is not summary.json');
  if (recomputation.contentHash?.sha256 !== sha256(summary)) problems.push('record 2: contentHash.sha256 is not the SHA-256 of summary.json');
  // The pins in each record's run entry are written by buildRecords from the
  // same files and are not re-read here: the check covers what a verifier
  // recomputes (the content hash, the BlobRef, the inline output) and the
  // lineage. The pins are signed assertions (the specification, §8.7.5).
  if (recomputation.lineage?.['prov:wasDerivedFrom']?.contentHash?.sha256 !== run.contentHash?.sha256) problems.push('record 2: its lineage does not name record 1');
  for (const [name, r] of [['record 1', run], ['record 2', recomputation]]) {
    if (r.producerProfile !== PRODUCER_PROFILE) problems.push(`${name}: producerProfile`);
    if (r.contentCanonicalization !== RAW_BYTES) problems.push(`${name}: contentCanonicalization`);
    if (!CAPTURE_METHODS.includes(r.metadata?.captureMethod)) problems.push(`${name}: captureMethod`);
    if (r.cost?.model !== 'none') problems.push(`${name}: cost`);
  }
  return problems;
}

function main() {
  const { values: o } = parseArgs({
    options: { run: { type: 'string' }, summary: { type: 'string' }, commit: { type: 'string' }, 'inputs-hash': { type: 'string' }, plan: { type: 'string' }, calibration: { type: 'string' }, preregistration: { type: 'string' }, out: { type: 'string' }, 'capture-method': { type: 'string', default: CAPTURE_METHOD_DEFAULT }, check: { type: 'string' } },
    strict: true,
  });
  const read = (p) => readFileSync(p);
  if (o.check) {
    const records = { run: JSON.parse(readFileSync(join(o.check, RECORD_FILES.run), 'utf8')), recomputation: JSON.parse(readFileSync(join(o.check, RECORD_FILES.recomputation), 'utf8')) };
    const problems = checkRecords(records, { rows: read(join(o.run, 'rows.jsonl')), summary: read(o.summary) });
    for (const p of problems) console.log(`  - ${p}`);
    console.log(problems.length ? `${o.check}: ${problems.length} problem(s)` : `${o.check}: both records hold against the files they name`);
    process.exit(problems.length ? 1 : 0);
  }
  for (const k of ['run', 'summary', 'commit', 'inputs-hash', 'plan', 'calibration', 'preregistration', 'out']) if (!o[k]) throw new Error(`--${k} is required`);
  if (existsSync(join(o.out, RECORD_FILES.run))) throw new Error(`${o.out} already holds the records; give another --out`);
  const records = buildRecords({
    rows: read(join(o.run, 'rows.jsonl')),
    meta: read(join(o.run, 'meta.json')),
    ledger: read(join(o.run, 'contact-ledger.md')),
    summary: read(o.summary),
    plan: read(o.plan),
    calibration: read(o.calibration),
    preregistration: read(o.preregistration),
    commit: o.commit,
    inputsHash: o['inputs-hash'],
    captureMethod: o['capture-method'],
  });
  mkdirSync(o.out, { recursive: true });
  for (const [k, file] of Object.entries(RECORD_FILES)) writeFileSync(join(o.out, file), `${JSON.stringify(records[k], null, 2)}\n`);
  console.log(`wrote ${Object.values(RECORD_FILES).map((f) => join(o.out, f)).join(' and ')} (unsigned; capture method ${o['capture-method']})`);
}

const invokedDirectly = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (invokedDirectly) main();
