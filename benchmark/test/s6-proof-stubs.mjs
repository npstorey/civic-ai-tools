// Stand-ins for the two outside services the S6 signing program talks to
// (benchmark/records/s6-sign.mjs, the proof stage), for the tests only. No
// test sends a request to a timestamp authority or a transparency log, real or
// test: these answer in memory.
//
//   - makeStubTsa(): an RFC 3161 authority with its own RSA root and P-384
//     signing certificate, generated in memory. It answers a TimeStampReq with
//     a TimeStampResp in the shape verify-core's verifyRfc3161Timestamp reads
//     (a SHA-256 imprint, ECDSA-P384 over SHA-512 of the signed attributes, the
//     signing certificate with EKU timeStamping chained to the root).
//   - makeStubLog(): a hashedrekord log with its own P-256 key, generated in
//     memory. It answers a proposal with a 201 body in the shape produce-core's
//     parseRekorResponse reads: the entry body, an RFC 6962 inclusion proof and
//     a checkpoint signed by the log key.
//
// Each exposes `anchors`, in verify-core's anchor shapes, for the exported
// functions that take them. The pinned verifier's verifyRecord takes none: it
// checks against the pinned FreeTSA root and Rekor key, so a stub's proof reads
// there as an untrusted root and an unknown checkpoint key.

import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { children, content, readNode } from '@typedstandards/verify-core';

// --- DER, the few shapes needed ---
const len = (n) => (n < 0x80 ? [n] : n < 0x100 ? [0x81, n] : n < 0x10000 ? [0x82, n >> 8, n & 0xff] : [0x83, n >> 16, (n >> 8) & 0xff, n & 0xff]);
const tlv = (tag, ...parts) => {
  const body = Buffer.concat(parts.map((p) => Buffer.from(p)));
  return Buffer.concat([Buffer.from([tag, ...len(body.length)]), body]);
};
const seq = (...p) => tlv(0x30, ...p);
const set = (...p) => tlv(0x31, ...p);
const explicit = (n, ...p) => tlv(0xa0 + n, ...p);
const octet = (b) => tlv(0x04, b);
const NULL = Buffer.from([0x05, 0x00]);
const TRUE = Buffer.from([0x01, 0x01, 0xff]);
function int(n) {
  const bytes = [];
  let v = n;
  do {
    bytes.unshift(v & 0xff);
    v = Math.floor(v / 256);
  } while (v > 0);
  if (bytes[0] & 0x80) bytes.unshift(0);
  return tlv(0x02, Buffer.from(bytes));
}
function oid(dotted) {
  const p = dotted.split('.').map(Number);
  const out = [40 * p[0] + p[1]];
  for (const x of p.slice(2)) {
    const stack = [x & 0x7f];
    let v = Math.floor(x / 128);
    while (v > 0) {
      stack.unshift((v & 0x7f) | 0x80);
      v = Math.floor(v / 128);
    }
    out.push(...stack);
  }
  return tlv(0x06, Buffer.from(out));
}
const generalizedTime = (ms) => tlv(0x18, Buffer.from(new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/[-:T]/g, '')));
const name = (cn) => seq(set(seq(oid('2.5.4.3'), tlv(0x0c, Buffer.from(cn)))));
const sha = (alg, b) => createHash(alg).update(b).digest();

const OID = {
  sha256: '2.16.840.1.101.3.4.2.1',
  sha512: '2.16.840.1.101.3.4.2.3',
  sha512WithRsa: '1.2.840.113549.1.1.13',
  ecdsaWithSha512: '1.2.840.10045.4.3.4',
  signedData: '1.2.840.113549.1.7.2',
  tstInfo: '1.2.840.113549.1.9.16.1.4',
  contentType: '1.2.840.113549.1.9.3',
  messageDigest: '1.2.840.113549.1.9.4',
  eku: '2.5.29.37',
  timeStamping: '1.3.6.1.5.5.7.3.8',
  basicConstraints: '2.5.29.19',
  keyUsage: '2.5.29.15',
  policy: '1.3.6.1.4.1.32473.1',
};
const DAY = 24 * 60 * 60 * 1000;

/** The 32-byte imprint of a TimeStampReq: messageImprint.hashedMessage. */
export function imprintOf(tsq) {
  const buf = new Uint8Array(tsq);
  const req = children(buf, readNode(buf, 0));
  const imprint = children(buf, req[1]);
  return Buffer.from(content(buf, imprint[1]));
}

export function makeStubTsa({ anchorName = 'stub-tsa.test', now = () => Date.now() } = {}) {
  const root = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const leaf = generateKeyPairSync('ec', { namedCurve: 'secp384r1' });
  const rootSpki = root.publicKey.export({ type: 'spki', format: 'der' });
  const leafSpki = leaf.publicKey.export({ type: 'spki', format: 'der' });
  const rootName = name('Stub TSA root (test only)');
  const leafName = name('Stub TSA signer (test only)');
  const rsaAlg = seq(oid(OID.sha512WithRsa), NULL);
  const t0 = now();
  const validity = seq(generalizedTime(t0 - DAY), generalizedTime(t0 + 30 * DAY));
  const rootTbs = seq(
    explicit(0, int(2)),
    int(1),
    rsaAlg,
    rootName,
    validity,
    rootName,
    rootSpki,
    explicit(3, seq(seq(oid(OID.basicConstraints), TRUE, octet(seq(TRUE))), seq(oid(OID.keyUsage), TRUE, octet(tlv(0x03, Buffer.from([0x01, 0x06])))))),
  );
  const rootCert = seq(rootTbs, rsaAlg, tlv(0x03, Buffer.from([0]), sign('sha512', rootTbs, root.privateKey)));
  const leafTbs = seq(explicit(0, int(2)), int(2), rsaAlg, rootName, validity, leafName, leafSpki, explicit(3, seq(seq(oid(OID.eku), TRUE, octet(seq(oid(OID.timeStamping)))))));
  const leafCert = seq(leafTbs, rsaAlg, tlv(0x03, Buffer.from([0]), sign('sha512', leafTbs, root.privateKey)));
  let serial = 100;
  return {
    anchors: [{ name: anchorName, rootKeyDer: rootSpki.toString('base64') }],
    /** A TimeStampResp (DER) granting a token over the request's imprint. */
    respond(tsq) {
      serial += 1;
      const tst = seq(int(1), oid(OID.policy), seq(seq(oid(OID.sha256), NULL), octet(imprintOf(tsq))), int(serial), generalizedTime(now()));
      const attrs = Buffer.concat([seq(oid(OID.contentType), set(oid(OID.tstInfo))), seq(oid(OID.messageDigest), set(octet(sha('sha512', tst))))]);
      const signature = sign('sha512', tlv(0x31, attrs), { key: leaf.privateKey, dsaEncoding: 'der' });
      const signerInfo = seq(int(1), seq(rootName, int(2)), seq(oid(OID.sha512), NULL), tlv(0xa0, attrs), seq(oid(OID.ecdsaWithSha512)), octet(signature));
      const signedData = seq(int(3), set(seq(oid(OID.sha512), NULL)), seq(oid(OID.tstInfo), explicit(0, octet(tst))), tlv(0xa0, leafCert, rootCert), set(signerInfo));
      return new Uint8Array(seq(seq(int(0)), seq(oid(OID.signedData), explicit(0, signedData))));
    },
  };
}

// --- RFC 6962 Merkle tree ---
const leafHash = (d) => sha('sha256', Buffer.concat([Buffer.from([0]), d]));
const nodeHash = (l, r) => sha('sha256', Buffer.concat([Buffer.from([1]), l, r]));
const split = (n) => {
  let k = 1;
  while (k * 2 < n) k *= 2;
  return k;
};
function mth(leaves) {
  if (leaves.length === 1) return leafHash(leaves[0]);
  const k = split(leaves.length);
  return nodeHash(mth(leaves.slice(0, k)), mth(leaves.slice(k)));
}
function auditPath(m, leaves) {
  if (leaves.length === 1) return [];
  const k = split(leaves.length);
  return m < k ? [...auditPath(m, leaves.slice(0, k)), mth(leaves.slice(k))] : [...auditPath(m - k, leaves.slice(k)), mth(leaves.slice(0, k))];
}

export function makeStubLog({ origin = 'stub-log.test', now = () => Date.now() } = {}) {
  const key = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const spki = key.publicKey.export({ type: 'spki', format: 'der' });
  const logId = sha('sha256', spki).toString('hex');
  const leaves = [Buffer.from('stub leaf a'), Buffer.from('stub leaf b'), Buffer.from('stub leaf c')];
  return {
    anchors: [{ origin, logId, publicKeyDer: spki.toString('base64'), curve: 'p256' }],
    /** A 201 body for a hashedrekord proposal (the proposal's own bytes are the entry body). */
    respond(proposalBytes) {
      const body = Buffer.from(proposalBytes);
      const index = leaves.length;
      leaves.push(body);
      const size = leaves.length;
      const root = mth(leaves);
      const note = `${origin}\n${size}\n${root.toString('base64')}\n`;
      const sig = sign('sha256', Buffer.from(note), { key: key.privateKey, dsaEncoding: 'der' });
      const checkpoint = `${note}\n— ${origin} ${Buffer.concat([Buffer.from(logId.slice(0, 8), 'hex'), sig]).toString('base64')}\n`;
      // Rekor's entry id: a 16-hex tree id, then the entry's UUID, which is the
      // RFC 6962 leaf hash of the entry body.
      const entryId = `${logId.slice(0, 16)}${leafHash(body).toString('hex')}`;
      const answer = {
        [entryId]: {
          body: body.toString('base64'),
          integratedTime: Math.floor(now() / 1000),
          logID: logId,
          logIndex: index,
          verification: { inclusionProof: { checkpoint, hashes: auditPath(index, leaves).map((h) => h.toString('hex')), logIndex: index, rootHash: root.toString('hex'), treeSize: size }, signedEntryTimestamp: 'stub' },
        },
      };
      return new TextEncoder().encode(JSON.stringify(answer));
    },
  };
}

/**
 * A transport for the proof stage: answers the two named URLs from the stubs
 * and records every call in `calls` (and in `events`, when given, beside the
 * program's printed lines). `fail(call)` may return 'throw' or an HTTP status
 * to make one call fail, or `{ status, body }` to answer it with those.
 */
export function makeStubTransport({ tsa, log, tsaUrl, logUrl, fail = () => null, events = null }) {
  const calls = [];
  const transport = async (url, init) => {
    const call = { url, n: calls.length + 1, service: url === tsaUrl ? 'tsa' : url === logUrl ? 'log' : 'other' };
    calls.push(call);
    if (events) events.push({ kind: 'request', url });
    const f = fail(call, calls);
    if (f === 'throw') throw new Error(`stub ${call.service} unreachable`);
    if (typeof f === 'number') return { status: f, body: new Uint8Array() };
    if (f && typeof f === 'object') return f;
    if (call.service === 'tsa') return { status: 200, body: tsa.respond(init.body) };
    if (call.service === 'log') return { status: 201, body: log.respond(init.body) };
    throw new Error(`stub transport: no service at ${url}`);
  };
  return { transport, calls };
}
