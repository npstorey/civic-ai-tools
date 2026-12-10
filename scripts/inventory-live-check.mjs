#!/usr/bin/env node
/**
 * inventory-live-check.mjs — the portal live check (S6a A2, hub issue 346).
 *
 * Reads the portal directory (the website's `data/portals/socrata.json`, a
 * JSON array of rows) and asks each United States portal the directory marks
 * `active` the one question a portal pack's catalog read asks: the Socrata
 * server's catalog request at v0.9.2 (`src/tools/socrata-tools.ts:50-65`),
 *
 *   GET https://<domain>/api/catalog/v1?limit=10&offset=0&search_context=<domain>
 *
 * where <domain> is the row's `id`. It writes one log, a JSON file, which the
 * portal-pack generator reads (`scripts/inventory-portal-packs.mjs`).
 *
 * What a request sends: the URL above, `Accept: application/json, text/plain,
 * *\/*` (the server's client's), and nothing else this script sets. It reads no
 * environment variable, so it sends no app token, key, cookie or credential;
 * it follows no redirect (a pack's data query follows none: socrata-mcp-server
 * v0.9.2 `src/utils/api.ts`, `maxRedirects: 0`).
 *
 * What counts as answering (`passes`): status 200 and a JSON body with a
 * `results` list and a whole-number `resultSetSize` of 1 or more. That number
 * is the log's `count`: every asset visible from the portal's own search
 * context, as a pack's catalog read sees them.
 *
 * What the log records, and nothing else:
 *   - `form`, `script`, `request` and `pass`: this check's own description;
 *   - `directory`: the directory file's SHA-256, its git blob hash, its row
 *     count and the number of domains checked (no file path);
 *   - `startedAt`, `endedAt`: UTC times of the run;
 *   - `summary`: how many answered and how many did not;
 *   - `results`, one per domain in the order of the domains' names:
 *     `domain`; `verdict` (`answered` or `refused`); `attempts`; `status`
 *     (the HTTP status, when one came back); `count` (when the body had one);
 *     `reason` (when refused: `redirect`, `http-<status>`, `not-json`,
 *     `no-count`, `empty`, `too-large`, `timeout`, or `network-<code>`, the
 *     error's code from a fixed alphabet); `redirectHost` (when redirected:
 *     the host the portal named, nothing of its path or query).
 * No response header (beyond the host a redirect names), body text, network
 * address, cookie, local path or request identity is recorded. Every value is
 * a string, so the router's `canonicalJson` can hash the log.
 *
 * Usage (Node 22 or later; no dependency outside Node itself):
 *   node inventory-live-check.mjs --directory <socrata.json> --log <log.json>
 * The log is written once, whole, at the end; an existing log is never
 * overwritten. The last line printed on success is
 *   inventory-live-check: done: <n> of <n> domains checked.
 *
 * Tests: `scripts/inventory-live-check.test.mjs`, against stubs; no network.
 */

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

/** The log's form, and this script's path in the hub. */
export const FORM = 'civic-inventory-live-check/1';
export const SCRIPT = 'scripts/inventory-live-check.mjs';

/** The request, as the Socrata server's `handleCatalog` sends it with its
 *  defaults (`limit` 10, `offset` 0) and its `search_context`. */
export const CATALOG_PATH = '/api/catalog/v1';
export const ACCEPT = 'application/json, text/plain, */*';
export const REQUEST = `GET https://<domain>${CATALOG_PATH}?limit=10&offset=0&search_context=<domain>, Accept: ${ACCEPT}; no redirect followed, no credential sent (the Socrata server's catalog read at v0.9.2, src/tools/socrata-tools.ts:50-65)`;
export const PASS = 'status 200 and a JSON body with a results list and a whole-number resultSetSize of 1 or more (the count)';

/** Bounds on one domain's check. */
export const TIMEOUT_MS = 20_000;
export const ATTEMPTS = 2;
export const PAUSE_MS = 3_000;
export const CONCURRENCY = 6;
export const MAX_BODY_BYTES = 8 * 1024 * 1024;

/** A domain name: lowercase labels of letters, digits and inner hyphens,
 *  two labels at least. Nothing else (no path, port, user or scheme) reaches
 *  a request. */
const DOMAIN = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
/** An error code as Node and undici give one (`ENOTFOUND`, `UND_ERR_CONNECT_TIMEOUT`). */
const ERROR_CODE = /^[A-Z][A-Z0-9_]{0,39}$/;
/** A host as `URL.host` gives one. */
const HOST = /^[a-z0-9.-]{1,253}(?::[0-9]{1,5})?$/;

/** The catalog URL for `domain`. */
export function catalogUrl(domain) {
  if (!DOMAIN.test(domain)) throw new Error(`inventory-live-check: ${JSON.stringify(domain)} is not a domain name`);
  const query = new URLSearchParams({ limit: '10', offset: '0', search_context: domain });
  return `https://${domain}${CATALOG_PATH}?${query}`;
}

/** The domains the check covers: the `id` of every row with country `US`
 *  and status `active`, in code-point order. Refuses a row whose `id` is not a
 *  domain name, and a domain two rows state. */
export function candidates(rows) {
  if (!Array.isArray(rows)) throw new Error('inventory-live-check: the directory is not a JSON array');
  const domains = rows.filter((row) => row?.country === 'US' && row?.status === 'active').map((row) => row.id);
  for (const domain of domains) {
    if (typeof domain !== 'string' || !DOMAIN.test(domain)) throw new Error(`inventory-live-check: the directory row id ${JSON.stringify(domain)} is not a domain name`);
  }
  const sorted = [...domains].sort(byCodePoint);
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] === sorted[i - 1]) throw new Error(`inventory-live-check: the directory states ${sorted[i]} twice`);
  }
  return sorted;
}

/** Code-point order, the same on every machine (no locale). */
export const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Whether one result answered: the generator's rule, and this script's. */
export function passes(result) {
  return result?.verdict === 'answered' && typeof result.count === 'string' && /^[1-9][0-9]*$/.test(result.count);
}

/** The digests the log names the directory by: SHA-256 and the git blob hash. */
export function digests(bytes) {
  return {
    sha256: createHash('sha256').update(bytes).digest('hex'),
    gitBlob: createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex'),
  };
}

/** The body as text, read to `MAX_BODY_BYTES` at most; `undefined` past it. */
async function boundedText(response) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => {});
      return undefined;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
}

/** The reason an exception gives, from a fixed alphabet. */
function thrownReason(error) {
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return 'timeout';
  const code = error?.cause?.code ?? error?.code;
  return typeof code === 'string' && ERROR_CODE.test(code) ? `network-${code}` : 'network-unknown';
}

/** One exchange: a result, and whether a second attempt may help. */
async function exchange(domain, fetchImpl, timeoutMs) {
  const url = catalogUrl(domain);
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      redirect: 'manual',
      headers: { accept: ACCEPT },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    return { result: { verdict: 'refused', reason: thrownReason(error) }, again: true };
  }
  const status = String(response.status);
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel().catch(() => {});
    const result = { verdict: 'refused', status, reason: 'redirect' };
    const location = response.headers.get('location');
    if (location) {
      try {
        const host = new URL(location, url).host.toLowerCase();
        if (HOST.test(host)) result.redirectHost = host;
      } catch {
        // A Location that is not a URL names no host.
      }
    }
    return { result, again: false };
  }
  if (response.status !== 200) {
    await response.body?.cancel().catch(() => {});
    return { result: { verdict: 'refused', status, reason: `http-${status}` }, again: response.status === 429 || response.status >= 500 };
  }
  let text;
  try {
    text = await boundedText(response);
  } catch (error) {
    return { result: { verdict: 'refused', status, reason: thrownReason(error) }, again: true };
  }
  if (text === undefined) return { result: { verdict: 'refused', status, reason: 'too-large' }, again: false };
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return { result: { verdict: 'refused', status, reason: 'not-json' }, again: false };
  }
  const size = body?.resultSetSize;
  if (!Array.isArray(body?.results) || !Number.isSafeInteger(size) || size < 0) {
    return { result: { verdict: 'refused', status, reason: 'no-count' }, again: false };
  }
  const count = String(size);
  if (size === 0) return { result: { verdict: 'refused', status, count, reason: 'empty' }, again: false };
  return { result: { verdict: 'answered', status, count }, again: false };
}

/** Check one domain: up to `attempts` exchanges, a pause between them, a
 *  second only after a timeout, a network error, a 429 or a 5xx. */
export async function checkDomain(domain, { fetchImpl, attempts = ATTEMPTS, timeoutMs = TIMEOUT_MS, pauseMs = PAUSE_MS, sleep = defaultSleep }) {
  let outcome;
  let made = 0;
  while (made < attempts) {
    made += 1;
    outcome = await exchange(domain, fetchImpl, timeoutMs);
    if (!outcome.again || made === attempts) break;
    await sleep(pauseMs);
  }
  const { verdict, status, count, reason, redirectHost } = outcome.result;
  return {
    domain,
    verdict,
    attempts: String(made),
    ...(status === undefined ? {} : { status }),
    ...(count === undefined ? {} : { count }),
    ...(reason === undefined ? {} : { reason }),
    ...(redirectHost === undefined ? {} : { redirectHost }),
  };
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The whole check: every candidate domain of `rows`, `concurrency` at a time,
 * the results in the candidates' order. `bytes` are the directory file's
 * bytes, for its digests; `now` gives the run's times; `progress` is called
 * with each result as it comes.
 */
export async function liveCheck({ rows, bytes, fetchImpl, now = () => new Date(), concurrency = CONCURRENCY, progress = () => {}, ...options }) {
  const domains = candidates(rows);
  const startedAt = now().toISOString();
  const results = new Array(domains.length);
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < domains.length) {
      const i = next;
      next += 1;
      results[i] = await checkDomain(domains[i], { fetchImpl, ...options });
      done += 1;
      progress(results[i], done, domains.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, domains.length) }, worker));
  const endedAt = now().toISOString();
  const answered = results.filter(passes).length;
  return {
    form: FORM,
    script: SCRIPT,
    request: REQUEST,
    pass: PASS,
    directory: { ...digests(bytes), rows: String(rows.length), domains: String(domains.length) },
    startedAt,
    endedAt,
    summary: { answered: String(answered), refused: String(domains.length - answered) },
    results,
  };
}

/** `--name value` pairs; refuses anything else. */
export function parseArgs(argv) {
  const known = new Set(['--directory', '--log']);
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    const name = argv[i];
    const value = argv[i + 1];
    if (!known.has(name) || value === undefined || value.startsWith('--')) throw new Error(`inventory-live-check: usage: --directory <socrata.json> --log <log.json> (at ${JSON.stringify(name)})`);
    out[name.slice(2)] = value;
  }
  for (const name of known) if (!(name.slice(2) in out)) throw new Error(`inventory-live-check: ${name} is required`);
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (existsSync(args.log)) throw new Error(`inventory-live-check: ${args.log} exists; this check never overwrites a log. Move it away first.`);
  const bytes = readFileSync(args.directory);
  const rows = JSON.parse(bytes.toString('utf8'));
  const total = candidates(rows).length;
  console.log(`inventory-live-check: ${total} domains to check, ${CONCURRENCY} at a time.`);
  const log = await liveCheck({
    rows,
    bytes,
    fetchImpl: globalThis.fetch,
    progress: (result, done, of) => {
      const what = passes(result) ? `answered, count ${result.count}` : `refused (${result.reason})`;
      console.log(`inventory-live-check: ${done}/${of} ${result.domain}: ${what}`);
    },
  });
  mkdirSync(dirname(args.log), { recursive: true });
  const partial = `${args.log}.partial`;
  writeFileSync(partial, `${JSON.stringify(log, null, 2)}\n`);
  renameSync(partial, args.log);
  console.log(`inventory-live-check: ${log.summary.answered} answered, ${log.summary.refused} refused; log written to ${args.log}`);
  console.log(`inventory-live-check: done: ${log.results.length} of ${total} domains checked.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    await main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error('inventory-live-check: FAILED.');
    process.exit(1);
  }
}
