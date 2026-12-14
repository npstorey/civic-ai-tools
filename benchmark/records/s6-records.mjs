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
//   node benchmark/records/s6-records.mjs --check <dir> --run <run dir> --summary <summary.json>
//
// `--check` reads either form under the two file names: the content this kit
// writes, or the two signed bundles benchmark/records/s6-sign.mjs writes.
//
// THE CONTENT IS THE PINNED BUILDER'S INPUT (SG-1). Each file is
// produce-core's EnvelopeInput (the specification's top-level fields, §8.1.1,
// and a BlobRef `output`, §8.1.5), less what the signing program sets at the
// sitting: `packageId`, `createdAt`, `signingKeyId`, `signer`, and record 2's
// lineage fields. The builder writes `metadata` and computes `contentHash`
// itself. As ruled (hub #346 comment 7684669190):
//   - C2: `prompt` the command as text, `promptVisibility` `full_text` (the
//     command is already public in the repository); `operationType`
//     `script-run` on both entries; record 1's `dataSources` names the
//     repository at the run commit, which the run read (its plan, questions
//     and inventories); record 2's names record 1's node, which exists only
//     once record 1 is built, so the signing program writes it;
//   - C3 = A: record 1's `output.url` is the raw URL of `rows.jsonl` pinned to
//     the commit that added the file, so a signed field names bytes that a
//     branch cannot move.
//
// THE TWO RECORDS (s6.md's table):
//   - record 1, the run: `output` is `rows.jsonl` by BlobRef (its SHA-256,
//     its url and its size); `contentCanonicalization` raw-bytes/v1, so the
//     content hash is the file's SHA-256; `queries[]` the run: the command,
//     the commit, the inputs' hash, and by SHA-256 the plan, the calibration
//     file, `meta.json`, `contact-ledger.md` and the preregistration; no
//     lineage;
//   - record 2, the recomputation: `output` the scorer's `summary.json`,
//     inline; raw-bytes/v1; `queries[]` the scorer's run: the command, the
//     commit, the inputs' hash, and by SHA-256 `rows.jsonl` and `meta.json`;
//     `lineage` names record 1 by its content hash. `lineage` is not an
//     envelope field: the signing program removes it and binds record 2 to
//     record 1's node in three signed places (C6 = A): a `prov:wasDerivedFrom`
//     edge in `provenance` to NODE_ID_PREFIX + record 1's envelope hash,
//     `extensions[EXTENSIONS_KEY].derivedFrom` with that hash and the content
//     hash, and the `dataSources` entry;
//   - both: `producerProfile` `scripted-recomputation/routing-yardstick`,
//     `type` content/analysis/v1, `cost` `{"model": "none"}`, `skillMetadata`
//     `{}`, `trace` `{"resourceSpans": []}`, and `captureMethod` the capture
//     label, `script-run` for both by GA3's D2 = A (Card P-10); D3 = A keeps
//     the packages in benchmark/runs/2026-12-12/records/ (Card P-11).
//
// THE NAMES THE SIGNING PROGRAM WRITES are defined here and imported by
// benchmark/records/s6-sign.mjs: the signer's display name, both
// `dataSources` entries (repositorySource, recordSource), the two id
// prefixes, the `extensions` key, and the bundle's visibility,
// contentProfile, protocolVersion and subject titles. `checkRecords` compares
// each of them with the value written, except FILE_ID_PREFIX, the id of
// record 2's summary node. It also compares each bundle's
// signature.algorithm with SIGNATURE_ALGORITHM, the value produce-core
// writes.
//
// Outside benchmark/runner/ and benchmark/scoring/, so outside the inputs'
// hash. It imports only Node's own modules.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';

export const PRODUCER_PROFILE = 'scripted-recomputation/routing-yardstick';
export const RAW_BYTES = 'https://typedstandards.org/canonicalization/raw-bytes/v1';
export const CONTENT_TYPE = 'content/analysis/v1';
/** The labels the verifier resolves for this profile type; GA3 kept script-run (D2 = A). */
export const CAPTURE_METHODS = Object.freeze(['script-run', 'tool-emitted']);
export const CAPTURE_METHOD_DEFAULT = 'script-run';
export const RECORD_FILES = Object.freeze({ run: 'record-1-run.json', recomputation: 'record-2-recomputation.json' });
/** C2: each record's one `queries[]` entry is a script's run. */
export const OPERATION_TYPE = 'script-run';
export const REPOSITORY_URL = 'https://github.com/npstorey/civic-ai-tools';
/** C3 = A: rows.jsonl at a56428a5, the commit that added it (an ancestor of main). */
export const ROWS_URL = `https://raw.githubusercontent.com/npstorey/civic-ai-tools/a56428a5ccfa7d6b02b584747640c604f1e1c240/benchmark/runs/2026-12-12/2026-11-05-run-152340/rows.jsonl`;
/** C6 = A, the two signed names: record 1's node in record 2's graph is this
 *  prefix and its envelope hash; record 2's `extensions` key. */
export const NODE_ID_PREFIX = 'urn:civic-ai-tools:benchmark-s6:node:';
export const FILE_ID_PREFIX = 'urn:civic-ai-tools:benchmark-s6:file:sha256:';
export const EXTENSIONS_KEY = 'org.civicaitools.benchmark-s6';
/** `signer.displayName`, required by §8.1.1; signed into both records. */
export const SIGNER_DISPLAY_NAME = 'civic-ai-tools S6 benchmark records';
/** The commitment view's disclosure state (§8.8.1): both records are public. */
export const VISIBILITY = 'public';
/** §8.8.1's value for a package that carries no content profile, as both do. */
export const CONTENT_PROFILE = 'default';
/** The view's `protocolVersion`: the value the pinned produce-core 0.10.0's
 *  buildCommitmentView emits, which it does not export. */
export const PROTOCOL_VERSION = '0.1.0';
/** Each bundle's `signature.algorithm`: the value the pinned produce-core
 *  0.10.0 writes for an Ed25519 key, its `SIGNING_ALGORITHM`
 *  (dist/signing.js:25), set on every signature at dist/signing.js:155. */
export const SIGNATURE_ALGORITHM = 'Ed25519ph';
/** Each bundle's `subjectTitle`. */
export const SUBJECT_TITLES = Object.freeze({ run: 'The S6 benchmark round: the run record', recomputation: 'The S6 benchmark round: the recomputation record' });

/** Record 1's one `dataSources` entry (C2): the repository at the run commit,
 *  read when the run started. */
export function repositorySource({ commit, accessTimestamp }) {
  return { sourceId: 'civic-ai-tools', catalogType: 'git-repository', portalUrl: REPOSITORY_URL, datasetId: commit, accessTimestamp };
}

/** Record 2's one `dataSources` entry (C2): record 1's node, by its envelope
 *  hash, read when record 2 was made. */
export function recordSource({ runEnvelopeHash, accessTimestamp }) {
  return { sourceId: 's6-run-record', catalogType: 'record-package', portalUrl: REPOSITORY_URL, datasetId: runEnvelopeHash, accessTimestamp };
}

/** Whether a Rekor entry id names the carried entry body: the id is the
 *  entry's UUID, optionally after a 16-hex tree id, and the UUID is the
 *  RFC 6962 leaf hash, SHA-256(0x00 || body), of the canonical entry body the
 *  log returns. The tree id is not checked. */
export function rekorEntryIdNamesBody(entryId, entryBody) {
  if (typeof entryId !== 'string' || !/^(?:[0-9a-f]{16})?[0-9a-f]{64}$/.test(entryId) || typeof entryBody !== 'string') return false;
  const leaf = createHash('sha256').update(Buffer.concat([Buffer.from([0]), Buffer.from(entryBody, 'base64')])).digest('hex');
  return entryId.slice(-64) === leaf;
}

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** The two records' content from the files they name (each `{ bytes }` or a
 *  path) and the run's facts. */
export function buildRecords({ rows, meta, ledger, summary, plan, calibration, preregistration, commit, inputsHash, captureMethod = CAPTURE_METHOD_DEFAULT }) {
  if (!CAPTURE_METHODS.includes(captureMethod)) throw new Error(`capture method ${captureMethod}: one of ${CAPTURE_METHODS.join(', ')}`);
  if (!/^[0-9a-f]{40}$/.test(commit ?? '')) throw new Error('--commit: the run commit, 40 hex characters');
  if (!/^[0-9a-f]{64}$/.test(inputsHash ?? '')) throw new Error("--inputs-hash: the inputs' hash, 64 hex characters");
  const summaryText = summary.toString('utf8');
  if (!Buffer.from(summaryText, 'utf8').equals(summary)) throw new Error('summary.json is not valid UTF-8, so it cannot be inlined');
  const metaJson = JSON.parse(meta.toString('utf8'));
  if (typeof metaJson.startedAt !== 'string' || Number.isNaN(Date.parse(metaJson.startedAt))) throw new Error("meta.json has no startedAt, the time record 1's data source was read");
  const rowsSha = sha256(rows);
  const common = { type: CONTENT_TYPE, producerProfile: PRODUCER_PROFILE, contentCanonicalization: RAW_BYTES, captureMethod, cost: { model: 'none' }, skillMetadata: {}, trace: { resourceSpans: [] } };
  const runCommand = `node benchmark/runner/run.mjs --plan benchmark/runner/plans/s6.json --open-weight ${JSON.parse(meta.toString('utf8')).openWeight ?? '<slug>'} --calibration <file> --cap <CAP minus 2>`;
  const scoreCommand = 'node benchmark/scoring/analyze.mjs <run dir> --out <file>';
  const run = {
    ...common,
    output: { ref: `blob:sha256:${rowsSha}`, url: ROWS_URL, contentType: 'application/x-ndjson', size: rows.length },
    prompt: runCommand,
    promptVisibility: 'full_text',
    queries: [
      {
        tool: 'benchmark/runner/run.mjs',
        operationType: OPERATION_TYPE,
        arguments: {
          command: runCommand,
          commit,
          inputsHash,
          sha256: { plan: sha256(plan), calibration: sha256(calibration), 'meta.json': sha256(meta), 'contact-ledger.md': sha256(ledger), preregistration: sha256(preregistration) },
        },
      },
    ],
    dataSources: [repositorySource({ commit, accessTimestamp: metaJson.startedAt })],
    summary: "The run record of the S6 benchmark round: it fingerprints the round's rows.jsonl, byte for byte, and pins the plan, the calibration file, meta.json, the contact ledger and the preregistration by SHA-256. A rerun sends new requests and returns other bytes. What the run spent is meta.json's spentUsd, which this record pins by SHA-256.",
  };
  const recomputation = {
    ...common,
    output: summaryText,
    prompt: scoreCommand,
    promptVisibility: 'full_text',
    queries: [{ tool: 'benchmark/scoring/analyze.mjs', operationType: OPERATION_TYPE, arguments: { command: scoreCommand, commit, inputsHash, sha256: { 'rows.jsonl': rowsSha, 'meta.json': sha256(meta) } } }],
    lineage: { 'prov:wasDerivedFrom': { record: 'run', contentHash: { sha256: rowsSha } } },
    summary: "The recomputation record of the S6 benchmark round: it fingerprints the scorer's summary of the run's rows; running the scorer's command over rows.jsonl and meta.json recomputes it byte for byte.",
  };
  return { run, recomputation };
}

/** The `prov:wasDerivedFrom` targets in a package's provenance graph. */
export function lineageTargets(pkg) {
  const graph = pkg?.provenance?.['@graph'];
  if (!Array.isArray(graph)) return [];
  return graph.flatMap((node) => [node?.['prov:wasDerivedFrom'] ?? []].flat()).map((ref) => ref?.['@id']);
}

/** Problems with the shape both forms share, by record. */
function shapeProblems(name, r, { promptVisibility, operationTypes, rejected, captureMethod }) {
  const problems = [];
  if (r.producerProfile !== PRODUCER_PROFILE) problems.push(`${name}: producerProfile`);
  if (r.type !== CONTENT_TYPE) problems.push(`${name}: type`);
  if (r.contentCanonicalization !== RAW_BYTES) problems.push(`${name}: contentCanonicalization`);
  if (!CAPTURE_METHODS.includes(captureMethod)) problems.push(`${name}: captureMethod`);
  if (r.cost?.model !== 'none') problems.push(`${name}: cost`);
  if (promptVisibility !== 'full_text') problems.push(`${name}: promptVisibility is not full_text`);
  if (operationTypes.length !== 1 || operationTypes[0] !== OPERATION_TYPE) problems.push(`${name}: queries[] is not one entry with operationType ${OPERATION_TYPE}`);
  // The entry is the script's completed run: a record whose entry carries the
  // rejection marker states a run that did not happen (and §8.1.1 then lets
  // `dataSources` be empty), so it is a problem, not a shape.
  if (rejected) problems.push(`${name}: its queries[] entry is stated as rejected (failed)`);
  return problems;
}

function blobRefProblems(output, rows) {
  const problems = [];
  const rowsSha = sha256(rows);
  if (output?.ref !== `blob:sha256:${rowsSha}`) problems.push("record 1: the BlobRef's ref is not the SHA-256 of rows.jsonl");
  if (output?.size !== rows.length) problems.push("record 1: the BlobRef's size is not rows.jsonl's");
  if (output?.url !== ROWS_URL) problems.push("record 1: the BlobRef's url is not the pinned raw URL");
  if (typeof output?.contentType !== 'string') problems.push("record 1: the BlobRef has no contentType");
  return problems;
}

/** meta.json's `startedAt`, or null. */
function startedAtOf(meta) {
  try {
    const t = JSON.parse(Buffer.from(meta).toString('utf8'))?.startedAt;
    return typeof t === 'string' ? t : null;
  } catch {
    return null;
  }
}

/** Record 1's `dataSources`, every field, against repositorySource: the commit
 *  its run entry names and meta.json's `startedAt`. */
function repositorySourceProblems(r, meta) {
  const commit = r.queries?.[0]?.arguments?.commit;
  const startedAt = meta === undefined ? null : startedAtOf(meta);
  if (startedAt === null) return ["record 1: meta.json was not given or has no startedAt, so its dataSources entry cannot be compared"];
  const ok = /^[0-9a-f]{40}$/.test(commit ?? '') && Array.isArray(r.dataSources) && r.dataSources.length === 1 && isDeepStrictEqual(r.dataSources[0], repositorySource({ commit, accessTimestamp: startedAt }));
  return ok ? [] : ['record 1: dataSources is not the one entry repositorySource gives: the repository at the run commit, read at meta.json startedAt'];
}

/** Problems with the content this kit writes, against the files it names. */
function contentProblems({ run, recomputation }, { rows, summary, meta }) {
  const problems = [];
  const rowsSha = sha256(rows);
  problems.push(...blobRefProblems(run.output, rows));
  if (recomputation.output !== summary.toString('utf8')) problems.push('record 2: the inline output is not summary.json');
  // The pins in each record's run entry are written by buildRecords from the
  // same files and are not re-read here: the check covers what a verifier
  // recomputes (the content hash, the BlobRef, the inline output) and the
  // lineage. The pins are signed assertions (the specification, §8.7.5).
  if (recomputation.lineage?.['prov:wasDerivedFrom']?.contentHash?.sha256 !== rowsSha) problems.push('record 2: its lineage does not name record 1');
  if ('lineage' in run) problems.push('record 1: it has a lineage');
  problems.push(...repositorySourceProblems(run, meta));
  if ('dataSources' in recomputation) problems.push("record 2: dataSources is written by the signing program, which names record 1's node");
  for (const [name, r] of [['record 1', run], ['record 2', recomputation]]) {
    if (typeof r.prompt !== 'string') problems.push(`${name}: prompt is not the command's text`);
    problems.push(...shapeProblems(name, r, { promptVisibility: r.promptVisibility, operationTypes: (r.queries ?? []).map((q) => q?.operationType), rejected: (r.queries ?? []).some((q) => q?.failed !== undefined), captureMethod: r.captureMethod }));
  }
  return problems;
}

/** Problems with the two signed bundles, against the files they name. The
 *  envelope hashes are the bundles' stated ones: the verifying script
 *  (benchmark/records/s6-verify.mjs) recomputes them. */
function bundleProblems({ run: b1, recomputation: b2 }, { rows, summary, meta }) {
  const problems = [];
  const p1 = b1.package ?? {};
  const p2 = b2.package ?? {};
  const rowsSha = sha256(rows);
  for (const [name, b] of [['record 1', b1], ['record 2', b2]]) if (!/^[0-9a-f]{64}$/.test(b.packageHash ?? '')) problems.push(`${name}: the bundle states no envelope hash`);
  problems.push(...blobRefProblems(p1.output, rows));
  if (p1.contentHash?.sha256 !== rowsSha) problems.push('record 1: contentHash.sha256 is not the SHA-256 of rows.jsonl');
  if (p2.output !== summary.toString('utf8')) problems.push('record 2: the inline output is not summary.json');
  if (p2.contentHash?.sha256 !== sha256(summary)) problems.push('record 2: contentHash.sha256 is not the SHA-256 of summary.json');
  const node = `${NODE_ID_PREFIX}${b1.packageHash}`;
  const targets = lineageTargets(p2);
  if (targets.length !== 1 || targets[0] !== node) problems.push("record 2: its one prov:wasDerivedFrom target is not record 1's node");
  if (lineageTargets(p1).length !== 0) problems.push('record 1: it has a lineage');
  const derived = p2.extensions?.[EXTENSIONS_KEY]?.derivedFrom;
  if (derived?.envelopeHash !== b1.packageHash || derived?.contentHash?.sha256 !== rowsSha || derived?.packageId !== p1.metadata?.packageId) problems.push(`record 2: extensions["${EXTENSIONS_KEY}"].derivedFrom does not name record 1`);
  // Record 2's entry, every field, against recordSource: record 1's node, read when record 2 was made.
  const recordEntry = recordSource({ runEnvelopeHash: b1.packageHash, accessTimestamp: p2.metadata?.createdAt });
  if (!(Array.isArray(p2.dataSources) && p2.dataSources.length === 1 && isDeepStrictEqual(p2.dataSources[0], recordEntry))) problems.push("record 2: dataSources is not the one entry recordSource gives: record 1's node, read when record 2 was made");
  problems.push(...repositorySourceProblems(p1, meta));
  for (const [n, name, b, p] of [['run', 'record 1', b1, p1], ['recomputation', 'record 2', b2, p2]]) {
    problems.push(...shapeProblems(name, p, { promptVisibility: p.prompt?.visibility, operationTypes: (p.queries ?? []).map((q) => q?.operationType), rejected: (p.queries ?? []).some((q) => q?.failed !== undefined), captureMethod: p.metadata?.captureMethod }));
    if (p.signer?.bindingTier !== 'pseudonymous' || !/^did:key:z/.test(p.signer?.identifier ?? '')) problems.push(`${name}: the signer is not a key-derived identifier at pseudonymous`);
    if (p.signer?.displayName !== SIGNER_DISPLAY_NAME) problems.push(`${name}: signer.displayName is not SIGNER_DISPLAY_NAME`);
    if (p.metadata?.signingKeyId !== p.signer?.identifier || b.signature?.kid !== p.signer?.identifier) problems.push(`${name}: the key id is not the signer's identifier`);
    // Unsigned, and load-bearing for a verifier (§8.8.1): compared with produce-core's value.
    if (b.signature?.algorithm !== SIGNATURE_ALGORITHM) problems.push(`${name}: signature.algorithm is not SIGNATURE_ALGORITHM`);
    // Seven of the commitment view's fields restate the signed package, and
    // each is compared with the package's value.
    const restated = { contentHash: p.contentHash, contentCanonicalization: p.contentCanonicalization, captureMethod: p.metadata?.captureMethod, producerProfile: p.producerProfile, type: p.type, signer: p.signer, subjectSummary: p.summary };
    for (const [k, want] of Object.entries(restated)) if (JSON.stringify(b[k]) !== JSON.stringify(want)) problems.push(`${name}: the bundle's ${k} is not the package's`);
    // Four more are the signing program's own, unsigned, and each is compared
    // with the value defined in this file.
    const own = { visibility: VISIBILITY, contentProfile: CONTENT_PROFILE, protocolVersion: PROTOCOL_VERSION, subjectTitle: SUBJECT_TITLES[n] };
    for (const [k, want] of Object.entries(own)) if (b[k] !== want) problems.push(`${name}: the bundle's ${k} is not the generator's value`);
    // The entry id is unsigned too: it is checked against the carried entry
    // body, which the inclusion proof binds to the log.
    if (!rekorEntryIdNamesBody(b.rekorEntryId, b.rekorEntryBody)) problems.push(`${name}: rekorEntryId is not the log's id for the carried entry body (its last 64 hex characters are not the body's RFC 6962 leaf hash)`);
  }
  if (p1.signer?.identifier !== p2.signer?.identifier) problems.push('the two records are not signed by one key');
  return problems;
}

/** Problems with written records against the files they name (`files`:
 *  `rows`, `summary` and `meta`, the bytes of rows.jsonl, summary.json and
 *  meta.json). Reads the content this kit writes, or the two signed bundles.
 *  Empty when each of these holds: record 1's BlobRef (its ref, size, url and
 *  contentType) against rows.jsonl; record 2's inline output against
 *  summary.json; on bundles, each contentHash against its file and each
 *  bundle's envelope hash stated; the lineage (record 2's one
 *  prov:wasDerivedFrom target, its `extensions` entry, and record 1 with
 *  none); both `dataSources` entries, every field, against repositorySource
 *  and recordSource; the shape (profile, type, canonicalization, capture
 *  method, cost, prompt visibility, one script-run entry, none marked
 *  failed); on bundles, the signer (key-derived, pseudonymous, one key for
 *  both, SIGNER_DISPLAY_NAME), the key id, signature.algorithm against
 *  SIGNATURE_ALGORITHM, the view's eleven fields named
 *  above, and the entry id against the carried entry body. It does not
 *  re-read the pins in `queries[]` (signed assertions, §8.7.5), recompute an
 *  envelope hash, or verify a signature, a timestamp or a log proof; the
 *  verifying script (benchmark/records/s6-verify.mjs) does those last four. */
export function checkRecords(records, files) {
  const bundles = 'package' in records.run || 'package' in records.recomputation;
  return bundles ? bundleProblems(records, files) : contentProblems(records, files);
}

function main() {
  const { values: o } = parseArgs({
    options: { run: { type: 'string' }, summary: { type: 'string' }, commit: { type: 'string' }, 'inputs-hash': { type: 'string' }, plan: { type: 'string' }, calibration: { type: 'string' }, preregistration: { type: 'string' }, out: { type: 'string' }, 'capture-method': { type: 'string', default: CAPTURE_METHOD_DEFAULT }, check: { type: 'string' } },
    strict: true,
  });
  const read = (p) => readFileSync(p);
  if (o.check) {
    const records = { run: JSON.parse(readFileSync(join(o.check, RECORD_FILES.run), 'utf8')), recomputation: JSON.parse(readFileSync(join(o.check, RECORD_FILES.recomputation), 'utf8')) };
    const problems = checkRecords(records, { rows: read(join(o.run, 'rows.jsonl')), summary: read(o.summary), meta: read(join(o.run, 'meta.json')) });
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
