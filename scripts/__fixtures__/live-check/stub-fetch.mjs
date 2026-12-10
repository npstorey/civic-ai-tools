// A stub of the portals, for the live check's tests (S6a A2, hub issue 346).
//
// Loaded before the live-check script with `node --import <this file>`, it
// replaces `globalThis.fetch`, so the script under test runs unchanged and
// reaches no network. Each request is answered from a plan, by domain:
//
//   LIVE_CHECK_STUB_PLAN    a JSON file: { "<domain>": <answer>, ... }
//   LIVE_CHECK_STUB_RECORD  a file the stub appends one JSON line to per
//                           request: its URL, method, redirect mode and the
//                           names of the headers it sent.
//
// An answer is one of:
//   { "count": "<digits>" }                    200, a catalog body
//   { "redirect": "<Location>" }               301 with that Location
//   { "status": "<code>" }                     that status, an empty body
//   { "timeout": "yes" }                       the request times out
//   { "network": "<CODE>" }                    fetch fails with that code
//   { "body": "<text>" }                       200 with that body
//   { "flaky": "<digits>" }                    503, then 200 with that count
// A domain the plan does not name answers 200 with a count from its name
// (FNV-1a of the domain, mod 3000, plus 1). A request that is not the
// catalog read's form is recorded as `"form": "wrong"` and refused.

import { appendFileSync, readFileSync } from 'node:fs';
import process from 'node:process';

const PLAN = process.env.LIVE_CHECK_STUB_PLAN ? JSON.parse(readFileSync(process.env.LIVE_CHECK_STUB_PLAN, 'utf8')) : {};
const RECORD = process.env.LIVE_CHECK_STUB_RECORD;
const FORM = /^https:\/\/([a-z0-9.-]+)\/api\/catalog\/v1\?limit=10&offset=0&search_context=([a-z0-9.-]+)$/;
const seen = new Map();

/** FNV-1a over the name's bytes, 32 bits. */
export function nameCount(domain) {
  let hash = 0x811c9dc5;
  for (const byte of Buffer.from(domain, 'utf8')) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return String((hash % 3000) + 1);
}

const catalog = (count) =>
  new Response(JSON.stringify({ results: [{ resource: { id: 'abcd-1234', name: 'A dataset' } }], resultSetSize: Number(count), timings: { serviceMillis: 1 } }), {
    status: 200,
    headers: { 'content-type': 'application/json', 'set-cookie': 'session=not-for-the-log' },
  });

globalThis.fetch = async (url, init = {}) => {
  const text = String(url);
  const match = FORM.exec(text);
  const headers = Object.keys(init.headers ?? {}).map((name) => name.toLowerCase()).sort();
  const form = match && match[1] === match[2] ? 'catalog' : 'wrong';
  if (RECORD) appendFileSync(RECORD, `${JSON.stringify({ url: text, method: init.method ?? 'GET', redirect: init.redirect ?? 'follow', headers, form })}\n`);
  if (form !== 'catalog') throw new Error(`stub-fetch: ${text} is not the catalog read`);
  const domain = match[1];
  const answer = PLAN[domain] ?? { count: nameCount(domain) };
  const times = (seen.get(domain) ?? 0) + 1;
  seen.set(domain, times);
  if (answer.count !== undefined) return catalog(answer.count);
  if (answer.redirect !== undefined) return new Response(null, { status: 301, headers: { location: answer.redirect } });
  if (answer.status !== undefined) return new Response(null, { status: Number(answer.status) });
  if (answer.timeout !== undefined) throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  if (answer.network !== undefined) throw new TypeError('fetch failed', { cause: Object.assign(new Error(`connect ${answer.network} 192.0.2.1:443`), { code: answer.network }) });
  if (answer.body !== undefined) return new Response(answer.body, { status: 200, headers: { 'content-type': 'text/html' } });
  if (answer.flaky !== undefined) return times === 1 ? new Response(null, { status: 503 }) : catalog(answer.flaky);
  throw new Error(`stub-fetch: no answer for ${domain}`);
};
