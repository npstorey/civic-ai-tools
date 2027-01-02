#!/usr/bin/env node
/**
 * versions.mjs: what the publisher of each pinned npm package has said since our pin.
 * The first of two jobs in .github/workflows/source-checks.yml. It reads outside
 * text and has no permission to write; report.mjs writes one issue and fetches no
 * outside text.
 *
 * WHAT IT READS. inventory/civic-inventory.json here and the same file in the
 * website's public repository; each package's record in the npm registry; and, from
 * the newest release's tarball, WHATS-CHANGED.md or changelog/<line>/<version>.md,
 * and package.json. The tarball's published hash is checked first, and it is read as
 * a stream in memory. Nothing is installed, unpacked to disk, imported or started.
 *
 * NEWEST is the highest version by semver precedence, not by date, among published
 * releases that are neither deprecated nor a prerelease. A prerelease is never
 * "newest" and its notes are never read. A pin that is itself a prerelease is
 * compared by the same precedence (1.0.0-beta.1 comes before 1.0.0).
 *
 * BASELINE. Corrections are looked for after the lower of the two pins (here and on
 * the website). The other signals compare the pin here with the newest release; a
 * missing, altered or deprecated pin is looked for at both.
 *
 * ALTERED PIN, and its limit. The registry's hash is compared with the one in the
 * entry's tools fixture when that fixture is for the same version. Otherwise the
 * registry's `gitHead`, which is the publisher's own statement, is compared with the
 * inventory's commit. Where there is neither (Census today), only presence is checked.
 *
 * BY HAND. Every reason a person should judge gives the same bytes: one boolean for
 * the source and nothing else about it, so its corrections, licence and newest
 * version are left out too. The reason is never in the report, the log or an error.
 * `--explain` prints reasons to stderr, and is refused in GitHub Actions.
 *
 * ACCEPTED BY HAND, in accepted.json, means a person has read everything up to
 * `through`. A reason that belongs to a release (words in notes or in a deprecation
 * message, an entry or a release that cannot be placed or read, a licence or a
 * requirement that cannot be shown) then counts only for a later release, and the
 * publisher, the maintainers, install scripts and the attestation are compared from
 * `through` on, or from the highest release below it. An entry with such a reason is
 * left out without a word; the other results come back. A reason that is a state (a
 * missing or altered pin, a wrong hash, no readable notes file, a redirect) stays:
 * the source is still by hand, but held until a newer release. With no newest version
 * to compare with `through`, it is never held.
 *
 * RED (exit 1) means only that the check could not finish: an address that did not
 * answer, or a file of ours that could not be read. What a package holds never does:
 * whatever a publisher controls, in name, form or amount, that the report cannot carry
 * gives a shorter quote or "by hand". The limits both jobs use stand in lib.mjs.
 *
 * Usage: node scripts/source-checks/versions.mjs [--out <file>] [--as-of <UTC time>] [--explain]
 * `--as-of 2026-11-20T13:17:00Z` hides releases published later, for a local replay.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createGunzip } from 'node:zlib';
import {
  ByHand, checkAccepted, CheckError, clean, compareBounds, compareVersions, heldBy, isBound, isDate, isLicence,
  isRuntimeName, isStable, lowerOf, MAX_ALL_CORRECTIONS, MAX_CORRECTIONS, MAX_UNMARKED, mentionsSecurity, packagesIn,
  QUOTE_MAX, readThrough, request, TITLE_MAX,
} from './lib.mjs';

const REGISTRY = 'registry.npmjs.org';
const SITE = 'https://github.com/npstorey/civic-ai-tools-website.git';
const SITE_FOLDER = 'src/lib/mcp/inventory/';
const MB = 1024 * 1024;
const MAX = { record: 20 * MB, tarball: 64 * MB, unpacked: 400 * MB, file: MB, kept: 8 * MB };
/** The report travels as a job output: base64, in one environment variable. */
const MAX_REPORT = 100_000;
const DAY = 86_400_000;

// ── the registry ────────────────────────────────────────────────────────────

async function fromRegistry(io, url, maxBytes) {
  const { status, bytes } = await request(io, url, { maxBytes });
  if (status >= 300 && status < 400) throw new ByHand('a redirect');
  if ([404, 410, 451].includes(status)) throw new ByHand('the registry no longer has it');
  if (status !== 200) throw new CheckError(`${REGISTRY}: HTTP ${status}`);
  if (bytes === null) throw new ByHand('over the size limit');
  return bytes;
}

async function getRecord(io, pkg) {
  const record = JSON.parse(await fromRegistry(io, `https://${REGISTRY}/${pkg.replace('/', '%2f')}`, MAX.record));
  if (typeof record?.versions !== 'object' || typeof record.time !== 'object') throw new ByHand('the record has no versions');
  return record;
}

// ── the tarball ─────────────────────────────────────────────────────────────

/** A path inside the archive without its first folder, lower case; refused when it leaves the archive. */
function safePath(path) {
  const parts = path.split('/');
  if (/^\/|^[a-z]:|[\\\0]/i.test(path) || parts.includes('..')) throw new ByHand('a path that leaves the archive');
  return parts.filter((p) => p !== '' && p !== '.').slice(1).join('/').toLowerCase();
}

/** The named files of a gzipped tar, as bytes. A link, a special file or a repeated named file is refused. */
async function readTar(gz, wanted) {
  const gunzip = createGunzip({ chunkSize: 256 * 1024 });
  gunzip.end(gz);
  const source = gunzip[Symbol.asyncIterator]();
  let buffer = Buffer.alloc(0);
  let total = 0;
  const more = async () => {
    const { value, done } = await source.next();
    if (done) return false;
    total += value.length;
    if (total > MAX.unpacked) throw new ByHand('the archive is over the size limit');
    buffer = value;
    return true;
  };
  const take = async (n, keep = true) => {
    const parts = [];
    for (let left = n; left > 0;) {
      if (buffer.length === 0 && !(await more())) throw new ByHand('the archive ends early');
      const part = buffer.subarray(0, left);
      buffer = buffer.subarray(part.length);
      left -= part.length;
      if (keep) parts.push(part);
    }
    return Buffer.concat(parts);
  };
  const upToNul = (text) => text.split('\0')[0];
  const field = (h, from, length) => upToNul(h.subarray(from, from + length).toString('utf8'));
  const files = new Map();
  let kept = 0;
  let next = {}; // what a pax or GNU header says of the entry after it
  try {
    for (;;) {
      const h = await take(512);
      if (h.every((b) => b === 0)) {
        do {
          if (buffer.some((b) => b !== 0)) throw new ByHand('data after the end of the archive');
        } while (await more());
        return files;
      }
      const sum = h.reduce((a, b, i) => a + (i >= 148 && i < 156 ? 32 : b), 0);
      const size = next.size === undefined ? parseInt(field(h, 124, 12).trim() || '0', 8) : Number(next.size);
      if (parseInt(field(h, 148, 8), 8) !== sum || !Number.isSafeInteger(size) || size < 0) throw new ByHand('a broken archive');
      const type = field(h, 156, 1) || '0';
      const pad = (512 - (size % 512)) % 512;
      if (['x', 'g', 'L', 'K'].includes(type)) {
        if (size > MAX.file) throw new ByHand('a header over the size limit');
        const body = (await take(size + pad)).subarray(0, size).toString('utf8');
        const pax = Object.fromEntries([...body.matchAll(/^\d+ (path|size)=(.*)$/gm)].map((m) => [m[1], m[2]]));
        if (type === 'g' && Object.keys(pax).length > 0) throw new ByHand('a header for every path');
        if (type === 'x') next = { ...next, ...pax };
        if (type === 'L') next.path = upToNul(body);
        continue;
      }
      if (type !== '0' && type !== '5') throw new ByHand('a link or a special file');
      const prefix = field(h, 257, 8) === 'ustar' ? field(h, 345, 155) : '';
      const key = safePath(next.path ?? (prefix ? `${prefix}/${field(h, 0, 100)}` : field(h, 0, 100)));
      next = {};
      if (!wanted(key)) {
        await take(size + pad, false);
        continue;
      }
      kept += size + 512; // the header counts, so the number of files has a limit too
      if (type !== '0' || files.has(key)) throw new ByHand('a repeated notes file');
      if (size > MAX.file || kept > MAX.kept) throw new ByHand('a notes file over the size limit');
      files.set(key, (await take(size + pad)).subarray(0, size));
    }
  } finally {
    gunzip.destroy();
  }
}

/** The newest release's notes and package.json as text, from a tarball whose published hash matches. */
async function getFiles(io, pkg, { version, dist }) {
  // The one address the registry gives a release, so that no request goes where a publisher says.
  if (dist?.tarball !== `https://${REGISTRY}/${pkg}/-/${pkg.split('/').at(-1)}-${version}.tgz`) {
    throw new ByHand('a tarball at another address');
  }
  const hash = String(dist?.integrity ?? '').split(/\s+/).filter((h) => h.startsWith('sha512-'));
  if (hash.length !== 1) throw new ByHand('no single published sha512 hash');
  const gz = await fromRegistry(io, dist.tarball, MAX.tarball);
  if (`sha512-${createHash('sha512').update(gz).digest('base64')}` !== hash[0]) throw new ByHand('a tarball with another hash');
  const files = await readTar(gz, (p) =>
    p === 'package.json' || p === 'whats-changed.md' || /^changelog\/[^/]+\/\d+\.\d+\.\d+\.md$/.test(p));
  const decoder = new TextDecoder('utf-8', { fatal: true });
  return new Map([...files].map(([path, bytes]) => [path, decoder.decode(bytes).replace(/\r\n?/g, '\n')]));
}

// ── the notes ───────────────────────────────────────────────────────────────

const sections = (text) => text.split(/^## /m).slice(1);

/** One entry of WHATS-CHANGED.md: its date, title and labelled fields. */
function readEntry(text) {
  const [heading, ...lines] = text.split('\n');
  const [, date, title] = heading.match(/^(\d{4}-\d\d-\d\d):\s*(.*)$/) ?? [null, null, heading];
  const fields = lines.join('\n').split(/^- \*\*/m).slice(1).map((f) => f.match(/^([^*\n]+):\*\*([\s\S]*)$/)).filter(Boolean);
  const field = (name) => fields.filter((f) => f[1].trim().toLowerCase() === name).map((f) => f[2].trim());
  const versionField = field('mcp version').join('\n').slice(0, 1_000); // short, so that no text can make the match slow
  const named = (versionField.match(/\[([^\]]*)\]/)?.[1] ?? versionField).match(/(?<![\w.-])\d+\.\d+\.\d+(?![\w+-]|\.\d)/g) ?? [];
  const version = new Set(named).size === 1 && isStable(named[0]) ? named[0] : null;
  return { text, date: isDate(date) ? date : null, title, tags: field('tags').join(), version, old: field('if you used the old numbers')[0] ?? null };
}

/** The corrections in WHATS-CHANGED.md after the baseline, oldest first. */
function readPage(page, { lower, newest, lowerTime, isRead, readTime }) {
  const entries = sections(page).map(readEntry);
  if (entries.length === 0) throw new ByHand('notes with no entries');
  const published = Date.parse(lowerTime);
  // The notes' dates are New York dates, so one day of slack against the registry's UTC time.
  const from = Number.isNaN(published) ? '' : new Date(published - DAY).toISOString().slice(0, 10);
  // An entry with no version was read when it is dated no later than the last release read by hand.
  const readDate = Number.isNaN(Date.parse(readTime)) ? '' : new Date(readTime).toISOString().slice(0, 10);
  const found = [];
  for (const e of entries.reverse()) {
    const version = e.version !== null && compareVersions(e.version, newest) <= 0 ? e.version : null;
    if (version !== null ? compareVersions(version, lower) <= 0 : e.date !== null && e.date < from) continue;
    const isCorrection = /\bcorrect/i.test(e.tags);
    const why = mentionsSecurity(e.text) ? 'notes that mention security'
      : !e.tags ? 'an entry with no tags'
        : isCorrection && version === null ? 'a correction that cannot be placed' : null;
    if (why !== null) {
      if (isRead(version ?? newest) || (version === null && e.date !== null && e.date <= readDate)) continue;
      throw new ByHand(why);
    }
    if (!isCorrection) continue;
    if (found.length === MAX_CORRECTIONS) throw new ByHand('more corrections than one report holds');
    const title = clean(e.title, TITLE_MAX);
    const n = found.filter((f) => f.version === version).length + 1;
    found.push({ version, n, date: e.date, quote: { title, paragraph: (e.old && clean(e.old, QUOTE_MAX - title.length)) || null } });
  }
  return found.sort((a, b) => compareVersions(a.version, b.version));
}

/** How many unread releases after the baseline list a fix, in a changelog that marks no
 *  corrections. A release a person has read by hand is not unread, whatever it holds. */
function readChangelog(files, versions, isRead) {
  let fixes = 0;
  const notes = new Map([...files].filter(([path]) => path.startsWith('changelog/')).map(([path, text]) => [path.split('/').at(-1), text]));
  for (const version of versions.filter((v) => !isRead(v))) {
    const text = notes.get(`${version}.md`);
    if (text === undefined || sections(text).length === 0) throw new ByHand('a release with no readable notes');
    if (mentionsSecurity(text)) throw new ByHand('notes that mention security');
    if (sections(text).some((s) => /^fixed\b[^\n]*\n[\s\S]*\S/i.test(s))) fixes += 1;
  }
  if (fixes > MAX_UNMARKED) throw new ByHand('more releases than one report holds');
  return fixes;
}

// ── one release against another ─────────────────────────────────────────────

const names = (list) => JSON.stringify((Array.isArray(list) ? list : []).map((m) => m?.name).sort());
const hasNewScript = (from, to) =>
  ['preinstall', 'install', 'postinstall'].some((k) => to.scripts?.[k] && to.scripts[k] !== from.scripts?.[k])
  || Boolean(to.hasInstallScript && !from.hasInstallScript);

/** The first release after the pin from which a value has been what it is in the newest. */
const sinceWhen = (releases, value) => {
  const last = JSON.stringify(value(releases.at(-1)) ?? null);
  const before = releases.findLastIndex((m) => JSON.stringify(value(m) ?? null) !== last);
  return releases[before + 1].version;
};

function licenceChange(releases, isRead) {
  const [from, to] = [releases[0], releases.at(-1)].map((m) => m.license);
  if (JSON.stringify(from) === JSON.stringify(to)) return null;
  const since = sinceWhen(releases, (m) => m.license);
  if (isLicence(from) && isLicence(to)) return { since, from, to };
  if (isRead(since)) return null;
  throw new ByHand('a licence that is not a known name');
}

function runtimeChange(releases, isRead) {
  const [from, to] = [releases[0], releases.at(-1)].map((m) => m.engines ?? {});
  const bound = (v) => (v === undefined || v === '*' || v === '' ? null : typeof v === 'string' ? v.replace(/^>= +/, '>=') : v);
  const check = (value) => {
    if (!isRead(sinceWhen(releases, value))) throw new ByHand('a requirement that cannot be compared');
  };
  // Every name that is not a known runtime, as one value: the names are never repeated.
  const others = (m) => Object.entries(m.engines ?? {}).filter(([name]) => !isRuntimeName(name)).sort(([a], [b]) => (a < b ? -1 : 1));
  if (JSON.stringify(others(releases[0])) !== JSON.stringify(others(releases.at(-1)))) check(others);
  const changes = [];
  for (const name of Object.keys(to).filter(isRuntimeName).sort()) {
    if (from[name] === to[name]) continue;
    const change = { name, from: bound(from[name]), to: bound(to[name]) };
    if ([change.from, change.to].some((v) => v !== null && !isBound(v))) {
      check((m) => m.engines?.[name]);
      continue;
    }
    if (change.to !== null && (change.from === null || compareBounds(change.to, change.from) > 0)) changes.push(change);
  }
  return changes.length > 0 ? { since: sinceWhen(releases, (m) => m.engines), changes } : null;
}

// ── one source ──────────────────────────────────────────────────────────────

async function checkSource(io, { source, site, accepted, asOf, pinnedHash }) {
  const reasons = [];
  /** Run one part; a reason to read by hand is kept, and the other parts still run. */
  const part = async (run) => {
    try {
      return await run();
    } catch (e) {
      if (e instanceof CheckError) throw e;
      reasons.push(e instanceof ByHand ? e.message : `could not be read (${e.message})`);
      return undefined;
    }
  };
  const { alias, version: pin } = source;
  const lower = lowerOf(pin, site?.version ?? null);
  const through = readThrough(accepted, alias);
  const isRead = (v) => through !== null && compareVersions(v, through) <= 0;
  let isNew = false; // a reason the acceptance cannot cover, though no newer release is "newest"
  const found = { newest: null, corrections: [], licence: null, runtime: null, deprecated: [], unmarked: null };

  const record = await part(() => getRecord(io, source.pkg));
  if (record) {
    await part(async () => {
      const release = (v) => (Object.hasOwn(record.versions, v) ? { ...record.versions[v], version: v } : undefined);
      const releases = Object.keys(record.versions).filter(isStable).sort(compareVersions).map(release)
        .filter((m) => asOf === undefined || Date.parse(record.time[m.version]) <= asOf);
      const newest = releases.findLast((m) => !m.deprecated)?.version ?? null;
      found.newest = newest;
      if (newest === null) reasons.push('no release to compare with');

      for (const p of [source, ...(site && site.version !== pin ? [site] : [])]) {
        const m = release(p.version);
        if (!m) {
          reasons.push('a pinned release is missing');
          continue;
        }
        const hash = pinnedHash(p.version);
        if (hash !== undefined ? m.dist?.integrity !== hash : m.gitHead && p.commit && m.gitHead !== p.commit) {
          reasons.push('a pinned release was altered');
        }
        if (m.deprecated) found.deprecated.push(p.version);
      }
      const pinned = release(pin);
      const after = releases.filter((m) => compareVersions(m.version, lower) > 0);
      if ([pinned, release(lower), ...after].some((m) => m && !isRead(m.version) && mentionsSecurity(String(m.deprecated ?? '')))) {
        reasons.push('a deprecation message mentions security');
        isNew = true;
      }

      const since = [pinned, ...releases.filter((m) => compareVersions(m.version, pin) > 0)];
      const from = since.findLast((m) => m === pinned || isRead(m.version)); // the last release a person has judged
      if (from && asOf === undefined && names(record.maintainers) !== names(from.maintainers)) reasons.push('a changed maintainer');
      if (from && newest !== null && compareVersions(newest, from.version) > 0) {
        const last = release(newest);
        if (last._npmUser?.name !== from._npmUser?.name) reasons.push('a changed publisher');
        if (names(last.maintainers) !== names(from.maintainers)) reasons.push('a changed maintainer');
        if (hasNewScript(from, last)) reasons.push('a new install script');
        if (from.dist?.attestations && !last.dist?.attestations) reasons.push('a lost publish attestation');
      }
      if (pinned && newest !== null && compareVersions(newest, pin) > 0) {
        const between = since.filter((m) => m === pinned || compareVersions(m.version, newest) <= 0);
        found.licence = await part(() => licenceChange(between, isRead));
        found.runtime = await part(() => runtimeChange(between, isRead));
      }

      if (newest !== null && compareVersions(newest, lower) > 0) {
        const files = await getFiles(io, source.pkg, release(newest));
        const manifest = JSON.parse(files.get('package.json'));
        if (!isRead(newest) && hasNewScript(from ?? {}, manifest)) reasons.push('a new install script in the tarball');
        const page = files.get('whats-changed.md');
        if (page !== undefined) {
          found.corrections = readPage(page, {
            lower, newest, lowerTime: record.time[lower], isRead, readTime: record.time[releases.findLast((m) => isRead(m.version))?.version],
          });
        } else if (files.size > 1) {
          found.unmarked = readChangelog(files, after.map((m) => m.version).filter((v) => compareVersions(v, newest) <= 0), isRead);
        } else throw new ByHand('no known notes file');
      }
    });
  }

  const base = { alias, pin, site: site?.version ?? null };
  if (reasons.length === 0) return { entry: { ...base, hand: false, ...found }, reasons };
  const held = !isNew && found.newest !== null && heldBy(accepted, 'hand', alias, found.newest) !== undefined;
  return { entry: { ...base, hand: true, held }, reasons };
}

// ── the website's pins ──────────────────────────────────────────────────────

/** The website's one inventory file, from an anonymous shallow clone with no checkout. */
function readSite() {
  const folder = mkdtempSync(join(tmpdir(), 'source-checks-'));
  const git = (...args) => {
    const run = spawnSync('git', ['-c', 'http.followRedirects=false', ...args], {
      cwd: folder,
      encoding: 'utf8',
      timeout: 180_000,
      maxBuffer: 32 * MB,
      env: {
        ...process.env,
        GIT_TERMINAL_PROMPT: '0',
        GIT_CONFIG_NOSYSTEM: '1',
        GIT_CONFIG_GLOBAL: devNull,
        GIT_ASKPASS: '',
        SSH_ASKPASS: '',
        GIT_ALLOW_PROTOCOL: 'https',
      },
    });
    if (run.status !== 0) throw new CheckError(`the website's repository could not be read (git ${args[0]})`);
    return run.stdout;
  };
  try {
    git('clone', '--quiet', '--depth', '1', '--no-tags', '--no-checkout', SITE, '.');
    return git('show', `HEAD:${siteFile(git('ls-tree', '--name-only', 'HEAD', SITE_FOLDER).split('\n'))}`);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
/** Its name holds its version, so it is found by form; any number but one is red. */
export function siteFile(paths) {
  const found = paths.filter((p) => p.startsWith(SITE_FOLDER) && /^civic-inventory\.[\w.-]+\.json$/.test(p.slice(SITE_FOLDER.length)));
  if (found.length !== 1) throw new CheckError(`the website has ${found.length} inventory files, and one is expected`);
  return found[0];
}

// ── the run ─────────────────────────────────────────────────────────────────

/** The report as JSON. When it is too long for a job output, quotes go, oldest first. With more
 *  corrections than the saved list can hold, or no quote left to drop, the source with the most
 *  corrections is by hand, and `explain` is told. Only our own number of sources can be too long. */
function encode(report, explain) {
  const count = (s) => s.corrections?.length ?? 0;
  const giveUp = () => {
    const most = Math.max(...report.sources.map(count));
    if (most === 0) throw new CheckError('the report is too long for the number of sources');
    const i = report.sources.findIndex((s) => count(s) === most);
    const { alias, pin, site } = report.sources[i];
    report.sources[i] = { alias, pin, site, hand: true, held: false };
    explain(alias, 'more corrections than one report holds');
  };
  while (report.sources.reduce((sum, s) => sum + count(s), 0) > MAX_ALL_CORRECTIONS) giveUp();
  const length = () => Math.ceil(Buffer.byteLength(JSON.stringify(report)) / 3) * 4;
  const quoted = report.sources.flatMap((s) => s.corrections ?? []).sort((a, b) => ((a.date ?? '') < (b.date ?? '') ? -1 : 1));
  while (length() > MAX_REPORT) {
    if (quoted.length > 0) quoted.shift().quote = null;
    else giveUp();
  }
  return JSON.stringify(report);
}

function options(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--explain') o.explain = true;
    else if (argv[i] === '--out' && argv[i + 1]) o.out = argv[i += 1];
    else if (argv[i] === '--as-of' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(argv[i + 1])) o.asOf = Date.parse(argv[i += 1]);
    else return null;
  }
  return Number.isNaN(o.asOf) ? null : o;
}

export async function main(argv, env, io) {
  const o = options(argv);
  if (!o) {
    io.stderr('usage: versions.mjs [--out <file>] [--as-of YYYY-MM-DDTHH:MM:SSZ] [--explain]\n');
    return 2;
  }
  if (o.explain && env.GITHUB_ACTIONS !== undefined) {
    io.stderr('--explain is for a local run only.\n');
    return 2;
  }
  try {
    const sources = packagesIn(io.readRepo('inventory/civic-inventory.json'), "this repository's inventory");
    const accepted = checkAccepted(io.readRepo('scripts/source-checks/accepted.json'));
    const onSite = packagesIn(await io.site(), "the website's inventory");
    const explain = (alias, reason) => o.explain && io.stderr(`${alias}: ${clean(reason)}\n`);
    const report = { schema: 'source-checks-report/1', readAt: io.now().toISOString().replace(/\.\d+Z$/, 'Z'), sources: [] };
    for (const source of sources) {
      const site = onSite.find((s) => s.alias === source.alias);
      if (site && site.pkg !== source.pkg) throw new CheckError("the website's inventory names another package for an entry");
      const meta = source.fixture ? JSON.parse(io.readRepo(source.fixture))._meta ?? {} : {};
      const pinnedHash = (version) => (meta.package === source.pkg && meta.version === version ? meta.integrity : undefined);
      const { entry, reasons } = await checkSource(io, { source, site, accepted, asOf: o.asOf, pinnedHash });
      report.sources.push(entry);
      for (const reason of new Set(reasons)) explain(source.alias, reason);
    }
    const json = encode(report, explain);
    if (o.out) io.writeFile(o.out, json);
    else io.stdout(`${json}\n`);
    io.stdout(`Read ${sources.length} sources.\n`);
    return 0;
  } catch (e) {
    io.stderr(`The check could not finish: ${e instanceof CheckError ? e.message : `an unexpected ${e.name}`}.\n`);
    return 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  process.exitCode = await main(process.argv.slice(2), process.env, {
    fetch,
    site: readSite,
    now: () => new Date(),
    sleep: (ms) => new Promise((done) => { setTimeout(done, ms); }),
    readRepo: (path) => readFileSync(join(root, path), 'utf8'),
    writeFile: (path, text) => writeFileSync(path, text),
    stdout: (s) => process.stdout.write(s),
    stderr: (s) => process.stderr.write(s),
  });
}
