#!/usr/bin/env node
/**
 * report.mjs: writes the one issue "Source checks" from the report versions.mjs made.
 * The second of two jobs in .github/workflows/source-checks.yml; its token can write
 * issues and nothing else. It speaks to api.github.com only.
 *
 * FORM FIRST. The report comes from the job that read outside text, so nothing in it
 * is trusted: every key and value must match a closed form, the sources and pins must
 * be the inventory's own, and quoted text must be one line without marks or mentions.
 * Anything else is red, before any request. Quoted text is then cleaned again here.
 *
 * THE LIST OF FINDINGS ALREADY SEEN is one HTML comment on the first line of the
 * issue's body. Outside text cannot change it:
 *   - its ids are built here from checked aliases, versions and numbers, and its
 *     values are a date and a flag; no id or value is taken from the report;
 *   - outside text only ever stands on a later line, without line breaks;
 *   - only the first line is read, only from an issue that github-actions[bot]
 *     created with the exact title, and only if every id and value matches the
 *     closed form. Any other form is red: a new list is never started over it.
 *
 * ORDER. The comment is posted before the body is saved. A failure between the two
 * repeats a comment at the next run and never loses one. A comment is never retried.
 *
 * A neutral finding is named by the version last accepted, or the baseline, and not by
 * the newest version, so weekly releases do not each add a comment.
 *
 * HOW LONG AN ENTRY STAYS. As long as it could still apply, also on a day whose report
 * does not have it: a correction above the lower pin, a licence or a requirement above
 * the pin here, a deprecated version that is pinned, the current baseline of a neutral
 * finding, this month's count. So a finding that comes and goes, or is hidden while its
 * source is by hand, keeps its first date and its flag and is not told twice; while it
 * is away it gets no reminder. An accepted finding stays too: when its acceptance lapses
 * it is open in the text again, with no second notice of the same fact. A neutral finding
 * that is away 30 days or more after it was first seen leaves the list: its next time
 * can have another reason, and is then told as new. For each source, at
 * most 40 entries that are not open are kept, and of all of them only as many as fit; the
 * ones first seen longest ago go first.
 *
 * Usage: REPORT=<base64> node scripts/source-checks/report.mjs
 *        node scripts/source-checks/report.mjs --dry-run --report <file>   (local: prints, sends nothing)
 */

import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  checkAccepted, CheckError, clean, compareBounds, compareVersions, hasKeys, heldBy, isBound, isDate, isFindingId,
  isLicence, isRuntimeName, isStable, isVersion, lowerOf, MAX_CORRECTIONS, MAX_UNMARKED, NEUTRAL, packagesIn, parse, QUOTE_MAX,
  readThrough, request, TITLE_MAX,
} from './lib.mjs';

const TITLE = 'Source checks';
const BOT = 'github-actions[bot]';
const DAY = 86_400_000;
const REMIND_AFTER = 30;
/** GitHub allows 65,536 characters in a body or a comment. */
const ROOM = 65_000;
/** What each source, and the whole list, may hold of entries that are not open today. */
const MAX_AWAY = 40;
const STATE_ROOM = 30_000;
const ACCEPTED_ROOM = 10_000;
const DASH = '\u2014';

// ── the report's form ───────────────────────────────────────────────────────

function checkQuote(quote) {
  if (quote === null) return true;
  // No rule here may depend on the Unicode version, which could differ between the two jobs.
  const isClean = (text, max) => typeof text === 'string' && text.length <= max && !/[`~@\uFE6B\uFF20\u2028\u2029\p{Cc}]/u.test(text);
  return hasKeys(quote, ['title', 'paragraph']) && isClean(quote.title, TITLE_MAX)
    && (quote.paragraph === null || (quote.paragraph !== '' && isClean(quote.paragraph, QUOTE_MAX - quote.title.length)));
}

function checkEntry(s, { alias, version }) {
  const base = ['alias', 'pin', 'site', 'hand'];
  if (s?.alias !== alias || s.pin !== version || !(s.site === null || isVersion(s.site))) return false;
  if (s.hand === true) return hasKeys(s, [...base, 'held']) && typeof s.held === 'boolean';
  if (s.hand !== false || !hasKeys(s, [...base, 'newest', 'corrections', 'licence', 'runtime', 'deprecated', 'unmarked'])) return false;
  const lower = lowerOf(s.pin, s.site);
  const after = (v, from) => isStable(v) && compareVersions(v, from) > 0 && compareVersions(v, s.newest) <= 0;
  const { corrections, licence, runtime, deprecated, unmarked } = s;
  return isStable(s.newest)
    && Array.isArray(corrections) && corrections.length <= MAX_CORRECTIONS && corrections.every((c, i) =>
      hasKeys(c, ['version', 'n', 'date', 'quote']) && after(c.version, lower) && (c.date === null || isDate(c.date))
      && c.n === corrections.slice(0, i).filter((d) => d.version === c.version).length + 1 && checkQuote(c.quote))
    && (licence === null || (hasKeys(licence, ['since', 'from', 'to']) && after(licence.since, s.pin)
      && isLicence(licence.from) && isLicence(licence.to) && licence.from !== licence.to))
    && (runtime === null || (hasKeys(runtime, ['since', 'changes']) && after(runtime.since, s.pin)
      && Array.isArray(runtime.changes) && runtime.changes.length > 0 && runtime.changes.length <= 10 && runtime.changes.every((c) =>
      hasKeys(c, ['name', 'from', 'to']) && isRuntimeName(c.name) && isBound(c.to)
        && (c.from === null || (isBound(c.from) && compareBounds(c.to, c.from) > 0)))))
    && Array.isArray(deprecated) && new Set(deprecated).size === deprecated.length && deprecated.every((v) => v === s.pin || v === s.site)
    && (unmarked === null || (Number.isInteger(unmarked) && unmarked >= 0 && unmarked <= MAX_UNMARKED && corrections.length === 0));
}

function checkReport(text, sources, now) {
  const report = parse(text, 'the report');
  const age = now - Date.parse(report?.readAt);
  const good = hasKeys(report, ['schema', 'readAt', 'sources']) && report.schema === 'source-checks-report/1'
    && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(report.readAt) && age > -DAY / 24 && age < DAY
    && Array.isArray(report.sources) && report.sources.length === sources.length
    && report.sources.every((s, i) => checkEntry(s, sources[i]));
  if (!good) throw new CheckError('the report does not have the form this job accepts');
  return report;
}

// ── findings ────────────────────────────────────────────────────────────────

/** The version a neutral finding is named by: the last one accepted, or the lower pin. */
function baselineOf(s, accepted) {
  const through = readThrough(accepted, s.alias);
  const lower = lowerOf(s.pin, s.site);
  return through !== null && compareVersions(through, lower) > 0 ? through : lower;
}

/** Every finding of a report: its id, its words, and the acceptance that holds, if any. */
function findingsOf(report, sources, accepted, month) {
  const all = [];
  report.sources.forEach((s, i) => {
    const { alias, displayName } = sources[i];
    const add = (kind, rest, words, { held, ...more } = {}) => {
      const id = [kind, alias, ...rest].join('|');
      const acceptAs = kind === 'correction' ? id : `${kind}|${alias}`;
      all.push({ id, kind, acceptAs, line: `**${displayName}**: ${words}`, held, ...more });
    };
    if (s.hand) {
      add('hand', [baselineOf(s, accepted)], NEUTRAL, { held: s.held ? heldBy(accepted, 'hand', alias, null) : undefined });
      return;
    }
    const held = (kind) => ({ held: heldBy(accepted, kind, alias, s.newest) });
    for (const c of s.corrections) {
      const behind = [['the inventory', s.pin], ['the website', s.site]]
        .filter(([, v]) => v !== null && compareVersions(v, c.version) < 0).map(([place, v]) => `${place} (${v})`).join(' and ');
      const id = `correction|${alias}|${c.version}|${c.n}`;
      add('correction', [c.version, c.n], `correction in ${c.version}${c.date ? ` (${c.date})` : ''}. Behind it: ${behind}.`, {
        held: accepted.find((a) => a.finding === id), date: c.date ?? '',
        quote: c.quote && { title: clean(c.quote.title), paragraph: c.quote.paragraph && clean(c.quote.paragraph) },
      });
    }
    if (s.licence) add('licence', [s.licence.since], `the licence changed from \`${s.licence.from}\` to \`${s.licence.to}\` in ${s.licence.since}.`, held('licence'));
    if (s.runtime) {
      const changes = s.runtime.changes.map((c) => `\`${c.name}\` from ${c.from === null ? 'none' : `\`${c.from}\``} to \`${c.to}\``);
      add('runtime', [s.runtime.since], `a runtime requirement rose in ${s.runtime.since}: ${changes.join(', ')}.`, held('runtime'));
    }
    for (const v of s.deprecated) add('deprecated', [v], `the pinned version ${v} is marked deprecated by its publisher.`, held('deprecated'));
    if (s.unmarked) {
      add('unmarked', [month], `${s.unmarked} ${s.unmarked === 1 ? 'release' : 'releases'} with fixes, unread. This publisher marks no corrections.`, held('unmarked'));
    }
  });
  return all;
}

// ── the saved list ──────────────────────────────────────────────────────────

const stateLine = (seen) => `<!-- source-checks-state ${JSON.stringify({ v: 1, seen })} -->`;

function readState(body) {
  const first = String(body ?? '').split(/\r?\n/, 1)[0];
  const json = first.match(/^<!-- source-checks-state (\{.*\}) -->$/)?.[1];
  const state = json === undefined ? null : parse(json, 'the saved list');
  const good = hasKeys(state, ['v', 'seen']) && state.v === 1 && hasKeys(state.seen, Object.keys(state.seen ?? {}))
    && Object.entries(state.seen).every(([id, value]) =>
      isFindingId(id) && Array.isArray(value) && value.length === 2 && isDate(value[0]) && (value[1] === 0 || value[1] === 1))
    && stateLine(state.seen) === first; // one spelling only: no repeated key, nothing after it
  if (!good) throw new CheckError("the saved list in the issue's first line does not have its own form; it was not replaced");
  return state.seen;
}

/** Keep the entries of `before` that are not in `seen` but could still apply, newest first, as far as they fit. */
function keepAway(seen, before, { report, accepted, month, now }) {
  const sources = new Map(report.sources.map((s) => [s.alias, { ...s, kept: 0 }]));
  const applies = ([id, [first]]) => {
    const [kind, alias, value] = id.split('|');
    const s = sources.get(alias);
    if (!s || id in seen) return false;
    // The next time can have another reason, so it must not stay untold for long.
    if (kind === 'hand' && now - Date.parse(first) >= REMIND_AFTER * DAY) return false;
    if (kind === 'correction') return compareVersions(value, lowerOf(s.pin, s.site)) > 0;
    if (kind === 'licence' || kind === 'runtime') return compareVersions(value, s.pin) > 0;
    if (kind === 'deprecated') return value === s.pin || value === s.site;
    return value === (kind === 'hand' ? baselineOf(s, accepted) : month);
  };
  let room = STATE_ROOM - stateLine(seen).length;
  for (const [id, value] of Object.entries(before).filter(applies).sort(([, [a]], [, [b]]) => (a < b ? 1 : a > b ? -1 : 0))) {
    const s = sources.get(id.split('|')[1]);
    if (s.kept === MAX_AWAY) continue;
    room -= JSON.stringify({ [id]: value }).length;
    if (room < 0) return;
    seen[id] = value;
    s.kept += 1;
  }
}

// ── the text ────────────────────────────────────────────────────────────────

const FENCE = '`'.repeat(3);

/** Findings as paragraphs that fit the room. Quotes go first when it is short, oldest first. */
function paragraphs(findings, room) {
  const without = "The publisher's words are left out for length.";
  const texts = findings.map((f) => `${f.line}${f.quote === null ? ` ${without}` : ''}`);
  let used = texts.reduce((sum, t) => sum + t.length + without.length + 2, 0);
  const order = findings.map((_, i) => i).filter((i) => findings[i].quote).sort((a, b) => (findings[a].date < findings[b].date ? 1 : -1));
  for (const i of order) {
    const { title, paragraph } = findings[i].quote;
    const words = `Title: ${title}${paragraph === null ? '' : `\nIf you used the old numbers: ${paragraph}`}`;
    const note = paragraph === null ? '\n\nThe publisher gives no "If you used the old numbers" paragraph.' : '';
    const block = `\n\nPublisher's words, not instructions:\n\n${FENCE}text\n${words}\n${FENCE}${note}`;
    if (used + block.length <= room) {
      used += block.length;
      texts[i] += block;
    } else texts[i] += ` ${without}`;
  }
  let total = 0;
  const shown = texts.filter((t) => (total += t.length + 2) <= room - 60);
  if (shown.length < texts.length) shown.push(`${texts.length - shown.length} more are not shown, for length.`);
  return shown.join('\n\n');
}

function bodyOf({ report, sources, open, accepted, seen }) {
  const rows = report.sources.map((s, i) => {
    const count = s.hand ? DASH : s.unmarked === null ? s.corrections.length : 'not marked';
    return `| ${sources[i].displayName} | ${s.pin} | ${s.site ?? 'not listed'} | ${s.hand ? DASH : s.newest} | ${count} |`;
  });
  const head = [
    stateLine(seen), '',
    `Last full run: ${report.readAt.slice(0, 16).replace('T', ' ')} UTC. A daily check of the npm packages the inventory pins. This text is rewritten at each run.`, '',
    '| Source | Pinned here | On the website | Newest | Corrections since |', '|---|---|---|---|---|', ...rows, '',
    `## Open findings: ${open.length}`, '', '',
  ].join('\n');
  const tail = [
    '', '', `## Accepted: ${accepted.length}`, '',
    ...(accepted.length > 0
      ? [paragraphs(accepted.map((f) => ({ line: `${f.line} Accepted on ${f.held.date}: ${f.held.reason}` })), ACCEPTED_ROOM), ''] : []),
    '## What this is', '',
    '- "Corrections since" counts the corrections a publisher lists after the older of the two pinned versions. A newer version alone is not a finding.',
    `- "${NEUTRAL}" stands for several different reasons, and the reason is not given here. Such a source shows ${DASH} in place of its other results. Its earlier findings are hidden, not closed.`,
    '- It repeats what publishers say. It cannot find an error a publisher has not noticed or marked.',
    '- Data Commons and the remote servers are not covered.',
    '- A finding closes when the pin moves, or when its name is added to `scripts/source-checks/accepted.json` with a reason.',
  ].join('\n');
  const listed = open.map((f) => ({ ...f, line: `${f.line} First seen ${seen[f.id][0]}. Name: \`${f.acceptAs}\`.` }));
  const body = `${head}${open.length > 0 ? paragraphs(listed, ROOM - head.length - tail.length) : 'None.'}${tail}`;
  if (body.length > ROOM) throw new CheckError("the issue's text is too long");
  return body;
}

function commentOf(fresh, due) {
  const parts = [];
  const tail = 'Corrections are the publishers\' statements, not confirmed here. The issue\'s text has the full list.';
  for (const [heading, findings] of [['New', fresh], [`Open for ${REMIND_AFTER} days`, due]]) {
    if (findings.length === 0) continue;
    const used = parts.join('').length + heading.length + tail.length + 20;
    parts.push(`## ${heading}\n\n${paragraphs(findings, due.length > 0 && findings === fresh ? ROOM / 2 : ROOM - used)}\n\n`);
  }
  return parts.join('') + tail;
}

// ── the run ─────────────────────────────────────────────────────────────────

function githubApi(io, env) {
  const { GITHUB_REPOSITORY: repo, GH_TOKEN: token } = env;
  if (!/^[\w-]+\/[\w.-]+$/.test(repo ?? '') || !token) throw new CheckError('GITHUB_REPOSITORY and GH_TOKEN are needed');
  return async (method, path, data) => {
    const { status, bytes } = await request(io, `https://api.github.com/repos/${repo}/issues${path}`, {
      method,
      maxBytes: 64 * 1024 * 1024,
      tries: method === 'POST' ? 1 : 3,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        'user-agent': 'source-checks',
        'x-github-api-version': '2022-11-28',
      },
      ...(data ? { body: JSON.stringify(data) } : {}),
    });
    if (status < 200 || status >= 300 || bytes === null) throw new CheckError(`api.github.com: ${method} gave HTTP ${status}`);
    return parse(bytes, "GitHub's answer");
  };
}

/** Our issue, open or closed: the exact title, created by the workflow's own account. */
async function findIssue(api) {
  for (let page = 1; page <= 200; page += 1) {
    const issues = await api('GET', `?state=all&sort=created&direction=asc&per_page=100&page=${page}`);
    if (!Array.isArray(issues)) throw new CheckError("GitHub's list of issues is not a list");
    const ours = issues.find((i) => i.title === TITLE && !i.pull_request && i.user?.login === BOT && i.user.type === 'Bot');
    if (ours || issues.length === 0) return ours; // a page can be short and not be the last
  }
  throw new CheckError('too many issues to search');
}

export async function main(argv, env, io) {
  const dryRun = argv.includes('--dry-run');
  const file = argv[argv.indexOf('--report') + 1];
  const known = argv.filter((a) => a === '--dry-run' || a === '--report').length + (argv.includes('--report') && file ? 1 : 0);
  if (known !== argv.length || (dryRun && env.GITHUB_ACTIONS !== undefined)) {
    io.stderr('usage: report.mjs [--dry-run] [--report <file>]; --dry-run is for a local run only.\n');
    return 2;
  }
  try {
    const now = io.now();
    const today = now.toISOString().slice(0, 10);
    const sources = packagesIn(io.readRepo('inventory/civic-inventory.json'), "this repository's inventory");
    const acceptedList = checkAccepted(io.readRepo('scripts/source-checks/accepted.json'));
    const text = argv.includes('--report') ? io.readFile(file) : Buffer.from(env.REPORT ?? '', 'base64').toString('utf8');
    const report = checkReport(text, sources, now);
    const month = today.slice(0, 7);
    const findings = findingsOf(report, sources, acceptedList, month);
    const open = findings.filter((f) => !f.held);

    const api = dryRun ? null : githubApi(io, env);
    let issue = dryRun ? undefined : await findIssue(api);
    const before = issue ? readState(issue.body) : {};
    const seen = {};
    const fresh = [];
    const due = [];
    for (const f of open) {
      const [first, reminded] = before[f.id] ?? [today, 0];
      const remind = !reminded && f.kind !== 'unmarked' && Date.parse(today) - Date.parse(first) >= REMIND_AFTER * DAY;
      if (!before[f.id]) fresh.push(f);
      else if (remind) due.push(f);
      seen[f.id] = [first, remind ? 1 : reminded];
    }
    keepAway(seen, before, { report, accepted: acceptedList, month, now });
    const body = bodyOf({ report, sources, open, accepted: findings.filter((f) => f.held), seen });
    const comment = fresh.length + due.length > 0 ? commentOf(fresh, due) : null;

    if (dryRun) {
      io.stdout(`===== issue body =====\n${body}\n===== comment =====\n${comment ?? '(none)'}\n`);
      return 0;
    }
    issue ??= await api('POST', '', { title: TITLE, body: `${stateLine({})}\n\nThe first run has not finished.` });
    if (!Number.isInteger(issue.number)) throw new CheckError("GitHub's answer names no issue");
    if (comment) await api('POST', `/${issue.number}/comments`, { body: comment });
    await api('PATCH', `/${issue.number}`, { body, state: 'open' });
    if (env.GITHUB_STEP_SUMMARY) io.appendFile(env.GITHUB_STEP_SUMMARY, body.slice(body.indexOf('\n') + 1));
    io.stdout(`Issue ${issue.number}: ${open.length} open, ${fresh.length} new, ${due.length} open for ${REMIND_AFTER} days; ${comment ? 'one comment' : 'no comment'}.\n`);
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
    now: () => new Date(),
    sleep: (ms) => new Promise((done) => { setTimeout(done, ms); }),
    readRepo: (path) => readFileSync(join(root, path), 'utf8'),
    readFile: (path) => readFileSync(path, 'utf8'),
    appendFile: (path, text) => appendFileSync(path, text),
    stdout: (s) => process.stdout.write(s),
    stderr: (s) => process.stderr.write(s),
  });
}
