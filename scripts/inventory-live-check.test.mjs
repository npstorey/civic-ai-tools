// Tests for inventory-live-check.mjs (S6a A2, hub issue 346), against stubs:
// no test here reaches a network. The functions run over a stub `fetch`; the
// command runs as a child process with `scripts/__fixtures__/live-check/
// stub-fetch.mjs` preloaded (`--import`), which replaces `globalThis.fetch`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { candidates, catalogUrl, checkDomain, digests, liveCheck, parseArgs, passes, REQUEST } from './inventory-live-check.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, 'inventory-live-check.mjs');
const STUB = pathToFileURL(join(HERE, '__fixtures__', 'live-check', 'stub-fetch.mjs')).href;
const scratch = () => mkdtempSync(join(tmpdir(), 'live-check-'));

/** A directory row, as the website's file writes one. */
const row = (id, { country = 'US', status = 'active', dataset_count = 40 } = {}) => ({
  id,
  name: `${id} portal`,
  url: `https://${id}`,
  platform: 'socrata',
  catalog_type: 'Open data portal',
  government_level: 'local',
  country,
  country_name: country === 'US' ? 'United States' : 'Elsewhere',
  owner_name: `Owner of ${id}`,
  owner_type: 'Local government',
  api_endpoint: `https://${id}/api`,
  dataset_count,
  status,
});

/** A stub `fetch`: answers by domain from `plan`, and records each call. */
function stubFetch(plan) {
  const calls = [];
  const seen = new Map();
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    const domain = new URL(url).host;
    const times = (seen.get(domain) ?? 0) + 1;
    seen.set(domain, times);
    const answer = plan[domain];
    if (typeof answer === 'function') return answer(times);
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { fetchImpl, calls };
}
const catalogBody = (resultSetSize, results = [{ resource: { id: 'abcd-1234' } }]) =>
  new Response(JSON.stringify({ results, resultSetSize }), { status: 200, headers: { 'content-type': 'application/json', 'set-cookie': 'session=not-for-the-log' } });
const noSleep = async () => {};

test("the request is the Socrata server's catalog read at v0.9.2: the path, its three parameters in the server's order, search_context the domain", () => {
  assert.equal(catalogUrl('data.example.gov'), 'https://data.example.gov/api/catalog/v1?limit=10&offset=0&search_context=data.example.gov');
  assert.match(REQUEST, /^GET https:\/\/<domain>\/api\/catalog\/v1\?limit=10&offset=0&search_context=<domain>, /);
});

test('only a domain name reaches a request: a path, a port, a user, a scheme, uppercase or one label is refused', () => {
  for (const bad of ['data.example.gov/api', 'data.example.gov:8443', 'user@data.example.gov', 'https://data.example.gov', 'DATA.example.gov', 'localhost', '', 'data..example.gov', '-data.example.gov']) {
    assert.throws(() => catalogUrl(bad), /is not a domain name/, bad);
  }
});

test("the domains are the directory's United States rows marked active, by their id, in code-point order", () => {
  const rows = [row('b.example.gov'), row('a.example.gov'), row('c.example.gov', { country: 'CA' }), row('d.example.gov', { status: 'deprecated' }), row('aa.example.gov')];
  assert.deepEqual(candidates(rows), ['a.example.gov', 'aa.example.gov', 'b.example.gov']);
  assert.throws(() => candidates([row('a.example.gov'), row('a.example.gov')]), /states a\.example\.gov twice/);
  assert.throws(() => candidates([row('a.example.gov/x')]), /is not a domain name/);
  assert.throws(() => candidates({}), /not a JSON array/);
});

test('each request is a GET of the catalog URL that follows no redirect and sends one header, Accept', async () => {
  const { fetchImpl, calls } = stubFetch({ 'a.example.gov': catalogBody(12) });
  await checkDomain('a.example.gov', { fetchImpl, sleep: noSleep });
  assert.equal(calls.length, 1);
  const [{ url, init }] = calls;
  assert.equal(url, 'https://a.example.gov/api/catalog/v1?limit=10&offset=0&search_context=a.example.gov');
  assert.equal(init.method, 'GET');
  assert.equal(init.redirect, 'manual');
  assert.deepEqual(Object.keys(init.headers), ['accept']);
  assert.equal(init.headers.accept, 'application/json, text/plain, */*');
  assert.ok(init.signal instanceof AbortSignal, 'each request has a time bound');
});

test('what answers: status 200, a results list, a whole-number resultSetSize of 1 or more; the count is that number, as digits', async () => {
  const { fetchImpl } = stubFetch({ 'a.example.gov': catalogBody(2405) });
  const result = await checkDomain('a.example.gov', { fetchImpl, sleep: noSleep });
  assert.deepEqual(result, { domain: 'a.example.gov', verdict: 'answered', attempts: '1', status: '200', count: '2405' });
  assert.equal(passes(result), true);
});

test('what does not answer, each with its reason; only a timeout, a network error, a 429 or a 5xx is tried a second time', async () => {
  const cases = {
    'redirect.example.gov': [new Response(null, { status: 301, headers: { location: 'https://www.redirect.example.gov/api/catalog/v1?session=abc' } }), { verdict: 'refused', attempts: '1', status: '301', reason: 'redirect', redirectHost: 'www.redirect.example.gov' }],
    'gone.example.gov': [new Response(null, { status: 404 }), { verdict: 'refused', attempts: '1', status: '404', reason: 'http-404' }],
    'busy.example.gov': [new Response(null, { status: 503 }), { verdict: 'refused', attempts: '2', status: '503', reason: 'http-503' }],
    'limited.example.gov': [new Response(null, { status: 429 }), { verdict: 'refused', attempts: '2', status: '429', reason: 'http-429' }],
    'html.example.gov': [new Response('<html>sign in</html>', { status: 200 }), { verdict: 'refused', attempts: '1', status: '200', reason: 'not-json' }],
    'nocount.example.gov': [new Response(JSON.stringify({ results: [] }), { status: 200 }), { verdict: 'refused', attempts: '1', status: '200', reason: 'no-count' }],
    'noresults.example.gov': [new Response(JSON.stringify({ resultSetSize: 4 }), { status: 200 }), { verdict: 'refused', attempts: '1', status: '200', reason: 'no-count' }],
    'fraction.example.gov': [new Response(JSON.stringify({ results: [], resultSetSize: 4.5 }), { status: 200 }), { verdict: 'refused', attempts: '1', status: '200', reason: 'no-count' }],
    'empty.example.gov': [catalogBody(0, []), { verdict: 'refused', attempts: '1', status: '200', count: '0', reason: 'empty' }],
    'slow.example.gov': [new DOMException('The operation was aborted due to timeout', 'TimeoutError'), { verdict: 'refused', attempts: '2', reason: 'timeout' }],
    'nxdomain.example.gov': [new TypeError('fetch failed', { cause: Object.assign(new Error('getaddrinfo ENOTFOUND nxdomain.example.gov'), { code: 'ENOTFOUND' }) }), { verdict: 'refused', attempts: '2', reason: 'network-ENOTFOUND' }],
    'odd.example.gov': [new TypeError('fetch failed', { cause: new Error('connect to 192.0.2.1 failed, said the resolver') }), { verdict: 'refused', attempts: '2', reason: 'network-unknown' }],
  };
  for (const [domain, [answer, expected]] of Object.entries(cases)) {
    const plan = { [domain]: () => (answer instanceof Response ? answer.clone() : Promise.reject(answer)) };
    const { fetchImpl, calls } = stubFetch(plan);
    const result = await checkDomain(domain, { fetchImpl, sleep: noSleep });
    assert.deepEqual(result, { domain, ...expected }, domain);
    assert.equal(calls.length, Number(expected.attempts), `${domain}: requests made`);
    assert.equal(passes(result), false, domain);
  }
});

test('a 503 then a catalog answers on the second attempt, after one pause', async () => {
  const pauses = [];
  const { fetchImpl } = stubFetch({ 'a.example.gov': (times) => (times === 1 ? new Response(null, { status: 503 }) : catalogBody(7)) });
  const result = await checkDomain('a.example.gov', { fetchImpl, sleep: async (ms) => pauses.push(ms) });
  assert.deepEqual(result, { domain: 'a.example.gov', verdict: 'answered', attempts: '2', status: '200', count: '7' });
  assert.deepEqual(pauses, [3000]);
});

test("a redirect records the host it names and nothing of its path or query; a Location that is not a URL records none", async () => {
  const { fetchImpl } = stubFetch({ 'a.example.gov': new Response(null, { status: 302, headers: { location: 'https://login.example.com/sso?token=abc&next=/x' } }) });
  const result = await checkDomain('a.example.gov', { fetchImpl, sleep: noSleep });
  assert.equal(result.redirectHost, 'login.example.com');
  assert.ok(!JSON.stringify(result).includes('token'), JSON.stringify(result));
  const bad = stubFetch({ 'b.example.gov': new Response(null, { status: 302, headers: { location: 'http://[bad' } }) });
  assert.equal(Object.hasOwn(await checkDomain('b.example.gov', { fetchImpl: bad.fetchImpl, sleep: noSleep }), 'redirectHost'), false);
});

test('a body past the bound is refused as too-large and not parsed', async () => {
  const big = new Response(new ReadableStream({
    start(controller) {
      const chunk = new Uint8Array(1024 * 1024);
      for (let i = 0; i < 9; i += 1) controller.enqueue(chunk);
      controller.close();
    },
  }), { status: 200 });
  const { fetchImpl } = stubFetch({ 'a.example.gov': big });
  assert.deepEqual(await checkDomain('a.example.gov', { fetchImpl, sleep: noSleep }), { domain: 'a.example.gov', verdict: 'refused', attempts: '1', status: '200', reason: 'too-large' });
});

/** Every member and value of a log: its paths, for the "nothing else" test. */
const shape = (value, path = '$') => {
  if (Array.isArray(value)) return value.flatMap((v) => shape(v, `${path}[]`));
  if (value !== null && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => shape(v, `${path}.${k}`));
  return [`${path}:${typeof value}`];
};

test('the log: every domain once, in code-point order whatever order the answers came in; the directory by its digests; a summary; strings only; no member beyond the stated ones', async () => {
  const rows = [row('c.example.gov'), row('a.example.gov'), row('b.example.gov'), row('x.example.org', { country: 'GB' })];
  const bytes = Buffer.from(JSON.stringify(rows));
  const delays = { 'a.example.gov': 30, 'b.example.gov': 0, 'c.example.gov': 10 };
  const fetchImpl = async (url) => {
    const domain = new URL(url).host;
    await new Promise((r) => setTimeout(r, delays[domain]));
    return domain === 'b.example.gov' ? new Response(null, { status: 404 }) : catalogBody(domain === 'a.example.gov' ? 5 : 9);
  };
  const times = ['2026-12-08T18:00:00.000Z', '2026-12-08T18:01:00.000Z'];
  const order = [];
  const log = await liveCheck({ rows, bytes, fetchImpl, now: () => new Date(times.shift()), concurrency: 3, sleep: noSleep, progress: (r) => order.push(r.domain) });
  assert.deepEqual(order, ['b.example.gov', 'c.example.gov', 'a.example.gov'], 'the answers came back out of order');
  assert.deepEqual(log, {
    form: 'civic-inventory-live-check/1',
    script: 'scripts/inventory-live-check.mjs',
    request: REQUEST,
    pass: 'status 200 and a JSON body with a results list and a whole-number resultSetSize of 1 or more (the count)',
    directory: { ...digests(bytes), rows: '4', domains: '3' },
    startedAt: '2026-12-08T18:00:00.000Z',
    endedAt: '2026-12-08T18:01:00.000Z',
    summary: { answered: '2', refused: '1' },
    results: [
      { domain: 'a.example.gov', verdict: 'answered', attempts: '1', status: '200', count: '5' },
      { domain: 'b.example.gov', verdict: 'refused', attempts: '1', status: '404', reason: 'http-404' },
      { domain: 'c.example.gov', verdict: 'answered', attempts: '1', status: '200', count: '9' },
    ],
  });
  const allowed = new Set([
    '$.form', '$.script', '$.request', '$.pass', '$.directory.sha256', '$.directory.gitBlob', '$.directory.rows', '$.directory.domains',
    '$.startedAt', '$.endedAt', '$.summary.answered', '$.summary.refused',
    '$.results[].domain', '$.results[].verdict', '$.results[].attempts', '$.results[].status', '$.results[].count', '$.results[].reason', '$.results[].redirectHost',
  ]);
  for (const item of shape(log)) {
    const [path, type] = item.split(':');
    assert.ok(allowed.has(path), `a member the log does not state: ${path}`);
    assert.equal(type, 'string', `${path} is a string`);
  }
});

test('the digests: SHA-256 of the bytes, and the git blob hash git hash-object gives', () => {
  const bytes = Buffer.from('[]\n');
  assert.deepEqual(digests(bytes), {
    sha256: '37517e5f3dc66819f61f5a7bb8ace1921282415f10551d2defa5c3eb0985b570',
    gitBlob: 'fe51488c7066f6687ef680d6bfaa4f7768ef205c',
  });
});

test('the arguments: --directory and --log, both required, nothing else', () => {
  assert.deepEqual(parseArgs(['--directory', 'd.json', '--log', 'l.json']), { directory: 'd.json', log: 'l.json' });
  assert.throws(() => parseArgs(['--directory', 'd.json']), /--log is required/);
  assert.throws(() => parseArgs(['--directory', 'd.json', '--log', 'l.json', '--token', 'x']), /usage/);
  assert.throws(() => parseArgs(['--directory', '--log', 'l.json']), /usage/);
});

// --- The command, as the owner runs it, over the stub ------------------------------------

const run = (args, env) =>
  spawnSync(process.execPath, ['--import', STUB, SCRIPT, ...args], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH ?? '', ...env },
  });
const lastLine = (text) => text.trimEnd().split('\n').at(-1);

test('the command over the stub: one request per domain in the catalog form, the log written once, and the expected last line', () => {
  const dir = scratch();
  const rows = [row('a.example.gov'), row('b.example.gov'), row('c.example.gov'), row('d.example.gov'), row('e.example.gov'), row('f.example.gov', { country: 'CA' })];
  const directory = join(dir, 'socrata.json');
  writeFileSync(directory, `${JSON.stringify(rows, null, 2)}\n`);
  const plan = join(dir, 'plan.json');
  writeFileSync(plan, JSON.stringify({
    'a.example.gov': { count: '120' },
    'b.example.gov': { redirect: 'https://www.b.example.gov/api/catalog/v1?limit=10' },
    'c.example.gov': { status: '404' },
    'd.example.gov': { body: '<html>a sign-in page</html>' },
    'e.example.gov': { network: 'ENOTFOUND' },
  }));
  const record = join(dir, 'requests.jsonl');
  const log = join(dir, 'out', 'live-check.log.json');
  const result = run(['--directory', directory, '--log', log], { LIVE_CHECK_STUB_PLAN: plan, LIVE_CHECK_STUB_RECORD: record });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(lastLine(result.stdout), 'inventory-live-check: done: 5 of 5 domains checked.');
  const requests = readFileSync(record, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.ok(requests.every((r) => r.form === 'catalog' && r.method === 'GET' && r.redirect === 'manual' && r.headers.join() === 'accept'), JSON.stringify(requests));
  assert.deepEqual(requests.map((r) => new URL(r.url).host).sort(), ['a.example.gov', 'b.example.gov', 'c.example.gov', 'd.example.gov', 'e.example.gov', 'e.example.gov']);
  const written = JSON.parse(readFileSync(log, 'utf8'));
  assert.deepEqual(written.results, [
    { domain: 'a.example.gov', verdict: 'answered', attempts: '1', status: '200', count: '120' },
    { domain: 'b.example.gov', verdict: 'refused', attempts: '1', status: '301', reason: 'redirect', redirectHost: 'www.b.example.gov' },
    { domain: 'c.example.gov', verdict: 'refused', attempts: '1', status: '404', reason: 'http-404' },
    { domain: 'd.example.gov', verdict: 'refused', attempts: '1', status: '200', reason: 'not-json' },
    { domain: 'e.example.gov', verdict: 'refused', attempts: '2', reason: 'network-ENOTFOUND' },
  ]);
  assert.deepEqual(written.directory, { ...digests(readFileSync(directory)), rows: '6', domains: '5' });
  // Nothing the stub sent beyond the answers reaches the log: its cookie, its address, its body text.
  const text = readFileSync(log, 'utf8');
  for (const absent of ['session', 'not-for-the-log', '192.0.2.1', 'sign-in', dir]) assert.ok(!text.includes(absent), `the log holds ${absent}`);
});

test('the command never overwrites a log, refuses a directory row that is not a domain, and fails by name', () => {
  const dir = scratch();
  const directory = join(dir, 'socrata.json');
  writeFileSync(directory, JSON.stringify([row('a.example.gov')]));
  const log = join(dir, 'live-check.log.json');
  writeFileSync(log, 'an earlier log\n');
  const again = run(['--directory', directory, '--log', log], {});
  assert.equal(again.status, 1);
  assert.equal(lastLine(again.stderr), 'inventory-live-check: FAILED.');
  assert.match(again.stderr, /exists; this check never overwrites a log/);
  assert.equal(readFileSync(log, 'utf8'), 'an earlier log\n');
  const bad = join(dir, 'bad.json');
  writeFileSync(bad, JSON.stringify([row('a.example.gov/x')]));
  const fresh = join(dir, 'fresh.log.json');
  const refused = run(['--directory', bad, '--log', fresh], {});
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /is not a domain name/);
  assert.equal(existsSync(fresh), false, 'no log is written');
});

test('the script imports Node built-ins only, so the owner runs it as one file', () => {
  const source = readFileSync(SCRIPT, 'utf8');
  const imports = [...source.matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]);
  assert.ok(imports.length > 0);
  assert.deepEqual(imports.filter((name) => !name.startsWith('node:')), []);
  assert.equal(/process\.env/.test(source), false, 'it reads no environment variable');
  assert.equal(resolve(SCRIPT), join(HERE, 'inventory-live-check.mjs'));
});
