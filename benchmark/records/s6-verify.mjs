#!/usr/bin/env node
// The script that verifies the S6 round's two signed records from files and
// makes no network call (hub #346; SG-1, Card C7 = A; s6.md, "The two signed
// records": "with the script that verifies them from files and makes no
// network call").
//
//   node benchmark/records/s6-verify.mjs [--records <dir>] [--run <run dir>] [--summary <file>]
//
// Defaults: the bundles in benchmark/runs/2026-12-12/records/, the run in
// benchmark/runs/2026-12-12/2026-11-05-run-152340/, and that run's
// summary.json. It reads the two bundles benchmark/records/s6-sign.mjs wrote
// (the generator's two file names), rows.jsonl, summary.json and meta.json
// (whose `startedAt` is record 1's `dataSources` read time), and prints
// one line per check, then the result; it exits 0 only when every check
// passes.
//
// What it does, with the check numbers of the specification's §9.2:
//   1. every record check under the pinned @typedstandards/verify-core (its
//      version is printed beside the lockfile's pin), with `globalThis.fetch`
//      replaced by a function that counts and refuses, and the verifier's
//      fetch answering only record 1's signed `output.url` with the local
//      rows.jsonl, so checks #4 and #9 read the file on disk;
//   2. #7 and #8 offline from the bundle: the timestamp token and the carried
//      inclusion proof and entry body. verify-core checks the token, its
//      certificates and its signature against the pinned anchors; this script
//      does not compare the token's bytes itself, and its #7 line says which
//      anchors verify-core used. It never hands the verifier a log entry id,
//      which would make it ask the log. The bundle's `rekorEntryId` is not
//      signed: the script checks that its last 64 hex characters are the RFC
//      6962 leaf hash of the carried entry body, which is how Rekor names an
//      entry, so the id names the entry the inclusion proof binds to the log;
//      its 16-hex tree id, when present, is not checked;
//   3. each envelope hash recomputed and compared with the bundle's;
//   4. record 2's one `prov:wasDerivedFrom` target compared with record 1's
//      recomputed envelope hash, and its `extensions` and `dataSources`;
//   5. rows.jsonl against record 1's content hash and BlobRef, summary.json
//      against record 2's inline output and content hash;
//   6. the number of fetch calls, printed, and failed unless 0;
//   7. one line per check and an exit code.
//
// #7 and #8 use the anchors verify-core pins (the FreeTSA root, the Rekor log
// key). The exported function takes other anchors for tests only, and then
// prints that the caller supplied them; the command line cannot.
//
// Outside benchmark/runner/ and benchmark/scoring/, so outside the inputs'
// hash.

import { readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { parseInclusionProof, verifyRecord, verifyRekorInclusion, verifyRfc3161Timestamp } from '@typedstandards/verify-core';
import { EXTENSIONS_KEY, NODE_ID_PREFIX, RECORD_FILES, checkRecords, lineageTargets, rekorEntryIdNamesBody } from './s6-records.mjs';
import { entryRecordsHash } from './s6-sign.mjs';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
export const DEFAULTS = Object.freeze({
  records: join(REPO, 'benchmark/runs/2026-12-12/records'),
  run: join(REPO, 'benchmark/runs/2026-12-12/2026-11-05-run-152340'),
});
const PACKAGE = '@typedstandards/verify-core';
const NODES = [
  ['run', 'record 1'],
  ['recomputation', 'record 2'],
];

function versions() {
  const require = createRequire(import.meta.url);
  const installed = JSON.parse(readFileSync(require.resolve(`${PACKAGE}/package.json`), 'utf8')).version;
  const pin = JSON.parse(readFileSync(join(REPO, 'benchmark/package-lock.json'), 'utf8')).packages?.[`node_modules/${PACKAGE}`]?.version;
  return { installed, pin };
}

/**
 * Verify the two bundles from files. `deps.anchors` ({ tsa, log }, in
 * verify-core's anchor shapes) replaces the pinned anchors for #7 and #8; for
 * tests only. Returns { exitCode, fetchCalls, lines }.
 */
export async function verifyS6Records({ records = DEFAULTS.records, run = DEFAULTS.run, summary } = {}, deps = {}) {
  const lines = [];
  let failures = 0;
  const say = (line) => {
    lines.push(line);
    (deps.log ?? console.log)(line);
  };
  const check = (label, ok, detail) => {
    if (!ok) failures += 1;
    say(`${label} ${ok ? 'ok' : 'FAIL'}${detail ? ` ${detail}` : ''}`);
  };
  const v = versions();
  say(`${PACKAGE.split('/')[1]} ${v.installed} (lockfile pin ${v.pin})`);
  if (v.installed !== v.pin) check('verifier version', false, 'differs from the lockfile pin');
  const anchors = deps.anchors ?? null;
  say(anchors ? 'anchors: supplied by the caller for #7 and #8 (a test), not the pinned ones' : 'anchors: the FreeTSA root and the Rekor log key verify-core pins');

  let rows;
  let summaryBytes;
  let meta;
  const bundles = {};
  try {
    rows = readFileSync(join(run, 'rows.jsonl'));
    summaryBytes = readFileSync(summary ?? join(run, 'summary.json'));
    meta = readFileSync(join(run, 'meta.json'));
    for (const [n] of NODES) bundles[n] = JSON.parse(readFileSync(join(records, RECORD_FILES[n]), 'utf8'));
  } catch (e) {
    check('files', false, `could not be read: ${e.message}`);
    say(`result: ${failures} check(s) failed`);
    return { exitCode: 1, fetchCalls: 0, lines };
  }

  const realFetch = globalThis.fetch;
  let fetchCalls = 0;
  let reads = 0;
  globalThis.fetch = async (url) => {
    fetchCalls += 1;
    throw new Error(`network blocked: ${url}`);
  };
  const signedUrl = bundles.run.package?.output?.url;
  const ab = rows.buffer.slice(rows.byteOffset, rows.byteOffset + rows.byteLength);
  const localFetch = async (url) => {
    if (url !== signedUrl) {
      fetchCalls += 1;
      throw new Error(`network blocked: ${url}`);
    }
    reads += 1;
    return { ok: true, status: 200, headers: { get: () => null }, arrayBuffer: async () => ab };
  };
  const recomputed = {};
  try {
    for (const [n, label] of NODES) {
      const b = bundles[n];
      const proof = parseInclusionProof(b.rekorInclusionProof);
      // No log entry id is passed: with one, verifyRecord asks the log for the entry.
      const r = await verifyRecord(
        { package: b.package, packageHash: b.packageHash, signature: b.signature, rfc3161Timestamp: b.rfc3161Timestamp, rekorInclusionProof: proof ?? undefined, rekorEntryBody: b.rekorEntryBody },
        { fetch: localFetch },
      );
      recomputed[n] = r.recomputedHash;
      check(`${label} #1`, r.envelopeIntegrity.status === 'verified' && r.recomputedHash === b.packageHash, `${r.envelopeIntegrity.status}; recomputed ${r.recomputedHash}`);
      check(`${label} #2`, r.signatureValid === true, `signature ${r.signatureValid}`);
      check(`${label} #3`, r.contentCanonicalization?.status === 'ok', r.contentCanonicalization?.status);
      check(`${label} #4`, r.contentHash?.status === 'ok', r.contentHash?.status);
      check(`${label} #5`, r.keyTrust?.status === 'self_certified', r.keyTrust?.status);
      check(`${label} #6`, r.signingKeyIdConsistency?.status === 'ok', r.signingKeyIdConsistency?.status);
      // #7: verify-core checks the token against the anchors; the script reads its answer.
      const t = anchors ? await verifyRfc3161Timestamp(b.rfc3161Timestamp, r.recomputedHash, anchors.tsa) : r.rfc3161;
      const against = anchors ? 'the anchors the caller supplied' : 'the pinned anchors';
      const tsOk = t?.verified === true;
      check(`${label} #7`, tsOk, t ? `token ${tsOk ? '' : 'not '}verified by verify-core against ${against}${t.reason ? `: ${t.reason}` : ''}; authority ${t.tsa ?? 'none'}` : 'no timestamp');
      let inc;
      if (anchors) {
        const bound = entryRecordsHash(b.rekorEntryBody, r.recomputedHash);
        const x = proof ? verifyRekorInclusion(b.rekorEntryBody, proof, anchors.log) : null;
        inc = { ok: bound && x?.inclusionVerified === true && x?.checkpointVerified === true, detail: `records this hash ${bound}, inclusion ${x?.inclusionVerified}, checkpoint ${x?.checkpointVerified}${x?.reason ? `, ${x.reason}` : ''}` };
      } else {
        const x = r.rekorInclusion;
        inc = { ok: x?.inclusionVerified === true && x?.checkpointVerified === true, detail: x ? `inclusion ${x.inclusionVerified}, checkpoint ${x.checkpointVerified}${x.reason ? `, ${x.reason}` : ''}` : 'no inclusion proof' };
      }
      check(`${label} #8`, inc.ok, inc.detail);
      check(`${label} entry id`, rekorEntryIdNamesBody(b.rekorEntryId, b.rekorEntryBody), "its last 64 hex characters are the RFC 6962 leaf hash of the carried entry body, Rekor's name for that entry");
      const blobOk = n === 'run' ? r.blobRefs.length === 1 && r.blobRefs[0].ok === true : r.blobRefs.length === 0;
      check(`${label} #9`, blobOk, r.blobRefs.map((x) => `${x.field} ${x.ok ? 'ok' : x.reason}`).join(', ') || 'no BlobRef');
      check(`${label} #12`, r.typeResolution?.status === 'ok', r.typeResolution?.status);
      check(`${label} #13`, r.nodeId === r.recomputedHash, `node ${r.nodeId}`);
      check(`${label} #14`, r.signerIdentity?.status === 'key_derived_match', r.signerIdentity?.status);
      check(`${label} #15`, r.captureMethodVocab?.status === 'ok', `${r.captureMethodVocab?.status} (${r.captureMethodVocab?.profileType})`);
    }
  } catch (e) {
    check('verifier', false, `threw: ${e.message}`);
  } finally {
    globalThis.fetch = realFetch;
  }

  // The lineage edge, against record 1's recomputed hash.
  const targets = lineageTargets(bundles.recomputation.package);
  const node = `${NODE_ID_PREFIX}${recomputed.run}`;
  const edge = targets.length === 1 && targets[0] === node && bundles.recomputation.package?.extensions?.[EXTENSIONS_KEY]?.derivedFrom?.envelopeHash === recomputed.run;
  say(`record 2 lineage: ${edge ? 'ok' : 'FAIL'} prov:wasDerivedFrom ${targets.join(', ') || 'none'}; record 1 recomputed ${recomputed.run}`);
  if (!edge) failures += 1;
  // The files against the records, and the bundles' restated fields.
  const problems = checkRecords(bundles, { rows, summary: summaryBytes, meta });
  check('files', problems.length === 0, problems.length ? problems.join('; ') : 'rows.jsonl, summary.json, meta.json and both bundles agree');
  if (fetchCalls !== 0) failures += 1;
  say(`network: fetch calls ${fetchCalls}${fetchCalls === 0 ? '' : ' FAIL'}`);
  say(`rows.jsonl: read from disk ${reads} time(s)`);
  say(failures ? `result: ${failures} check(s) failed` : 'result: all checks passed');
  return { exitCode: failures ? 1 : 0, fetchCalls, lines };
}

async function main() {
  const { values: o } = parseArgs({ options: { records: { type: 'string' }, run: { type: 'string' }, summary: { type: 'string' } }, strict: true });
  const { exitCode } = await verifyS6Records({ records: o.records ?? DEFAULTS.records, run: o.run ?? DEFAULTS.run, summary: o.summary });
  process.exit(exitCode);
}

const invokedDirectly = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (invokedDirectly) {
  main().catch((e) => {
    console.error(`stopped: ${e?.message ?? e}`);
    process.exit(1);
  });
}
