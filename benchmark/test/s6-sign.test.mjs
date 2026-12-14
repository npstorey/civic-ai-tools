// S6 (hub #346), SG-1: the program that signs the round's two records
// (benchmark/records/s6-sign.mjs) and the script that verifies them from files
// (benchmark/records/s6-verify.mjs), over records the generator writes
// (benchmark/records/s6-records.mjs) from fixture files.
//
// Credential-free: every key here is a throwaway generated in memory inside
// the test, and the two outside services are stand-ins (s6-proof-stubs.mjs).
// No request leaves the process: globalThis.fetch is replaced for the whole
// file by a function that counts and throws.
//
//   - G-2: both records built, signed, proved (stubbed) and verified offline
//     under the pinned verifier: #5 self_certified and #14 key_derived_match
//     (C4 = A); #7 and #8 (C5 = A) verified by verify-core's own functions
//     against the stubs' anchors, and read by verifyRecord, which checks the
//     pinned FreeTSA root and Rekor key only, as untrusted; record 2's one
//     prov:wasDerivedFrom target is record 1's recomputed envelope hash.
//   - G-3: no stage overwrites its output; the proof stage cannot run before
//     the local verification passes; no saved answer is requested again; S4 =
//     A's two stops; the key comes from the environment only, never an
//     argument, and no output holds its bytes; the public line comes before
//     any request.
//   - G-4: the verifying script exits 0 on the test bundles with fetch calls
//     0, and fails on a one-byte change to rows.jsonl, summary.json and a
//     bundle.
//   - The cold read's fix round (hub #346): no message the program prints,
//     and no file it writes, holds the value of a command-line argument;
//     checkRecords compares the signer's display name, every field of both
//     `dataSources` entries, and the bundle's contentProfile, subjectTitle,
//     visibility and protocolVersion with the generator's values; the entry
//     id is checked against the carried entry body; every failure after a log
//     request is handed over; the default transport refuses a redirect.
//   - Its second pass: checkRecords compares signature.algorithm with the
//     generator's value; once an earlier run sent a log request, every
//     failure on a rerun is handed over and nothing is sent.
//
// Before the work is built each test fails at an assertion on the program's
// or the script's absence.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { makeStubLog, makeStubTransport, makeStubTsa } from './s6-proof-stubs.mjs';

const GEN = fileURLToPath(new URL('../records/s6-records.mjs', import.meta.url));
const SIGN = fileURLToPath(new URL('../records/s6-sign.mjs', import.meta.url));
const VERIFY = fileURLToPath(new URL('../records/s6-verify.mjs', import.meta.url));
const SPEC = fileURLToPath(new URL('../../docs/architecture/typed-standards-specification.md', import.meta.url));

// No request leaves the process during this file.
let blockedFetches = 0;
const realFetch = globalThis.fetch;
before(() => {
  globalThis.fetch = async (url) => {
    blockedFetches += 1;
    throw new Error(`network blocked in the test: ${url}`);
  };
});
after(() => {
  globalThis.fetch = realFetch;
  assert.equal(blockedFetches, 0, 'no fetch was attempted during this file');
});

const NOW = new Date('2026-12-14T03:00:00.000Z');
const COMMIT = 'a'.repeat(40);
const INPUTS = 'b'.repeat(64);

/** A run folder of fixture files and the two unsigned records the generator writes from it. */
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 's6-sign-'));
  const run = join(root, 'run');
  mkdirSync(run);
  const files = {
    'rows.jsonl': '{"key":"a","choice":"x"}\n{"key":"b","choice":"y"}\n',
    'meta.json': '{"runId":"x","openWeight":"z-ai/glm-5.3-flash","startedAt":"2026-12-12T15:23:42.707Z"}\n',
    'contact-ledger.md': '# ledger\n',
    'summary.json': '{"runId":"x","completeRows":2}\n',
  };
  for (const [f, text] of Object.entries(files)) writeFileSync(join(run, f), text);
  for (const f of ['plan.json', 'calibration.json']) writeFileSync(join(root, f), '{}\n');
  writeFileSync(join(root, 'prereg.md'), '# S6\n');
  const records = join(root, 'records');
  const r = spawnSync(process.execPath, [GEN, '--run', run, '--summary', join(run, 'summary.json'), '--commit', COMMIT, '--inputs-hash', INPUTS, '--plan', join(root, 'plan.json'), '--calibration', join(root, 'calibration.json'), '--preregistration', join(root, 'prereg.md'), '--out', records], { encoding: 'utf8' });
  assert.equal(r.status, 0, `the generator writes the records: ${r.stderr}`);
  return { root, run, records, out: join(root, 'out'), summary: join(run, 'summary.json') };
}

/** A throwaway Ed25519 seed, generated here, and every spelling of it an output could carry. */
function testKey() {
  const seed = randomBytes(32);
  // RFC 8410's PKCS8 prefix for an Ed25519 private key, then the seed.
  const pkcs8 = Buffer.concat([Buffer.from([0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20]), seed]);
  return {
    seed,
    env: { S6_SIGNING_KEY: seed.toString('base64') },
    spellings: [seed.toString('base64'), seed.toString('base64url'), seed.toString('hex'), seed.toString('hex').toUpperCase(), pkcs8.toString('base64')],
  };
}

function filesUnder(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  const walk = (d) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(p);
    }
  };
  walk(dir);
  return out.sort();
}

/** No printed line and no written file holds the key, in any spelling or as raw bytes. */
function assertNoKey(key, texts, dir) {
  for (const t of texts) for (const s of key.spellings) assert.ok(!t.includes(s), 'no printed line holds the key');
  for (const f of filesUnder(dir)) {
    const bytes = readFileSync(f);
    assert.equal(bytes.indexOf(key.seed), -1, `${f} does not hold the key's bytes`);
    const text = bytes.toString('latin1');
    for (const s of key.spellings) assert.ok(!text.includes(s), `${f} does not hold the key`);
  }
}

async function modules() {
  assert.ok(existsSync(SIGN), 'benchmark/records/s6-sign.mjs exists');
  assert.ok(existsSync(VERIFY), 'benchmark/records/s6-verify.mjs exists');
  return { sign: await import(SIGN), verify: await import(VERIFY), gen: await import(GEN), vc: await import('@typedstandards/verify-core') };
}

/** The stubs, a transport over them, and a printed-line sink sharing one event list. */
function services(sign, fail, prior = null) {
  const tsa = prior?.tsa ?? makeStubTsa({ now: () => NOW.getTime() });
  const log = prior?.log ?? makeStubLog({ now: () => NOW.getTime() });
  const events = [];
  const t = makeStubTransport({ tsa, log, tsaUrl: sign.TSA_URL, logUrl: sign.LOG_URL, fail, events });
  const lines = [];
  const say = (line) => {
    lines.push(line);
    events.push({ kind: 'line', line });
  };
  return { tsa, log, events, lines, say, transport: t.transport, calls: t.calls, anchors: { tsa: tsa.anchors, log: log.anchors } };
}

let uuidN = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++uuidN).padStart(12, '0')}`;

async function assembleFixture(sign, fx, key, say = () => {}) {
  return sign.assemble({ records: fx.records, run: fx.run, out: fx.out }, { env: key.env, now: () => NOW, randomUUID: uuid, log: say });
}

const stopOf = async (p) => {
  try {
    await p;
  } catch (e) {
    return e;
  }
  assert.fail('expected the stage to stop');
};

test('G-2: both records signed, proved with stubs and verified offline under the pinned verifier', async () => {
  const { sign, verify, gen, vc } = await modules();
  const fx = fixture();
  const key = testKey();
  const s = services(sign);
  await assembleFixture(sign, fx, key, s.say);
  await sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: s.say, now: () => NOW });
  const bundles = join(fx.out, 'bundles');
  const b1 = JSON.parse(readFileSync(join(bundles, gen.RECORD_FILES.run), 'utf8'));
  const b2 = JSON.parse(readFileSync(join(bundles, gen.RECORD_FILES.recomputation), 'utf8'));
  const rows = readFileSync(join(fx.run, 'rows.jsonl'));
  let reads = 0;
  const rowsFetch = async (url) => {
    assert.equal(url, gen.ROWS_URL, 'the verifier asks only for record 1 signed url');
    reads += 1;
    const ab = rows.buffer.slice(rows.byteOffset, rows.byteOffset + rows.byteLength);
    return { ok: true, status: 200, headers: { get: () => null }, arrayBuffer: async () => ab };
  };
  const results = {};
  for (const [n, b] of [['run', b1], ['recomputation', b2]]) {
    const proof = vc.parseInclusionProof(b.rekorInclusionProof);
    // No rekorEntryId: with it, verifyRecord asks the log for the entry.
    const r = await vc.verifyRecord({ package: b.package, packageHash: b.packageHash, signature: b.signature, rfc3161Timestamp: b.rfc3161Timestamp, rekorInclusionProof: proof, rekorEntryBody: b.rekorEntryBody }, { fetch: rowsFetch });
    results[n] = r;
    assert.equal(r.envelopeIntegrity.status, 'verified', `${n} #1`);
    assert.equal(r.signatureValid, true, `${n} #2`);
    assert.equal(r.contentCanonicalization.status, 'ok', `${n} #3`);
    assert.equal(r.contentHash.status, 'ok', `${n} #4`);
    assert.equal(r.keyTrust.status, 'self_certified', `${n} #5 (C4 = A)`);
    assert.equal(r.signingKeyIdConsistency.status, 'ok', `${n} #6`);
    assert.equal(r.typeResolution.status, 'ok', `${n} #12`);
    assert.equal(r.nodeId, b.packageHash, `${n} #13`);
    assert.equal(r.signerIdentity.status, 'key_derived_match', `${n} #14 (C4 = A)`);
    assert.equal(r.captureMethodVocab.status, 'ok', `${n} #15`);
    assert.equal(r.captureMethodVocab.profileType, 'scripted-recomputation');
    assert.equal(r.contentProfile.status, 'contentProfile_absent', `${n} #16`);
    assert.equal(r.systemPrompt.status, 'not_applicable', `${n} #17`);
    // #7 and #8 under the pinned anchors: the stub's token and proof bind this
    // record's hash and their signatures verify, and the pinned verifier still
    // refuses them, because neither the stub root nor the stub log key is pinned.
    assert.equal(r.hasTimestamp, true);
    assert.equal(r.rfc3161.imprintMatches, true, `${n} #7 imprint`);
    assert.equal(r.rfc3161.signatureValid, true, `${n} #7 signature`);
    assert.equal(r.rfc3161.verified, false, `${n} #7 under the pinned root`);
    assert.equal(r.rfc3161.reason, 'untrusted_root');
    assert.equal(r.rekorInclusion.inclusionVerified, true, `${n} #8 inclusion`);
    assert.equal(r.rekorInclusion.checkpointVerified, false, `${n} #8 under the pinned log key`);
    assert.equal(r.rekorInclusion.reason, 'checkpoint_unknown_anchor');
    // #7 and #8 by verify-core's own functions against the stubs' anchors (C5 = A).
    const t = await vc.verifyRfc3161Timestamp(b.rfc3161Timestamp, b.packageHash, s.anchors.tsa);
    assert.equal(t.verified, true, `${n} #7 against the stub root`);
    assert.equal(t.tsa, 'stub-tsa.test');
    assert.equal(sign.entryRecordsHash(b.rekorEntryBody, b.packageHash), true, `${n} #8 the entry records this hash`);
    assert.equal(sign.entryRecordsHash(b.rekorEntryBody, 'c'.repeat(64)), false, `${n} #8 and no other hash`);
    const inc = vc.verifyRekorInclusion(b.rekorEntryBody, proof, s.anchors.log);
    assert.deepEqual([inc.inclusionVerified, inc.checkpointVerified, inc.origin], [true, true, 'stub-log.test'], `${n} #8 against the stub log key`);
  }
  assert.equal(results.run.blobRefs.length, 1);
  assert.equal(results.run.blobRefs[0].ok, true, 'record 1 #9');
  assert.equal(results.recomputation.blobRefs.length, 0, 'record 2 has no BlobRef');
  assert.equal(reads, 1, 'one read of rows.jsonl serves #4 and #9');
  // One key signed both, and it names itself (C4 = A).
  assert.equal(b1.package.signer.identifier, b2.package.signer.identifier);
  assert.equal(b1.package.signer.bindingTier, 'pseudonymous');
  assert.match(b1.package.signer.identifier, /^did:key:z6Mk/);
  assert.equal(b1.signature.kid, b1.package.signer.identifier);
  assert.equal(b1.package.metadata.signingKeyId, b1.package.signer.identifier);
  assert.ok(!('trustRegistryUrl' in b1) && !('trustRegistry' in b1), 'no registry (C4 = A)');
  // The lineage edge: one target, record 1's recomputed envelope hash (C6 = A).
  const targets = b2.package.provenance['@graph'].flatMap((x) => x['prov:wasDerivedFrom'] ?? []).map((r) => r['@id']);
  assert.deepEqual(targets, [`${gen.NODE_ID_PREFIX}${results.run.recomputedHash}`]);
  assert.equal(b2.package.extensions[gen.EXTENSIONS_KEY].derivedFrom.envelopeHash, results.run.recomputedHash);
  assert.equal(b2.package.extensions[gen.EXTENSIONS_KEY].derivedFrom.contentHash.sha256, b1.package.contentHash.sha256);
  assert.deepEqual(b2.package.dataSources.map((d) => d.datasetId), [results.run.recomputedHash], "record 2's dataSources names record 1's node (C2)");
  // C2 as ruled, on the signed envelopes.
  for (const b of [b1, b2]) {
    assert.equal(b.package.prompt.visibility, 'full_text');
    assert.deepEqual(b.package.queries.map((q) => q.operationType), ['script-run']);
  }
  assert.equal(b1.package.output.url, gen.ROWS_URL, 'record 1 output.url (C3 = A)');
  // The generator's --check reads the bundles too.
  assert.deepEqual(gen.checkRecords({ run: b1, recomputation: b2 }, { rows, summary: readFileSync(fx.summary), meta: readFileSync(join(fx.run, 'meta.json')) }), []);
  // And the verifying script passes them with no fetch.
  const v = await verify.verifyS6Records({ records: bundles, run: fx.run, summary: fx.summary }, { anchors: s.anchors, log: () => {} });
  assert.equal(v.exitCode, 0);
  assert.equal(v.fetchCalls, 0);
  assertNoKey(key, s.lines, fx.out);
  rmSync(fx.root, { recursive: true, force: true });
});

test('G-3: no stage overwrites its own output', async () => {
  const { sign } = await modules();
  const fx = fixture();
  const key = testKey();
  await assembleFixture(sign, fx, key);
  const before1 = new Map(filesUnder(fx.out).map((f) => [f, readFileSync(f)]));
  const e = await stopOf(assembleFixture(sign, fx, key));
  assert.match(e.message, /already holds/);
  for (const [f, b] of before1) assert.deepEqual(readFileSync(f), b, `${relative(fx.out, f)} unchanged`);
  const s = services(sign);
  await sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: s.say, now: () => NOW });
  const before2 = new Map(filesUnder(fx.out).map((f) => [f, readFileSync(f)]));
  const again = services(sign);
  const e2 = await stopOf(sign.prove({ out: fx.out, run: fx.run }, { transport: again.transport, anchors: again.anchors, log: again.say, now: () => NOW }));
  assert.match(e2.message, /bundles already/);
  assert.equal(again.calls.length, 0, 'no request when the bundles exist');
  for (const [f, b] of before2) assert.deepEqual(readFileSync(f), b, `${relative(fx.out, f)} unchanged`);
  rmSync(fx.root, { recursive: true, force: true });
});

test('G-3: the proof stage cannot run before the local verification passes', async () => {
  const { sign } = await modules();
  const fx = fixture();
  const key = testKey();
  // Nothing assembled.
  let s = services(sign);
  let e = await stopOf(sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: s.say, now: () => NOW }));
  assert.match(e.message, /local verification/);
  assert.equal(s.calls.length, 0);
  // Assembled, then one byte of a signed package changed: the proof stage re-verifies first.
  await assembleFixture(sign, fx, key);
  const pkg = join(fx.out, sign.OUTPUTS.packages.run);
  const original = readFileSync(pkg);
  writeFileSync(pkg, original.toString('utf8').replace('"script-run"', '"script-ran"'));
  s = services(sign);
  e = await stopOf(sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: s.say, now: () => NOW }));
  assert.match(e.message, /local verification/);
  assert.equal(s.calls.length, 0, 'no request after a failed local verification');
  // The assemble record that says the local verification passed, removed.
  writeFileSync(pkg, original);
  rmSync(join(fx.out, sign.OUTPUTS.assembleRecord));
  s = services(sign);
  e = await stopOf(sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: s.say, now: () => NOW }));
  assert.match(e.message, /local verification/);
  assert.equal(s.calls.length, 0);
  rmSync(fx.root, { recursive: true, force: true });
});

test('G-3, S4 = A: the first timestamp request fails, and nothing is written past the local stage', async () => {
  const { sign } = await modules();
  const fx = fixture();
  await assembleFixture(sign, fx, testKey());
  const listing = filesUnder(fx.out);
  for (const mode of ['throw', 503]) {
    const s = services(sign, (call) => (call.n === 1 ? mode : null));
    const e = await stopOf(sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: s.say, now: () => NOW }));
    assert.equal(e.exitCode, 1);
    assert.match(e.message, /first timestamp request failed; nothing was written past the local stage/);
    assert.equal(s.calls.length, 1, 'one request, no retry');
    assert.deepEqual(filesUnder(fx.out), listing, 'the folder is as the local stage left it');
  }
  rmSync(fx.root, { recursive: true, force: true });
});

test('G-3: a saved answer is never requested again', async () => {
  const { sign } = await modules();
  const fx = fixture();
  await assembleFixture(sign, fx, testKey());
  // Record 1's timestamp is obtained; record 2's request fails.
  let s = services(sign, (call) => (call.n === 2 ? 'throw' : null));
  let e = await stopOf(sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: s.say, now: () => NOW }));
  assert.equal(e.exitCode, 1);
  assert.deepEqual(s.calls.map((c) => c.service), ['tsa', 'tsa']);
  const saved = join(fx.out, sign.OUTPUTS.proofs.run.tsr);
  const savedBytes = readFileSync(saved);
  // The rerun asks only for what is not saved: record 2's timestamp, then the two log entries.
  s = services(sign, undefined, s);
  await sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: s.say, now: () => NOW });
  assert.deepEqual(s.calls.map((c) => c.service), ['tsa', 'log', 'log']);
  assert.deepEqual(readFileSync(saved), savedBytes, "record 1's saved token is the one used");
  assert.ok(s.lines.some((l) => l.includes('saved answer') && l.includes('record 1')), 'the rerun says it reused the saved answer');
  rmSync(fx.root, { recursive: true, force: true });
});

test('G-3, S4 = A: once a log entry exists, a failure stops and hands over what was obtained', async () => {
  const { sign } = await modules();
  const fx = fixture();
  await assembleFixture(sign, fx, testKey());
  // Two timestamps and record 1's log entry obtained; record 2's log request fails.
  let s = services(sign, (call) => (call.n === 4 ? 'throw' : null));
  const e = await stopOf(sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: s.say, now: () => NOW }));
  assert.equal(e.exitCode, 2);
  assert.match(e.message, /a log entry exists; stopped, hand over/);
  const handed = s.lines.find((l) => l.startsWith('hand over:'));
  assert.ok(handed, 'a hand-over line');
  for (const f of [sign.OUTPUTS.proofs.run.tsr, sign.OUTPUTS.proofs.recomputation.tsr, sign.OUTPUTS.proofs.run.logResponse]) assert.ok(handed.includes(f), `the hand-over names ${f}`);
  assert.ok(existsSync(join(fx.out, sign.OUTPUTS.proofs.run.logResponse)));
  assert.ok(!existsSync(join(fx.out, 'bundles')), 'no bundle is written');
  // A rerun sends nothing: record 2's log request may have landed, and the seat rules.
  s = services(sign);
  const e2 = await stopOf(sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: s.say, now: () => NOW }));
  assert.equal(e2.exitCode, 2);
  assert.equal(s.calls.length, 0, 'no request after a log-stage stop');
  rmSync(fx.root, { recursive: true, force: true });
});

test('G-3, rider 7: before any request the program prints what goes public, and asks only the two named hosts', async () => {
  const { sign, gen } = await modules();
  const fx = fixture();
  const key = testKey();
  await assembleFixture(sign, fx, key);
  const s = services(sign);
  await sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: s.say, now: () => NOW });
  const firstRequest = s.events.findIndex((x) => x.kind === 'request');
  const publicLines = s.events.map((x, i) => [x, i]).filter(([x]) => x.kind === 'line' && x.line.startsWith('goes public:'));
  assert.equal(publicLines.length, 3, 'one line per record and one naming the hosts');
  assert.ok(firstRequest > 0 && publicLines.every(([, i]) => i < firstRequest), 'printed before the first request');
  const assembled = JSON.parse(readFileSync(join(fx.out, sign.OUTPUTS.assembleRecord), 'utf8'));
  for (const [n, label] of [['run', 'record 1'], ['recomputation', 'record 2']]) {
    const line = publicLines.map(([x]) => x.line).find((l) => l.includes(label));
    const node = assembled.nodes[n];
    assert.ok(line.includes(node.envelopeHash), `${label}: the envelope hash`);
    assert.ok(line.includes(node.createdAt), `${label}: the time`);
    assert.ok(line.includes(assembled.signer.identifier), `${label}: the key's identifier`);
    assert.ok(line.includes(assembled.publicKey), `${label}: the public key`);
  }
  assert.ok(publicLines.some(([x]) => x.line.includes(sign.TSA_URL) && x.line.includes(sign.LOG_URL)));
  assert.deepEqual([...new Set(s.calls.map((c) => c.url))].sort(), [sign.LOG_URL, sign.TSA_URL].sort(), 'only the two hosts are asked');
  // The hosts are the ones the specification names (§8.3.2).
  const spec = readFileSync(SPEC, 'utf8');
  const section = spec.slice(spec.indexOf('#### 8.3.2'), spec.indexOf('#### 8.3.3'));
  assert.equal(new URL(sign.TSA_URL).host, 'freetsa.org');
  assert.equal(new URL(sign.LOG_URL).host, 'rekor.sigstore.dev');
  assert.ok(section.includes('`freetsa.org`') && section.includes('`rekor.sigstore.dev`'));
  assert.ok(gen.NODE_ID_PREFIX && gen.EXTENSIONS_KEY);
  assertNoKey(key, s.lines, fx.out);
  rmSync(fx.root, { recursive: true, force: true });
});

test('G-3, rider 6: the key comes from the environment only, never an argument, and no output holds it', async () => {
  const { sign } = await modules();
  const fx = fixture();
  const key = testKey();
  const env = { ...process.env };
  delete env[sign.KEY_ENV];
  assert.equal(sign.KEY_ENV, 'S6_SIGNING_KEY');
  const cli = (args, extra = {}) => spawnSync(process.execPath, [SIGN, ...args], { encoding: 'utf8', env: { ...env, ...extra } });
  const base = ['assemble', '--records', fx.records, '--run', fx.run, '--out', fx.out];
  // An argument carrying a key is refused before anything is read.
  for (const flag of ['--key', '--seed', '--key-file']) {
    const r = cli([...base, flag, key.env.S6_SIGNING_KEY]);
    assert.notEqual(r.status, 0, `${flag} is refused`);
    assert.ok(!existsSync(fx.out), `${flag}: nothing written`);
    for (const s of key.spellings) assert.ok(!(r.stdout + r.stderr).includes(s), `${flag}: the refusal does not echo the key`);
  }
  assert.ok(!Object.keys(sign.CLI_OPTIONS).some((o) => /key|seed|secret/i.test(o)), 'no option names a key');
  // With the variable unset the program stops and names it.
  let r = cli(base);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /S6_SIGNING_KEY/);
  assert.ok(!existsSync(fx.out));
  // A malformed value is refused without being echoed.
  r = cli(base, { S6_SIGNING_KEY: 'not-a-key-value' });
  assert.notEqual(r.status, 0);
  assert.ok(!r.stderr.includes('not-a-key-value'), 'a bad value is not echoed');
  // From the environment, the way `op run` hands a secret to a process: it signs.
  r = cli(base, key.env);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /local verification passed/);
  assertNoKey(key, [r.stdout, r.stderr], fx.out);
  rmSync(fx.root, { recursive: true, force: true });
});

test('G-4: the verifying script exits 0 on the test bundles with no fetch, and fails on one changed byte', async () => {
  const { sign, verify, gen } = await modules();
  const fx = fixture();
  await assembleFixture(sign, fx, testKey());
  const s = services(sign);
  await sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: s.say, now: () => NOW });
  const bundles = join(fx.out, 'bundles');
  const lines = [];
  const opts = { records: bundles, run: fx.run, summary: fx.summary };
  const v = await verify.verifyS6Records(opts, { anchors: s.anchors, log: (l) => lines.push(l) });
  assert.equal(v.exitCode, 0, lines.join('\n'));
  assert.equal(v.fetchCalls, 0);
  assert.equal(lines.at(-1), 'result: all checks passed');
  assert.ok(lines.includes('network: fetch calls 0'));
  assert.ok(lines.some((l) => /^verify-core 0\.16\.1 \(lockfile pin 0\.16\.1\)$/.test(l)), 'the verifier and its pin');
  assert.ok(lines.some((l) => l.startsWith('anchors: supplied by the caller')), 'the stubs anchors are named as such');
  assert.ok(lines.some((l) => l.startsWith('record 2 lineage: ok')));
  // The CLI has no way to pass anchors: on the stub bundles the pinned anchors fail #7 and #8, and nothing else.
  const cli = spawnSync(process.execPath, [VERIFY, '--records', bundles, '--run', fx.run, '--summary', fx.summary], { encoding: 'utf8' });
  assert.equal(cli.status, 1);
  const failed = cli.stdout.split('\n').filter((l) => l.includes(' FAIL'));
  assert.deepEqual(failed.map((l) => l.split(' ').slice(0, 3).join(' ')), ['record 1 #7', 'record 1 #8', 'record 2 #7', 'record 2 #8']);
  assert.match(cli.stdout, /network: fetch calls 0/);
  // One changed byte in each of rows.jsonl, summary.json and a bundle.
  const flip = (file, at) => {
    const b = readFileSync(file);
    const changed = Buffer.from(b);
    changed[at(b)] ^= 0x01;
    writeFileSync(file, changed);
    return () => writeFileSync(file, b);
  };
  const targets = [
    ['rows.jsonl', join(fx.run, 'rows.jsonl'), () => 3],
    ['summary.json', fx.summary, () => 3],
    // In a bundle: the commitment view's restated summary (unsigned) and the signed package's.
    ['a bundle (its view)', join(bundles, gen.RECORD_FILES.recomputation), (b) => b.indexOf('fingerprints')],
    ['a bundle (its signed package)', join(bundles, gen.RECORD_FILES.recomputation), (b) => b.lastIndexOf('fingerprints')],
  ];
  const bundleText = readFileSync(targets[2][1], 'utf8');
  assert.ok(bundleText.indexOf('fingerprints') < bundleText.indexOf('"package"') && bundleText.lastIndexOf('fingerprints') > bundleText.indexOf('"package"'), 'one target on each side');
  for (const [label, file, at] of targets) {
    const restore = flip(file, at);
    const r = await verify.verifyS6Records(opts, { anchors: s.anchors, log: () => {} });
    assert.notEqual(r.exitCode, 0, `a changed byte of ${label} fails`);
    assert.equal(r.fetchCalls, 0);
    restore();
  }
  assert.equal((await verify.verifyS6Records(opts, { anchors: s.anchors, log: () => {} })).exitCode, 0, 'restored, it passes again');
  // It never hands the verifier a log entry id, though the bundles carry one.
  const b1 = JSON.parse(readFileSync(join(bundles, gen.RECORD_FILES.run), 'utf8'));
  assert.ok(typeof b1.rekorEntryId === 'string' && b1.rekorEntryId.length > 0);
  assert.ok(!/rekorEntryId\s*:/.test(readFileSync(VERIFY, 'utf8')), 'the script passes no rekorEntryId');
  rmSync(fx.root, { recursive: true, force: true });
});

// --- The cold read's fix round (hub #346) ---

/** Both records assembled and proved once, with the stubs; the tests below change copies. */
let proved;
function provedBundles() {
  proved ??= (async () => {
    const { sign, gen } = await modules();
    const fx = fixture();
    const s = services(sign);
    await assembleFixture(sign, fx, testKey());
    await sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: () => {}, now: () => NOW });
    const dir = join(fx.out, 'bundles');
    const read = (n) => JSON.parse(readFileSync(join(dir, gen.RECORD_FILES[n]), 'utf8'));
    const files = { rows: readFileSync(join(fx.run, 'rows.jsonl')), summary: readFileSync(fx.summary), meta: readFileSync(join(fx.run, 'meta.json')) };
    return { fx, s, dir, bundles: { run: read('run'), recomputation: read('recomputation') }, files };
  })();
  return proved;
}
after(async () => {
  if (proved) rmSync((await proved).fx.root, { recursive: true, force: true });
});

const changed = (bundles, edit) => {
  const c = structuredClone(bundles);
  edit(c);
  return c;
};
/** The labels of the changes checkRecords does not find. */
const unfound = (gen, bundles, files, cases) => cases.filter(([, edit]) => gen.checkRecords(changed(bundles, edit), files).length === 0).map(([label]) => label);

/** A key-shaped value: the standard base64 of 32 random bytes, with no `/`, so it stays a relative path. */
function keyShaped() {
  for (;;) {
    const v = randomBytes(32).toString('base64');
    if (!v.includes('/')) return v;
  }
}

test('F1: no message the program prints, and no file it writes, holds the value of a command-line argument', async () => {
  const { sign } = await modules();
  const fx = fixture();
  const key = testKey();
  const value = keyShaped();
  const env = { ...process.env };
  delete env[sign.KEY_ENV];
  const base = ['assemble', '--records', fx.records, '--run', fx.run, '--out', fx.out];
  // Each spelling the parser sees, and the program's own options carrying the value.
  const cases = [
    ['a positional after the stage', [...base, value]],
    ['a positional in place of the stage', [value, '--records', fx.records, '--run', fx.run, '--out', fx.out]],
    ['a positional after --', [...base, '--', value]],
    ['--key V', [...base, '--key', value]],
    ['--key=V', [...base, `--key=${value}`]],
    ['-k V', [...base, '-k', value]],
    ['--seed V', [...base, '--seed', value]],
    ['--key-file V', [...base, '--key-file', value]],
    ['an unknown option, V after it', [...base, '--signing-key', value]],
    ['an unknown option, V inline', [...base, `--signing-key=${value}`]],
    ['--records V', ['assemble', '--records', value, '--run', fx.run, '--out', fx.out]],
    ['--run V', ['assemble', '--records', fx.records, '--run', value, '--out', fx.out]],
    ['--summary V', [...base, '--summary', value]],
    ['--out V, the proof stage', ['prove', '--run', fx.run, '--out', value]],
    ['--out=V, the assemble stage signing', ['assemble', '--records', fx.records, '--run', fx.run, `--out=${value}`], key.env, 0],
  ];
  const leaked = [];
  for (const [label, args, extra = {}, status = null] of cases) {
    const cwd = mkdtempSync(join(tmpdir(), 's6-argv-'));
    const r = spawnSync(process.execPath, [SIGN, ...args], { encoding: 'utf8', cwd, env: { ...env, ...extra } });
    if (status === null) assert.notEqual(r.status, 0, `${label}: refused`);
    else assert.equal(r.status, status, `${label}: ${r.stderr}`);
    if ((r.stdout + r.stderr).includes(value)) leaked.push(`${label}: printed`);
    for (const f of [...filesUnder(cwd), ...filesUnder(fx.out)]) if (readFileSync(f).toString('latin1').includes(value)) leaked.push(`${label}: in a written file`);
    if (status === null) assert.deepEqual([filesUnder(cwd).length, existsSync(fx.out)], [0, false], `${label}: nothing written`);
    assertNoKey(key, [r.stdout, r.stderr], cwd);
    rmSync(cwd, { recursive: true, force: true });
  }
  assert.deepEqual(leaked, [], 'no output holds the value of an argument');
  rmSync(fx.root, { recursive: true, force: true });
});

test("F2: checkRecords compares signer.displayName and every field of both dataSources entries with the generator's values", async () => {
  const { gen } = await modules();
  const p = await provedBundles();
  assert.deepEqual(gen.checkRecords(p.bundles, p.files), [], 'the control: the bundles as written hold');
  const ds = (c, n) => c[n].package.dataSources[0];
  const cases = [];
  for (const [n, label] of [['run', 'record 1'], ['recomputation', 'record 2']]) {
    cases.push([`${label}: signer.displayName`, (c) => {
      c[n].package.signer.displayName = 'another name';
      c[n].signer.displayName = 'another name';
    }]);
    for (const f of ['sourceId', 'catalogType', 'portalUrl']) cases.push([`${label}: dataSources ${f}`, (c) => (ds(c, n)[f] = `${ds(c, n)[f]}-changed`)]);
    cases.push([`${label}: dataSources datasetId`, (c) => (ds(c, n).datasetId = n === 'run' ? 'c'.repeat(40) : 'd'.repeat(64))]);
    cases.push([`${label}: dataSources accessTimestamp`, (c) => (ds(c, n).accessTimestamp = '2026-12-12T15:23:43.707Z')]);
    cases.push([`${label}: dataSources, a field added`, (c) => (ds(c, n).note = 'added')]);
  }
  assert.deepEqual(unfound(gen, p.bundles, p.files, cases), [], 'each change is found');
  // The names come from the generator, and the signing program holds no copy.
  assert.equal(typeof gen.SIGNER_DISPLAY_NAME, 'string', 's6-records.mjs exports SIGNER_DISPLAY_NAME');
  for (const n of ['run', 'recomputation']) assert.equal(p.bundles[n].package.signer.displayName, gen.SIGNER_DISPLAY_NAME);
  const signText = readFileSync(SIGN, 'utf8');
  for (const literal of [gen.SIGNER_DISPLAY_NAME, 's6-run-record', 'record-package']) assert.ok(!signText.includes(literal), `s6-sign.mjs holds no copy of ${literal}`);
});

for (const [field, expected, other] of [
  ['contentProfile', (gen) => gen.CONTENT_PROFILE, 'another-profile'],
  ['subjectTitle', (gen, n) => gen.SUBJECT_TITLES?.[n], 'Another title'],
  ['visibility', (gen) => gen.VISIBILITY, 'private'],
  ['protocolVersion', (gen) => gen.PROTOCOL_VERSION, '9.9.9'],
]) {
  test(`F3: checkRecords compares each bundle's ${field} with the generator's value`, async () => {
    const { gen } = await modules();
    const p = await provedBundles();
    const cases = ['run', 'recomputation'].map((n) => [`${n}: ${field}`, (c) => (c[n][field] = other)]);
    assert.deepEqual(unfound(gen, p.bundles, p.files, cases), [], `a changed ${field} is found`);
    for (const n of ['run', 'recomputation']) assert.equal(p.bundles[n][field], expected(gen, n), `${n}: the bundle carries the generator's ${field}`);
  });
}

test("F3: the verifying script checks each bundle's rekorEntryId against its carried entry body", async () => {
  const { verify, gen } = await modules();
  const p = await provedBundles();
  const leaf = (body) => createHash('sha256').update(Buffer.concat([Buffer.from([0]), Buffer.from(body, 'base64')])).digest('hex');
  for (const n of ['run', 'recomputation']) assert.equal(p.bundles[n].rekorEntryId.slice(-64), leaf(p.bundles[n].rekorEntryBody), `${n}: the stub log's id is Rekor's shape`);
  const run = (bundles) => {
    const dir = mkdtempSync(join(tmpdir(), 's6-id-'));
    for (const n of ['run', 'recomputation']) writeFileSync(join(dir, gen.RECORD_FILES[n]), `${JSON.stringify(bundles[n], null, 2)}\n`);
    const lines = [];
    return verify.verifyS6Records({ records: dir, run: p.fx.run, summary: p.fx.summary }, { anchors: p.s.anchors, log: (l) => lines.push(l) }).then((r) => {
      rmSync(dir, { recursive: true, force: true });
      return { ...r, lines };
    });
  };
  const control = await run(p.bundles);
  assert.equal(control.exitCode, 0, control.lines.join('\n'));
  for (const [n, label] of [['run', 'record 1'], ['recomputation', 'record 2']]) {
    const flip = (id) => `${id.slice(0, -1)}${id.at(-1) === '0' ? '1' : '0'}`;
    const r = await run(changed(p.bundles, (c) => (c[n].rekorEntryId = flip(c[n].rekorEntryId))));
    assert.notEqual(r.exitCode, 0, `${label}: a changed rekorEntryId fails`);
    assert.equal(r.fetchCalls, 0);
    assert.ok(r.lines.some((l) => l.startsWith(`${label} entry id FAIL`)), `${label}: the entry id line fails`);
    assert.ok(gen.checkRecords(changed(p.bundles, (c) => (c[n].rekorEntryId = flip(c[n].rekorEntryId))), p.files).length > 0, `${label}: checkRecords finds it`);
  }
});

test('F3: the verifying script says the timestamp token was verified by verify-core against the pinned anchors', async () => {
  const { verify } = await modules();
  const p = await provedBundles();
  const cli = spawnSync(process.execPath, [VERIFY, '--records', p.dir, '--run', p.fx.run, '--summary', p.fx.summary], { encoding: 'utf8' });
  for (const label of ['record 1', 'record 2']) {
    const line = cli.stdout.split('\n').find((l) => l.startsWith(`${label} #7 `));
    assert.match(line ?? '', /token (?:not )?verified by verify-core against the pinned anchors/, `${label} #7 names who checked the token, against what`);
  }
  const lines = [];
  await verify.verifyS6Records({ records: p.dir, run: p.fx.run, summary: p.fx.summary }, { anchors: p.s.anchors, log: (l) => lines.push(l) });
  for (const label of ['record 1', 'record 2']) assert.match(lines.find((l) => l.startsWith(`${label} #7 `)) ?? '', /token verified by verify-core against the anchors the caller supplied/);
});

test('F4: a 201 answer whose body is not JSON, or whose entry body is not JSON, is handed over', async () => {
  const { sign } = await modules();
  const answers = [
    ['the answer is not JSON', () => new TextEncoder().encode('not json {')],
    ['the entry body is not JSON', (log) => {
      const answer = JSON.parse(new TextDecoder().decode(log.respond(new TextEncoder().encode('{}'))));
      for (const entry of Object.values(answer)) entry.body = Buffer.from('not json {').toString('base64');
      return new TextEncoder().encode(JSON.stringify(answer));
    }],
  ];
  for (const [label, body] of answers) {
    const fx = fixture();
    await assembleFixture(sign, fx, testKey());
    let s;
    s = services(sign, (call) => (call.n === 3 ? { status: 201, body: body(s.log) } : null));
    const e = await stopOf(sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: s.say, now: () => NOW }));
    assert.equal(e.exitCode, 2, `${label}: exit 2`);
    assert.ok(existsSync(join(fx.out, sign.OUTPUTS.stopped)), `${label}: proofs/stopped.json is written`);
    assert.ok(s.lines.some((l) => l.startsWith('hand over:')), `${label}: the hand-over line`);
    assert.ok(!existsSync(join(fx.out, 'bundles')), `${label}: no bundle`);
    const again = services(sign);
    const e2 = await stopOf(sign.prove({ out: fx.out, run: fx.run }, { transport: again.transport, anchors: again.anchors, log: again.say, now: () => NOW }));
    assert.equal(e2.exitCode, 2);
    assert.equal(again.calls.length, 0, `${label}: a rerun sends nothing`);
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('F4: an error thrown after both log entries exist, here the bundles folder cannot be made, is handed over', async () => {
  const { sign } = await modules();
  const fx = fixture();
  await assembleFixture(sign, fx, testKey());
  // A file where the bundles folder goes: making the folder throws after both log entries are saved.
  writeFileSync(join(fx.out, 'bundles'), 'not a folder\n');
  const s = services(sign);
  const e = await stopOf(sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: s.say, now: () => NOW }));
  assert.deepEqual(s.calls.map((c) => c.service), ['tsa', 'tsa', 'log', 'log']);
  assert.equal(e.exitCode, 2, 'exit 2');
  assert.ok(existsSync(join(fx.out, sign.OUTPUTS.stopped)), 'proofs/stopped.json is written');
  const handed = s.lines.find((l) => l.startsWith('hand over:'));
  assert.ok(handed, 'the hand-over line');
  for (const n of ['run', 'recomputation']) assert.ok(handed.includes(sign.OUTPUTS.proofs[n].logResponse), `the hand-over names ${sign.OUTPUTS.proofs[n].logResponse}`);
  rmSync(fx.root, { recursive: true, force: true });
});

test('F7: the default transport refuses a redirect, and nothing is written past the request', async () => {
  const { sign } = await modules();
  const ELSEWHERE = 'https://elsewhere.test/';
  const seen = [];
  // A stand-in for fetch: both named services answer 302 to a host the
  // specification does not name, under fetch's three redirect modes.
  const redirecting = async (url, init = {}) => {
    seen.push({ url: String(url), redirect: init.redirect });
    if (String(url) === sign.TSA_URL || String(url) === sign.LOG_URL) {
      if (init.redirect === 'error') throw new TypeError('fetch failed', { cause: new Error('unexpected redirect') });
      if (init.redirect === 'manual') return new Response(null, { status: 302, headers: { location: ELSEWHERE } });
      return redirecting(ELSEWHERE, init);
    }
    return new Response(new Uint8Array([0x30, 0x03, 0x02, 0x01, 0x00]), { status: 200 });
  };
  const blocker = globalThis.fetch;
  globalThis.fetch = redirecting;
  try {
    assert.equal(typeof sign.fetchTransport, 'function', 'fetchTransport is exported');
    for (const url of [sign.TSA_URL, sign.LOG_URL]) await assert.rejects(sign.fetchTransport(url, { headers: {}, body: new Uint8Array([1]) }), `${url}: a redirect fails the request`);
    const fx = fixture();
    await assembleFixture(sign, fx, testKey());
    const listing = filesUnder(fx.out);
    const e = await stopOf(sign.prove({ out: fx.out, run: fx.run }, { anchors: undefined, log: () => {}, now: () => NOW }));
    assert.equal(e.exitCode, 1);
    assert.match(e.message, /first timestamp request failed; nothing was written past the local stage/);
    assert.deepEqual(filesUnder(fx.out), listing, 'nothing written past the request');
    rmSync(fx.root, { recursive: true, force: true });
  } finally {
    globalThis.fetch = blocker;
  }
  assert.deepEqual(seen.filter((x) => x.url !== sign.TSA_URL && x.url !== sign.LOG_URL).map((x) => x.url), [], 'no request goes to another host');
  assert.ok(seen.length >= 3 && seen.every((x) => x.redirect === 'error'), "each request is sent with redirect: 'error'");
});

// --- The fix round's second pass (hub #346) ---

test("FR2-1: checkRecords compares each bundle's signature.algorithm with the generator's value, the one produce-core writes for an Ed25519 key", async () => {
  const { gen } = await modules();
  const pc = await import('@typedstandards/produce-core');
  const p = await provedBundles();
  assert.equal(gen.SIGNATURE_ALGORITHM, pc.SIGNING_ALGORITHM, "the generator's value is produce-core's");
  for (const n of ['run', 'recomputation']) assert.equal(p.bundles[n].signature.algorithm, gen.SIGNATURE_ALGORITHM, `${n}: the bundle carries it`);
  const cases = ['run', 'recomputation'].map((n) => [`${n}: signature.algorithm`, (c) => (c[n].signature.algorithm = 'Ed25519')]);
  assert.deepEqual(unfound(gen, p.bundles, p.files, cases), [], 'a changed signature.algorithm is found');
});

/** A proof stage that ended, with no hand-over, right after record 1's log
 *  entry was saved: both timestamps, record 1's log request and answer, and
 *  the three proof-log entries those requests added. Built by stopping a run
 *  at record 2's log request, then removing what that request wrote. */
async function interruptedAfterFirstEntry(sign) {
  const fx = fixture();
  await assembleFixture(sign, fx, testKey());
  const s = services(sign, (call) => (call.n === 4 ? 'throw' : null));
  await stopOf(sign.prove({ out: fx.out, run: fx.run }, { transport: s.transport, anchors: s.anchors, log: () => {}, now: () => NOW }));
  const p2 = sign.OUTPUTS.proofs.recomputation;
  for (const f of [p2.logProposal, p2.logAttempt, sign.OUTPUTS.stopped]) rmSync(join(fx.out, f));
  const logPath = join(fx.out, sign.OUTPUTS.proofLog);
  const log = JSON.parse(readFileSync(logPath, 'utf8'));
  assert.deepEqual(log.requests.map((r) => r.service), [sign.TSA_URL, sign.TSA_URL, sign.LOG_URL, sign.LOG_URL]);
  log.requests = log.requests.slice(0, 3);
  writeFileSync(logPath, `${JSON.stringify(log, null, 2)}\n`);
  assert.ok(existsSync(join(fx.out, sign.OUTPUTS.proofs.run.logResponse)), "record 1's log answer is saved");
  return { fx, s, logPath };
}

test('FR2-2: the interrupted state is real: an unchanged rerun resumes with one log request and writes the bundles', async () => {
  const { sign } = await modules();
  const { fx, s } = await interruptedAfterFirstEntry(sign);
  const again = services(sign, undefined, s);
  await sign.prove({ out: fx.out, run: fx.run }, { transport: again.transport, anchors: again.anchors, log: again.say, now: () => NOW });
  assert.deepEqual(again.calls.map((c) => c.service), ['log']);
  for (const n of ['run', 'recomputation']) assert.ok(existsSync(join(fx.out, sign.OUTPUTS.bundles[n])));
  rmSync(fx.root, { recursive: true, force: true });
});

test('FR2-2: once an earlier run sent a log request, every failure on a rerun exits 2, writes proofs/stopped.json and prints the hand-over line, and nothing is sent', async () => {
  const { sign } = await modules();
  const tsr2 = sign.OUTPUTS.proofs.recomputation.tsr;
  const p1 = sign.OUTPUTS.proofs.run;
  const cases = [
    ['rows.jsonl changed', (fx) => writeFileSync(join(fx.run, 'rows.jsonl'), `${readFileSync(join(fx.run, 'rows.jsonl'), 'utf8')}{"key":"c","choice":"z"}\n`)],
    ['meta.json absent', (fx) => rmSync(join(fx.run, 'meta.json'))],
    ['proof-log.json not JSON', (fx, logPath) => writeFileSync(logPath, 'not json {')],
    ["record 2's saved timestamp changed", (fx) => {
      const b = readFileSync(join(fx.out, tsr2));
      b[b.length - 1] ^= 0x01;
      writeFileSync(join(fx.out, tsr2), b);
    }],
    ["record 2's saved timestamp removed", (fx) => rmSync(join(fx.out, tsr2))],
    // Each sign of a sent request on its own, with rows.jsonl changed.
    ['only proof-log.json shows the log request', (fx) => {
      for (const f of [p1.logProposal, p1.logAttempt, p1.logResponse]) rmSync(join(fx.out, f));
      writeFileSync(join(fx.run, 'rows.jsonl'), '{"key":"a","choice":"q"}\n');
    }],
    ['only the saved log answer shows it', (fx, logPath) => {
      for (const f of [p1.logProposal, p1.logAttempt]) rmSync(join(fx.out, f));
      rmSync(logPath);
      writeFileSync(join(fx.run, 'rows.jsonl'), '{"key":"a","choice":"q"}\n');
    }],
    ['an unreadable proof-log.json is a request possibly sent', (fx, logPath) => {
      for (const f of [p1.logProposal, p1.logAttempt, p1.logResponse]) rmSync(join(fx.out, f));
      writeFileSync(logPath, 'not json {');
    }],
  ];
  const wrong = [];
  for (const [label, edit] of cases) {
    const { fx, s, logPath } = await interruptedAfterFirstEntry(sign);
    edit(fx, logPath);
    const again = services(sign, undefined, s);
    let e = null;
    try {
      await sign.prove({ out: fx.out, run: fx.run }, { transport: again.transport, anchors: again.anchors, log: again.say, now: () => NOW });
    } catch (err) {
      e = err;
    }
    const got = {
      exitCode: e?.exitCode,
      stopped: existsSync(join(fx.out, sign.OUTPUTS.stopped)),
      handOver: again.lines.some((l) => l.startsWith('hand over:')),
      requests: again.calls.length,
      bundles: existsSync(join(fx.out, 'bundles')),
    };
    if (!isDeepStrictEqual(got, { exitCode: 2, stopped: true, handOver: true, requests: 0, bundles: false })) wrong.push(`${label}: ${JSON.stringify(got)}`);
    rmSync(fx.root, { recursive: true, force: true });
  }
  assert.deepEqual(wrong, [], 'each failure is handed over, with nothing sent');
});

test('FR2-3: the header says which request adds no proof-log entry', async () => {
  const header = readFileSync(SIGN, 'utf8').split('\nimport ')[0];
  const para = header.slice(header.indexOf('THE ONE APPEND FILE'), header.indexOf('THE COMMAND LINE'));
  assert.match(para.replace(/\n\/\/ ?/g, ' '), /a first timestamp request that fails/);
});
