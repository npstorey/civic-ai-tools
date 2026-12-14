#!/usr/bin/env node
// The program that signs the S6 round's two records (hub #346; SG-1, Card C1
// = A as ruled in comment 7684669190), on the pinned
// @typedstandards/produce-core and @typedstandards/verify-core. It adds no
// dependency: both resolve from the hub's lockfile install.
//
//   node benchmark/records/s6-sign.mjs assemble --records <dir> --run <run dir> --out <dir> [--summary <file>]
//   node benchmark/records/s6-sign.mjs prove --run <run dir> --out <dir> [--summary <file>]
//
// `--records` is the folder benchmark/records/s6-records.mjs wrote; `--run`
// holds rows.jsonl (and summary.json, unless `--summary` names it).
//
// THE KEY (rider 6, comment 7685035255). The program reads the key from one
// environment variable, S6_SIGNING_KEY, the way `op run` hands a secret to a
// process: the standard base64 of a 32-byte Ed25519 seed or of a PKCS8 DER
// Ed25519 key, the two forms produce-core's signEnvelopeHash takes. It reads
// no key from an argument or a file, and prints, logs or writes no key
// material: what it prints and writes are the public key and the identifier
// derived from it. Only `assemble` reads the key; `prove` needs none.
//
// THE SIGNER (C4 = A): key-derived. `signer.identifier` is the key's did:key,
// `bindingTier` `pseudonymous`, and the same string is the key id and
// `metadata.signingKeyId`. No registry is written or named.
//
// THE STAGES. Each refuses to overwrite its own output.
//   assemble: build record 1's envelope; sign it; fix its envelope hash;
//     write record 2's lineage (C6 = A): a `prov:wasDerivedFrom` edge in its
//     `provenance` to record 1's node, `extensions` naming record 1's envelope
//     hash and content hash, and its `dataSources` entry (C2); build and sign
//     record 2; verify both under the pinned verifier with the network
//     blocked. Only when that passes does it write the two packages, the two
//     signatures and assemble.json, which records that the local verification
//     passed.
//   prove (C5 = A): only after a passed local verification, which it runs
//     again on the files before anything else. It prints what goes public
//     (rider 7), then requests the RFC 3161 timestamps for both nodes, then
//     the two log entries, from the two hosts the specification names
//     (§8.3.2: freetsa.org, and Rekor at rekor.sigstore.dev). A saved answer
//     is never requested again. Then it writes one self-contained bundle per
//     record (C7 = A) under bundles/, with the generator's two file names.
//   On a failure (S4 = A): if the first timestamp request fails, it stops with
//     nothing written past the local stage. Once a log request has been sent,
//     any failure stops the stage with exit 2, writes proofs/stopped.json and
//     prints a `hand over:` line naming what was obtained; a later run sends
//     nothing, and the seat rules what follows. A rerun counts a log request
//     as sent when the folder shows one: a log attempt or a saved log answer
//     for either record, a log entry in proofs/proof-log.json, or a
//     proof-log.json that does not read as one.
//
// THE ONE APPEND FILE. proofs/proof-log.json is the one file this program
// rewrites: each request adds an entry once its answer or its error is in,
// except a first timestamp request that fails, which writes nothing (above);
// the entries already in it are read back and kept. Every other output is
// written once and never overwritten (the `wx` flag).
//
// THE COMMAND LINE. No message this program prints, to stdout, stderr or a
// file, contains the value of a command-line argument, positional or option:
// a message gives a count, or the option's name.
//
// Outside benchmark/runner/ and benchmark/scoring/, so outside the inputs'
// hash.

import { createHash, randomUUID as nodeRandomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  DCTERMS_NS,
  PROV_NS,
  buildCommitmentView,
  buildEnvelope,
  buildRekorProposal,
  buildTimestampRequest,
  deriveKeyDerivedIdentifierFromKey,
  derivePublicKeySpki,
  makeEntityNode,
  makeProvContext,
  makeProvGraph,
  parseRekorResponse,
  provWasDerivedFrom,
  signEnvelopeHash,
} from '@typedstandards/produce-core';
import {
  FREETSA_ROOT_ANCHORS,
  REKOR_LOG_ANCHORS,
  parseInclusionProof,
  rekorHashForPackage,
  verifyRecord,
  verifyRekorInclusion,
  verifyRfc3161Timestamp,
} from '@typedstandards/verify-core';
import {
  CONTENT_PROFILE,
  EXTENSIONS_KEY,
  FILE_ID_PREFIX,
  NODE_ID_PREFIX,
  RECORD_FILES,
  SIGNER_DISPLAY_NAME,
  SUBJECT_TITLES,
  VISIBILITY,
  checkRecords,
  lineageTargets,
  recordSource,
} from './s6-records.mjs';

export const KEY_ENV = 'S6_SIGNING_KEY';
/** The specification's two services (§8.3.2). */
export const TSA_URL = 'https://freetsa.org/tsr';
export const LOG_URL = 'https://rekor.sigstore.dev/api/v1/log/entries';
/** The command line's only options: none of them carries a key. */
export const CLI_OPTIONS = Object.freeze({ records: { type: 'string' }, run: { type: 'string' }, summary: { type: 'string' }, out: { type: 'string' } });

const NODES = ['run', 'recomputation'];
const LABEL = { run: 'record 1', recomputation: 'record 2' };
const stem = (n) => RECORD_FILES[n].replace(/\.json$/, '');
export const OUTPUTS = Object.freeze({
  packages: Object.fromEntries(NODES.map((n) => [n, `${stem(n)}.package.json`])),
  signatures: Object.fromEntries(NODES.map((n) => [n, `${stem(n)}.signature.json`])),
  assembleRecord: 'assemble.json',
  proofs: Object.fromEntries(
    NODES.map((n) => [n, { tsq: `proofs/${stem(n)}.tsq`, tsr: `proofs/${stem(n)}.tsr`, logProposal: `proofs/${stem(n)}.log-proposal.json`, logAttempt: `proofs/${stem(n)}.log-attempt.json`, logResponse: `proofs/${stem(n)}.log-response.json` }]),
  ),
  proofLog: 'proofs/proof-log.json',
  stopped: 'proofs/stopped.json',
  bundles: Object.fromEntries(NODES.map((n) => [n, `bundles/${RECORD_FILES[n]}`])),
});

/** A stop the program reports as `stopped: <message>`, with its exit code: 1
 *  before anything is public, 2 once a log request has been sent. */
export class Stop extends Error {
  constructor(message, exitCode) {
    super(message);
    this.exitCode = exitCode;
  }
}

const sha256 = (b) => createHash('sha256').update(b).digest('hex');
const toText = (v) => `${JSON.stringify(v, null, 2)}\n`;

/** An error as text with no path in it: a system error by its code and call,
 *  any other by the first line of its message. */
export function describe(e) {
  if (e && typeof e === 'object' && typeof e.code === 'string' && typeof e.syscall === 'string') return `${e.code} on ${e.syscall}`;
  return String(e?.message ?? e).split('\n')[0];
}

/** A file read, named in a failure by `what` (a file name and the option
 *  whose folder holds it), never by its path. */
function readNamed(path, what) {
  try {
    return readFileSync(path);
  } catch (e) {
    throw new Stop(`${what} could not be read (${describe(e)})`, 1);
  }
}
function readNamedJson(path, what) {
  const bytes = readNamed(path, what);
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch {
    throw new Stop(`${what} is not JSON`, 1);
  }
}
const b64 = (bytes) => Buffer.from(bytes).toString('base64');
const require = createRequire(import.meta.url);
const versionOf = (name) => JSON.parse(readFileSync(require.resolve(`${name}/package.json`), 'utf8')).version;

/** The key from the environment, as bytes. The value is never echoed. */
function readKey(env) {
  const value = env[KEY_ENV];
  if (!value) throw new Stop(`${KEY_ENV} is not set: the key reaches this program only through the environment (for example \`op run\`), never through an argument or a file`, 1);
  const text = value.trim();
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(text) || text.length % 4 !== 0) throw new Stop(`${KEY_ENV} is not standard base64 of a 32-byte Ed25519 seed or a PKCS8 DER Ed25519 key`, 1);
  const key = new Uint8Array(Buffer.from(text, 'base64'));
  try {
    derivePublicKeySpki(key);
  } catch {
    key.fill(0);
    throw new Stop(`${KEY_ENV} is not a 32-byte Ed25519 seed or a PKCS8 DER Ed25519 key`, 1);
  }
  return key;
}

/** Whether a log entry body records `envelopeHash`: its `spec.data.hash` is
 *  `sha512` with the value verify-core's `rekorHashForPackage` gives, the
 *  comparison check #8 makes (verify-core's internal entryRecordsPackage,
 *  which its index does not export). */
export function entryRecordsHash(entryBody, envelopeHash) {
  try {
    const hash = JSON.parse(Buffer.from(entryBody, 'base64').toString('utf8'))?.spec?.data?.hash;
    return hash?.algorithm === 'sha512' && hash.value === rekorHashForPackage(envelopeHash);
  } catch {
    return false;
  }
}

/** Record 2's lineage fields, bound to record 1's fixed envelope hash (C6 = A, C2). */
export function lineageFields({ runEnvelopeHash, runPackageId, rowsSha256, summarySha256, accessTimestamp }) {
  const node = `${NODE_ID_PREFIX}${runEnvelopeHash}`;
  return {
    dataSources: [recordSource({ runEnvelopeHash, accessTimestamp })],
    provenance: makeProvGraph(makeProvContext({ prov: PROV_NS, dcterms: DCTERMS_NS }), [
      makeEntityNode(node, { 'dcterms:description': 'The run record of the S6 benchmark round, identified by its envelope hash' }),
      makeEntityNode(`${FILE_ID_PREFIX}${summarySha256}`, { 'dcterms:title': 'summary.json', ...provWasDerivedFrom([node]) }),
    ]),
    extensions: { [EXTENSIONS_KEY]: { derivedFrom: { record: 'run', envelopeHash: runEnvelopeHash, packageId: runPackageId, contentHash: { sha256: rowsSha256 } } } },
  };
}

/**
 * Both records under the pinned verifier with the network blocked:
 * `globalThis.fetch` counts and throws, and the verifier's fetch answers only
 * record 1's signed url, with the local rows.jsonl. No registry and no log
 * entry id are handed over. Returns the lines and whether every check passed.
 */
export async function verifyLocally({ packages, hashes, signatures, rows }) {
  const realFetch = globalThis.fetch;
  let blocked = 0;
  let reads = 0;
  const lines = [];
  let passed = true;
  globalThis.fetch = async (url) => {
    blocked += 1;
    throw new Error(`network blocked: ${url}`);
  };
  const ab = rows.buffer.slice(rows.byteOffset, rows.byteOffset + rows.byteLength);
  const rowsFetch = async (url) => {
    if (url !== packages.run?.output?.url) {
      blocked += 1;
      throw new Error(`network blocked: ${url}`);
    }
    reads += 1;
    return { ok: true, status: 200, headers: { get: () => null }, arrayBuffer: async () => ab };
  };
  const recomputed = {};
  try {
    for (const n of NODES) {
      const r = await verifyRecord({ package: packages[n], packageHash: hashes[n], signature: signatures[n] }, { fetch: rowsFetch });
      recomputed[n] = r.recomputedHash;
      const blobOk = n === 'run' ? r.blobRefs.length === 1 && r.blobRefs[0].ok : r.blobRefs.length === 0;
      const checks = [
        ['#1', r.envelopeIntegrity.status, r.envelopeIntegrity.status === 'verified'],
        ['#2', String(r.signatureValid), r.signatureValid === true],
        ['#3', r.contentCanonicalization?.status, r.contentCanonicalization?.status === 'ok'],
        ['#4', r.contentHash?.status, r.contentHash?.status === 'ok'],
        ['#5', r.keyTrust?.status, r.keyTrust?.status === 'self_certified'],
        ['#6', r.signingKeyIdConsistency?.status, r.signingKeyIdConsistency?.status === 'ok'],
        ['#9', r.blobRefs.map((b) => `${b.field}:${b.ok ? 'ok' : b.reason}`).join(',') || 'none', blobOk],
        ['#12', r.typeResolution?.status, r.typeResolution?.status === 'ok'],
        ['#13', r.nodeId === hashes[n] ? 'ok' : 'differs', r.nodeId === hashes[n]],
        ['#14', r.signerIdentity?.status, r.signerIdentity?.status === 'key_derived_match'],
        ['#15', r.captureMethodVocab?.status, r.captureMethodVocab?.status === 'ok'],
      ];
      const failed = checks.filter(([, , ok]) => !ok).map(([id]) => id);
      if (failed.length) passed = false;
      lines.push(`local: ${LABEL[n]} ${checks.map(([id, v]) => `${id} ${v}`).join(', ')}${failed.length ? `; FAILED ${failed.join(' ')}` : ''}`);
    }
  } finally {
    globalThis.fetch = realFetch;
  }
  // The edge, checked before anything is written: record 2's one target is record 1's recomputed hash.
  const targets = lineageTargets(packages.recomputation);
  const edgeOk = targets.length === 1 && targets[0] === `${NODE_ID_PREFIX}${recomputed.run}` && packages.recomputation?.extensions?.[EXTENSIONS_KEY]?.derivedFrom?.envelopeHash === recomputed.run;
  if (!edgeOk) passed = false;
  lines.push(`local: record 2 lineage ${edgeOk ? `prov:wasDerivedFrom ${targets[0]}` : `FAILED (${targets.length} target(s))`}`);
  if (blocked !== 0) passed = false;
  lines.push(`local: fetch calls ${blocked}, rows.jsonl reads ${reads}`);
  return { passed, lines, fetchCalls: blocked, reads };
}

function readRecordInputs({ records, run, summary }) {
  for (const [k, v] of Object.entries({ records, run })) if (!v) throw new Stop(`--${k} is required`, 1);
  const rows = readNamed(join(run, 'rows.jsonl'), 'rows.jsonl in the --run folder');
  const summaryBytes = summary ? readNamed(summary, 'the --summary file') : readNamed(join(run, 'summary.json'), 'summary.json in the --run folder');
  const meta = readNamed(join(run, 'meta.json'), 'meta.json in the --run folder');
  return { rows, summaryBytes, meta };
}

/** Stages 1 to 6: build, sign and verify both records locally, then write them. */
export async function assemble({ records, run, out, summary }, deps = {}) {
  const say = deps.log ?? console.log;
  const now = deps.now ?? (() => new Date());
  const uuid = deps.randomUUID ?? nodeRandomUUID;
  if (!out) throw new Stop('--out is required', 1);
  const outputs = [...Object.values(OUTPUTS.packages), ...Object.values(OUTPUTS.signatures), OUTPUTS.assembleRecord];
  for (const f of outputs) if (existsSync(join(out, f))) throw new Stop(`the --out folder already holds ${f}; this stage never overwrites its output`, 1);
  const { rows, summaryBytes, meta } = readRecordInputs({ records, run, summary });
  const input = Object.fromEntries(NODES.map((n) => [n, readNamedJson(join(records, RECORD_FILES[n]), `${RECORD_FILES[n]} in the --records folder`)]));
  const problems = checkRecords(input, { rows, summary: summaryBytes, meta });
  if (problems.length) throw new Stop(`the records in the --records folder do not hold against the files they name: ${problems.join('; ')}`, 1);

  const key = readKey(deps.env ?? process.env);
  let built;
  let identifier;
  let publicKey;
  try {
    identifier = deriveKeyDerivedIdentifierFromKey(key);
    publicKey = derivePublicKeySpki(key);
    const signer = { bindingTier: 'pseudonymous', identifier, displayName: SIGNER_DISPLAY_NAME };
    const signing = { signingKeyId: identifier, signer };
    // Stages 1-3: record 1 built and signed; its envelope hash is fixed from here on.
    const ids = { run: { packageId: uuid(), createdAt: now().toISOString() } };
    const run1 = buildEnvelope({ ...input.run, ...ids.run, ...signing });
    const sig1 = signEnvelopeHash(run1.envelopeHash, key, identifier);
    // Stage 4: record 2's lineage, written against record 1's fixed hash.
    ids.recomputation = { packageId: uuid(), createdAt: now().toISOString() };
    const { lineage, ...rest } = input.recomputation;
    const bound = lineageFields({ runEnvelopeHash: run1.envelopeHash, runPackageId: ids.run.packageId, rowsSha256: lineage['prov:wasDerivedFrom'].contentHash.sha256, summarySha256: sha256(Buffer.from(rest.output, 'utf8')), accessTimestamp: ids.recomputation.createdAt });
    // Stage 5: record 2 built and signed.
    const rec2 = buildEnvelope({ ...rest, ...bound, ...ids.recomputation, ...signing });
    const sig2 = signEnvelopeHash(rec2.envelopeHash, key, identifier);
    built = { ids, envelopes: { run: run1, recomputation: rec2 }, signatures: { run: sig1, recomputation: sig2 } };
  } finally {
    key.fill(0);
  }
  // Stage 6: the local verification, over the exact text that would be written.
  const texts = { packages: {}, signatures: {} };
  const parsed = { packages: {}, signatures: {} };
  const hashes = {};
  for (const n of NODES) {
    texts.packages[n] = toText(built.envelopes[n].pkg);
    texts.signatures[n] = toText(built.signatures[n]);
    parsed.packages[n] = JSON.parse(texts.packages[n]);
    parsed.signatures[n] = JSON.parse(texts.signatures[n]);
    hashes[n] = built.envelopes[n].envelopeHash;
  }
  const local = await verifyLocally({ packages: parsed.packages, hashes, signatures: parsed.signatures, rows });
  for (const l of local.lines) say(l);
  if (!local.passed) throw new Stop('the local verification failed; nothing was written', 1);

  mkdirSync(out, { recursive: true });
  for (const n of NODES) {
    writeFileSync(join(out, OUTPUTS.packages[n]), texts.packages[n], { flag: 'wx' });
    writeFileSync(join(out, OUTPUTS.signatures[n]), texts.signatures[n], { flag: 'wx' });
  }
  const record = {
    schema: 's6-sign/assemble/1',
    versions: { produceCore: versionOf('@typedstandards/produce-core'), verifyCore: versionOf('@typedstandards/verify-core'), node: process.versions.node },
    signer: built.envelopes.run.pkg.signer,
    publicKey,
    nodes: Object.fromEntries(NODES.map((n) => [n, { ...built.ids[n], envelopeHash: hashes[n], package: OUTPUTS.packages[n], signature: OUTPUTS.signatures[n] }])),
    localVerification: { passed: true, fetchCalls: local.fetchCalls, rowsReads: local.reads, lines: local.lines },
  };
  writeFileSync(join(out, OUTPUTS.assembleRecord), toText(record), { flag: 'wx' });
  say(`local verification passed; wrote ${[...outputs].join(', ')} in the --out folder`);
  return record;
}

/** The transport the command line uses: a POST to one of the two named hosts.
 *  A redirect fails the request (`redirect: 'error'`), so no request reaches a
 *  host the specification does not name. */
export async function fetchTransport(url, init) {
  if (url !== TSA_URL && url !== LOG_URL) throw new Error(`refused: ${url} is not one of the two named services`);
  const res = await fetch(url, { method: 'POST', headers: init.headers, body: init.body, redirect: 'error', signal: AbortSignal.timeout(30_000) });
  return { status: res.status, body: new Uint8Array(await res.arrayBuffer()) };
}

/** Stage 7: the proofs, only after a passed local verification; then the bundles. */
export async function prove({ run, out, summary }, deps = {}) {
  const say = deps.log ?? console.log;
  const now = deps.now ?? (() => new Date());
  const transport = deps.transport ?? fetchTransport;
  const anchors = { tsa: deps.anchors?.tsa ?? FREETSA_ROOT_ANCHORS, log: deps.anchors?.log ?? REKOR_LOG_ANCHORS };
  if (!out) throw new Stop('--out is required', 1);
  const at = (rel) => join(out, rel);
  if (Object.values(OUTPUTS.bundles).some((f) => existsSync(at(f)))) throw new Stop('the bundles already exist; this stage never overwrites its output', 1);
  if (existsSync(at(OUTPUTS.stopped))) throw new Stop(`${OUTPUTS.stopped} exists: a stop in the log stage was handed over, and the seat rules what follows; nothing was sent`, 2);

  // The hand-over (S4 = A): exit 2, proofs/stopped.json, and the `hand over:`
  // line naming what was obtained.
  const ensureProofs = () => mkdirSync(at('proofs'), { recursive: true });
  const obtained = () => NODES.flatMap((n) => [OUTPUTS.proofs[n].tsr, OUTPUTS.proofs[n].logResponse]).filter((f) => existsSync(at(f)));
  const handOver = (reason) => {
    const entryExists = NODES.some((n) => existsSync(at(OUTPUTS.proofs[n].logResponse)));
    const files = obtained();
    try {
      ensureProofs();
      writeFileSync(at(OUTPUTS.stopped), toText({ reason, at: now().toISOString(), obtained: files }), { flag: 'wx' });
    } catch (e) {
      say(`${OUTPUTS.stopped} could not be written (${describe(e)})`);
    }
    say(`hand over: ${files.join(', ')}`);
    const stop = new Stop(`${entryExists ? 'a log entry exists; stopped, hand over what was obtained' : 'a log request was sent and its answer is not saved (it may have landed); stopped, hand over what was obtained'}: ${reason}`, 2);
    stop.handedOver = true;
    throw stop;
  };
  // Whether a log request has been sent, or may have been: by an earlier run,
  // as the folder shows, or by this one, from the moment its attempt is
  // recorded. While it holds, every failure below is handed over.
  const sentBefore = logRequestShown(at);
  let sent = sentBefore;
  try {
    if (!existsSync(at(OUTPUTS.assembleRecord))) throw new Stop('no local verification has passed in this folder: run the assemble stage first; nothing was sent', 1);
    const inOut = (f) => `${f} in the --out folder`;
    const record = readNamedJson(at(OUTPUTS.assembleRecord), inOut(OUTPUTS.assembleRecord));
    if (record.localVerification?.passed !== true) throw new Stop('the local verification has not passed; nothing was sent', 1);
    const { rows, summaryBytes, meta } = readRecordInputs({ records: out, run, summary });
    const packages = {};
    const signatures = {};
    const hashes = {};
    for (const n of NODES) {
      packages[n] = readNamedJson(at(OUTPUTS.packages[n]), inOut(OUTPUTS.packages[n]));
      signatures[n] = readNamedJson(at(OUTPUTS.signatures[n]), inOut(OUTPUTS.signatures[n]));
      hashes[n] = record.nodes?.[n]?.envelopeHash;
    }
    // The local verification again, on the files as they are now.
    const local = await verifyLocally({ packages, hashes, signatures, rows });
    for (const l of local.lines) say(l);
    if (!local.passed) throw new Stop('the local verification does not pass on the files in this folder; nothing was sent', 1);

    // Rider 7: what goes public, before any request.
    for (const n of NODES) say(`goes public: ${LABEL[n]} envelope hash ${hashes[n]}; time ${record.nodes[n].createdAt}; key ${record.signer.identifier} (public key ${record.publicKey})`);
    say(`goes public: the timestamps are requested from ${TSA_URL}, then the log entries are made at ${LOG_URL}; a log entry is permanent`);

    const proofLogPath = at(OUTPUTS.proofLog);
    // The one append file: the entries already in it are read back and kept.
    const proofLog = existsSync(proofLogPath) ? readNamedJson(proofLogPath, inOut(OUTPUTS.proofLog)) : { requests: [] };
    const saveLog = () => writeFileSync(proofLogPath, toText(proofLog));
    const anyProof = () => NODES.some((n) => Object.values(OUTPUTS.proofs[n]).some((f) => existsSync(at(f))));

    // Timestamps, both nodes, before anything goes to the log.
    for (const n of NODES) {
      const p = OUTPUTS.proofs[n];
      if (existsSync(at(p.tsr))) {
        say(`${LABEL[n]}: timestamp: the saved answer ${p.tsr} is used; it is not requested again`);
        continue;
      }
      // Both timestamps are saved before any log request, so one missing now is a failure.
      if (sent) handOver(`the saved timestamp for ${LABEL[n]} is missing after a log request was sent; it is not requested`);
      const first = !anyProof();
      const tsq = buildTimestampRequest(hashes[n]);
      const requestedAt = now().toISOString();
      const stop = (reason) => {
        if (first) throw new Stop(`the first timestamp request failed; nothing was written past the local stage: ${reason}`, 1);
        proofLog.requests.push({ node: n, service: TSA_URL, requestedAt, error: reason });
        saveLog();
        throw new Stop(`the timestamp request for ${LABEL[n]} failed: ${reason}; the saved answers stay and are not requested again`, 1);
      };
      let res;
      try {
        res = await transport(TSA_URL, { method: 'POST', headers: { 'Content-Type': 'application/timestamp-query' }, body: tsq });
      } catch (e) {
        stop(describe(e));
      }
      if (res.status !== 200) stop(`HTTP ${res.status}`);
      const token = b64(res.body);
      const t = await verifyRfc3161Timestamp(token, hashes[n], anchors.tsa);
      if (!t.verified) stop(`the answer does not verify (${t.reason})`);
      ensureProofs();
      writeFileSync(at(p.tsq), tsq, { flag: 'wx' });
      writeFileSync(at(p.tsr), res.body, { flag: 'wx' });
      proofLog.requests.push({ node: n, service: TSA_URL, requestedAt, httpStatus: res.status, saved: p.tsr });
      saveLog();
      say(`${LABEL[n]}: timestamp verified, authority ${t.tsa}, genTime ${new Date(t.genTime).toISOString()}; saved ${p.tsr}`);
    }
    const tokens = {};
    for (const n of NODES) {
      tokens[n] = b64(readFileSync(at(OUTPUTS.proofs[n].tsr)));
      const t = await verifyRfc3161Timestamp(tokens[n], hashes[n], anchors.tsa);
      if (!t.verified) throw new Stop(`the saved timestamp for ${LABEL[n]} does not verify (${t.reason}); nothing is sent to the log`, 1);
    }

    // Log entries. A request is recorded before it is sent.
    const entries = {};
    for (const n of NODES) {
      const p = OUTPUTS.proofs[n];
      if (!existsSync(at(p.logResponse))) {
        if (existsSync(at(p.logAttempt))) handOver(`a log request for ${LABEL[n]} was sent before and no answer is saved`);
        const proposal = buildRekorProposal(hashes[n], signatures[n].signature, signatures[n].publicKey);
        const requestedAt = now().toISOString();
        ensureProofs();
        writeFileSync(at(p.logProposal), toText(proposal), { flag: 'wx' });
        writeFileSync(at(p.logAttempt), toText({ node: n, service: LOG_URL, requestedAt }), { flag: 'wx' });
        sent = true;
        let res;
        try {
          res = await transport(LOG_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: new TextEncoder().encode(JSON.stringify(proposal)) });
        } catch (e) {
          proofLog.requests.push({ node: n, service: LOG_URL, requestedAt, error: describe(e) });
          saveLog();
          handOver(`the log request for ${LABEL[n]} failed: ${describe(e)}`);
        }
        proofLog.requests.push({ node: n, service: LOG_URL, requestedAt, httpStatus: res.status });
        saveLog();
        if (res.status !== 201) {
          writeFileSync(at(`${p.logResponse}.http-${res.status}`), res.body, { flag: 'wx' });
          handOver(`the log answered HTTP ${res.status} for ${LABEL[n]}`);
        }
        writeFileSync(at(p.logResponse), res.body, { flag: 'wx' });
        say(`${LABEL[n]}: log entry saved ${p.logResponse}`);
      } else {
        say(`${LABEL[n]}: log entry: the saved answer ${p.logResponse} is used; it is not requested again`);
      }
      let parsed;
      try {
        parsed = parseRekorResponse(JSON.parse(readFileSync(at(p.logResponse), 'utf8')));
      } catch (e) {
        handOver(`the saved log answer for ${LABEL[n]} does not parse: ${describe(e)}`);
      }
      const proof = parseInclusionProof(parsed.inclusionProof);
      if (!proof || !parsed.entryBody) handOver(`the log answer for ${LABEL[n]} carries no inclusion proof or entry body`);
      let body;
      try {
        body = JSON.parse(Buffer.from(parsed.entryBody, 'base64').toString('utf8'));
      } catch (e) {
        handOver(`the entry body in the log answer for ${LABEL[n]} is not JSON: ${describe(e)}`);
      }
      const bound = entryRecordsHash(parsed.entryBody, hashes[n]) && body?.spec?.signature?.content === signatures[n].signature;
      const inclusion = verifyRekorInclusion(parsed.entryBody, proof, anchors.log);
      say(`${LABEL[n]}: log index ${parsed.logIndex}, inclusion ${inclusion.inclusionVerified}, checkpoint ${inclusion.checkpointVerified}, origin ${inclusion.origin ?? 'none'}, records this hash and signature ${bound}`);
      if (!bound || !inclusion.inclusionVerified || !inclusion.checkpointVerified) handOver(`the log proof for ${LABEL[n]} does not verify`);
      entries[n] = parsed;
    }

    // The bundles: the commitment view, the package inline, the signature and the proofs.
    const bundles = {};
    for (const n of NODES) {
      const pkg = packages[n];
      const view = buildCommitmentView({
        packageHash: hashes[n],
        visibility: VISIBILITY,
        captureMethod: pkg.metadata.captureMethod,
        contentProfile: CONTENT_PROFILE,
        producerProfile: pkg.producerProfile,
        type: pkg.type,
        signer: pkg.signer,
        contentHash: pkg.contentHash,
        contentCanonicalization: pkg.contentCanonicalization,
        signature: signatures[n],
        rfc3161Timestamp: tokens[n],
        rekorEntryId: entries[n].entryId,
        rekorInclusionProof: entries[n].inclusionProof,
        rekorEntryBody: entries[n].entryBody,
        subjectTitle: SUBJECT_TITLES[n],
        subjectSummary: pkg.summary,
      });
      bundles[n] = { ...view, package: pkg };
    }
    const problems = checkRecords(bundles, { rows, summary: summaryBytes, meta });
    if (problems.length) handOver(`the bundles do not hold against the files they name: ${problems.join('; ')}`);
    mkdirSync(at('bundles'), { recursive: true });
    for (const n of NODES) writeFileSync(at(OUTPUTS.bundles[n]), toText(bundles[n]), { flag: 'wx' });
    say(`wrote ${Object.values(OUTPUTS.bundles).join(' and ')} in the --out folder`);
    return bundles;
  } catch (e) {
    if ((e instanceof Stop && e.handedOver) || !sent) throw e;
    const reason = e instanceof Stop ? e.message : describe(e);
    return handOver(sentBefore ? `an earlier run sent a log request, or may have; this run stopped: ${reason}` : `stopped on an error after a log request was sent: ${reason}`);
  }
}

/** Whether the --out folder shows that a log request was sent, or may have
 *  been: a log attempt or a saved log answer (any status) for either record,
 *  a log entry in proofs/proof-log.json, or a proof-log.json that does not
 *  read as one. */
function logRequestShown(at) {
  for (const n of NODES) {
    const p = OUTPUTS.proofs[n];
    if (existsSync(at(p.logAttempt)) || existsSync(at(p.logResponse))) return true;
  }
  let names = [];
  try {
    names = readdirSync(at('proofs'));
  } catch {
    // No proofs folder: nothing saved.
  }
  if (names.some((f) => /\.log-response\.json\.http-\d+$/.test(f))) return true;
  if (!existsSync(at(OUTPUTS.proofLog))) return false;
  try {
    const log = JSON.parse(readFileSync(at(OUTPUTS.proofLog), 'utf8'));
    return !Array.isArray(log?.requests) || log.requests.some((r) => r?.service === LOG_URL);
  } catch {
    return true;
  }
}

const OPTION_NAMES = Object.keys(CLI_OPTIONS).map((k) => `--${k}`).join(', ');

/** The command line, read token by token. A refusal gives a count or the
 *  name of one of this program's options, never an argument's value. */
export function parseCommandLine(args) {
  let tokens;
  let values;
  try {
    ({ tokens, values } = parseArgs({ args, options: CLI_OPTIONS, allowPositionals: true, strict: false, tokens: true }));
  } catch {
    throw new Stop(`the command line does not parse; the options are ${OPTION_NAMES}`, 1);
  }
  const options = tokens.filter((t) => t.kind === 'option');
  const unknown = options.filter((t) => !Object.hasOwn(CLI_OPTIONS, t.name)).length;
  if (unknown) throw new Stop(`${unknown} option(s) this program does not take; the options are ${OPTION_NAMES}, and the key is read from ${KEY_ENV} only`, 1);
  for (const t of options) {
    if (typeof t.value !== 'string' || t.value === '') throw new Stop(`--${t.name} needs a value`, 1);
    if (!t.inlineValue && t.value.startsWith('-')) throw new Stop(`--${t.name} needs a value, and is followed by an option`, 1);
  }
  const positionals = tokens.filter((t) => t.kind === 'positional').map((t) => t.value);
  if (positionals.length !== 1) throw new Stop(`one stage at a time: ${positionals.length} positional argument(s) were given, and the stage is assemble or prove`, 1);
  const [stage] = positionals;
  if (stage !== 'assemble' && stage !== 'prove') throw new Stop('the stage is assemble or prove', 1);
  return { stage, values };
}

async function main() {
  const { stage, values: o } = parseCommandLine(process.argv.slice(2));
  if (stage === 'assemble') await assemble({ records: o.records, run: o.run, out: o.out, summary: o.summary });
  else await prove({ run: o.run, out: o.out, summary: o.summary });
}

const invokedDirectly = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (invokedDirectly) {
  main().catch((e) => {
    console.error(`stopped: ${e instanceof Stop ? e.message : describe(e)}`);
    process.exit(e instanceof Stop ? e.exitCode : 1);
  });
}
