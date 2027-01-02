// What both source-check scripts share: the closed forms that outside values
// must match, the cleaning of quoted text, and one bounded request.

/** The one public sentence for every reason that only a person should judge. */
export const NEUTRAL = 'Read this source by hand.';

/** The check could not finish: the run is red. */
export class CheckError extends Error {}

/** A source that a person must read. The message is for a local --explain only. */
export class ByHand extends Error {}

// ── closed forms ────────────────────────────────────────────────────────────

const N = '(?:0|[1-9]\\d{0,8})';
const S = `${N}\\.${N}\\.${N}`;
const P = `${S}(?:-[0-9A-Za-z]+(?:\\.[0-9A-Za-z]+)*)?`;
const A = '[a-z][a-z0-9_]{0,39}';
const whole = (source) => {
  const rx = new RegExp(`^(?:${source})$`);
  return (v) => typeof v === 'string' && rx.test(v);
};
const isAlias = whole(A);
/** A release version: three numbers, no prerelease. */
export const isStable = whole(S);
/** A version the inventory may pin: a prerelease is allowed. */
export const isVersion = whole(P);
export const isLicence = whole(
  'MIT|MIT-0|ISC|0BSD|Unlicense|Apache-2\\.0|BSD-[23]-Clause|MPL-2\\.0|[AL]?GPL-[23]\\.[01](?:-only|-or-later)?'
  + '|CC0-1\\.0|CC-BY(?:-NC)?(?:-SA|-ND)?-4\\.0|EUPL-1\\.2|BUSL-1\\.1|Elastic-2\\.0|UNLICENSED',
);
/** The runtimes whose requirement is shown. Any other name is the publisher's own word. */
export const isRuntimeName = whole('node|bun|deno|npm|pnpm|yarn');
export const isBound = whole('>=\\d{1,4}(?:\\.\\d{1,4}){0,2}');
export const isDate = (v) =>
  typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
/** The ids report.mjs builds; nothing else may stand in the saved list. */
export const isFindingId = whole(
  `correction\\|${A}\\|${S}\\|[1-9]\\d?|(?:licence|runtime)\\|${A}\\|${S}|(?:deprecated|hand)\\|${A}\\|${P}`
  + `|unmarked\\|${A}\\|\\d{4}-(?:0[1-9]|1[0-2])`,
);
export const hasKeys = (value, keys) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
  && JSON.stringify(Object.keys(value).sort()) === JSON.stringify([...keys].sort());

/** Semver precedence: numbers as numbers, and a prerelease before its release. */
export function compareVersions(a, b) {
  const [[coreA, preA], [coreB, preB]] = [a, b].map((v) => {
    const cut = v.indexOf('-');
    return cut < 0 ? [v, null] : [v.slice(0, cut), v.slice(cut + 1)];
  });
  const inOrder = (x, y) => {
    for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
      if (x[i] === undefined || y[i] === undefined) return x[i] === undefined ? -1 : 1;
      if (x[i] === y[i]) continue;
      const [nx, ny] = [x[i], y[i]].map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
      if (!Number.isNaN(nx) && !Number.isNaN(ny)) return nx < ny ? -1 : 1;
      if (Number.isNaN(nx) !== Number.isNaN(ny)) return Number.isNaN(nx) ? 1 : -1;
      return x[i] < y[i] ? -1 : 1;
    }
    return 0;
  };
  const core = inOrder(coreA.split('.'), coreB.split('.'));
  if (core !== 0 || preA === preB) return core;
  if (preA === null || preB === null) return preA === null ? 1 : -1;
  return inOrder(preA.split('.'), preB.split('.'));
}
export const lowerOf = (a, b) => (b !== null && compareVersions(b, a) < 0 ? b : a);
/** Compare two `>=x.y` bounds. */
export const compareBounds = (a, b) => {
  const full = (v) => [...v.slice(2).split('.'), '0', '0'].slice(0, 3).map(Number).join('.');
  return compareVersions(full(a), full(b));
};

// ── outside text ────────────────────────────────────────────────────────────

export const QUOTE_MAX = 600;
export const TITLE_MAX = 200;
export const MAX_CORRECTIONS = 20;
/** Of all sources together, so that the saved list fits the issue's text. */
export const MAX_ALL_CORRECTIONS = 200;
export const MAX_UNMARKED = 9_999;

/** Outside text as one plain line: no backtick, tilde, at sign, or character
 *  that is invisible or changes direction; cut between whole characters. */
export function clean(text, max = Infinity) {
  const line = text
    .replace(/[`~@\uFE6B\uFF20\p{Cf}\p{Co}\p{Cs}\p{Cn}\p{Default_Ignorable_Code_Point}]/gu, '')
    .replace(/\s+/g, ' ')
    .replace(/\p{Cc}/gu, '')
    .replace(/ +/g, ' ')
    .trim();
  if (line.length <= max) return line;
  let out = '';
  for (const { segment } of new Intl.Segmenter('en').segment(line.slice(0, max))) {
    if (out.length + segment.length > max - 1) break;
    out += segment;
  }
  return `${out.trimEnd()}\u2026`;
}

/** Does a text speak of security? "Social Security" and `security: false` do not count.
 *  Some civic words do ("heat vulnerability", "vulnerable residents"): a person reads
 *  those notes once, which costs less than a missed one. */
export function mentionsSecurity(text) {
  const rest = clean(text).replace(/social security/gi, '').replace(/security: ?false/gi, '');
  return /(?<!in)security|vulnerab|malicious|\bXSS\b|\b(?:sql|command|code|script|prompt)[ -]injection|CVE-\d|GHSA-|\bexploit(?:s|ed|able)?\b/i.test(rest);
}

// ── this repository's own files ─────────────────────────────────────────────

export const parse = (text, what) => {
  try {
    return JSON.parse(text);
  } catch {
    throw new CheckError(`${what} is not readable as JSON`);
  }
};

/** The npm packages an inventory pins, one per entry. */
export function packagesIn(text, what) {
  const entries = parse(text, what)?.entries;
  if (!Array.isArray(entries)) throw new CheckError(`${what} has no list of entries`);
  const found = [];
  for (const e of entries) {
    const packages = (e.hostings ?? []).filter((h) => h.kind === 'npm-package');
    if (packages.length === 0) continue;
    const [{ package: pkg, version, commit = null }] = packages;
    const good = packages.length === 1 && isAlias(e.alias) && isVersion(version)
      && /^[\p{L}\p{N} .,'()&-]{1,80}$/u.test(e.displayName) && /^(?:@[a-z0-9-]+\/)?[a-z0-9][a-z0-9._-]*$/.test(pkg);
    if (!good || found.some((f) => f.alias === e.alias)) throw new CheckError(`${what} has an npm package entry this check cannot read`);
    found.push({ alias: e.alias, displayName: e.displayName, pkg, version, commit, fixture: e.toolsRef?.fixture ?? null });
  }
  if (found.length === 0) throw new CheckError(`${what} lists no npm package`);
  return found;
}

/** accepted.json: the findings a person has accepted. A correction is named by
 *  its exact id. Any other kind is named `<kind>|<alias>` and holds while the
 *  newest release is not above `through`. */
export function checkAccepted(text) {
  const list = parse(text, 'accepted.json');
  const isKind = whole(`(?:licence|runtime|deprecated|hand|unmarked)\\|${A}`);
  const good = Array.isArray(list) && new Set(list.map((a) => a?.finding)).size === list.length && list.every((a) =>
    (hasKeys(a, ['finding', 'reason', 'date'])
      ? isFindingId(a.finding) && a.finding.startsWith('correction|')
      : hasKeys(a, ['finding', 'through', 'reason', 'date']) && isKind(a.finding) && isStable(a.through))
    && isDate(a.date) && typeof a.reason === 'string' && /^[\p{L}\p{N}][\p{L}\p{N} .,:;'"()/-]{2,299}$/u.test(a.reason));
  if (!good) throw new CheckError('accepted.json does not have the form its rules give');
  return list;
}
/** The version up to which a person has read a source by hand, or null. */
export const readThrough = (accepted, alias) => accepted.find((a) => a.finding === `hand|${alias}`)?.through ?? null;
/** The acceptance of `<kind>|<alias>` that still holds at this newest release. */
export const heldBy = (accepted, kind, alias, newest) =>
  accepted.find((a) => a.finding === `${kind}|${alias}` && (newest === null || compareVersions(newest, a.through) <= 0));

// ── one request ─────────────────────────────────────────────────────────────

/** One HTTPS request with a time limit and a size limit, no redirect followed.
 *  Reads are tried `tries` times on no answer, 408, 429 or 5xx, then the check
 *  cannot finish. `bytes` is null when the answer is over the limit. */
export async function request(io, url, { maxBytes, tries = 3, timeoutMs = 60_000, ...init }) {
  const { host } = new URL(url);
  let why = '';
  for (let attempt = 0; attempt < tries; attempt += 1) {
    if (attempt > 0) await io.sleep(2_000 * 4 ** (attempt - 1));
    try {
      const response = await io.fetch(url, { ...init, redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
      const { status } = response;
      if (status === 408 || status === 429 || status >= 500) {
        why = `HTTP ${status}`;
        continue;
      }
      const chunks = [];
      let size = 0;
      for await (const chunk of response.body ?? []) {
        size += chunk.length;
        if (size > maxBytes) return { status, bytes: null };
        chunks.push(chunk);
      }
      return { status, bytes: Buffer.concat(chunks) };
    } catch {
      why = 'no complete answer';
    }
  }
  throw new CheckError(`${host}: ${why}, after ${tries} ${tries === 1 ? 'try' : 'tries'}`);
}
