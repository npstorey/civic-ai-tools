// What a publisher controls must never make a run red, and a finding that comes and
// goes must not be commented twice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NEUTRAL } from './lib.mjs';
import { main as versions } from './versions.mjs';
import { main as report } from './report.mjs';
import { addRelease, BOT, CORRECTION, entry, examplePackage, github, inventoryOf, page, registry, runReport, runVersions } from './testkit.mjs';

const MANIFEST = { path: 'package/package.json', text: '{}' };
const BIG = '999999999.999999999';
const line = (seen) => `<!-- source-checks-state ${JSON.stringify({ v: 1, seen })} -->`;
const issueWith = (seen) => ({ number: 5, title: 'Source checks', state: 'open', user: BOT, body: line(seen) });
const acceptThrough = (through, kind = 'hand') => JSON.stringify([{ finding: `${kind}|test_source`, through, reason: 'Read by hand.', date: '2027-01-01' }]);
const several = (count, options = {}) => JSON.stringify({
  entries: Array.from({ length: count }, (_, i) => JSON.parse(inventoryOf({ alias: `s${i}_`.padEnd(40, 'x'), displayName: `${i} `.padEnd(80, 'N'), ...options })).entries[1]),
});

/** Both scripts on one day; both must finish. */
async function run(pkg, { gh = github(), day = '2027-01-01', answers, ...options } = {}) {
  const now = `${day}T13:17:00Z`;
  const read = await runVersions(versions, { fetch: registry(pkg, answers).fetch, now, ...options });
  assert.equal(read.code, 0, read.stderr);
  const told = await runReport(report, { json: read.written, fetch: gh.fetch, now, accepted: options.accepted, inventory: options.inventory });
  assert.equal(told.code, 0, told.stderr);
  const mine = gh.issues.find((i) => i.user === BOT);
  return { sources: JSON.parse(read.written).sources, json: read.written, body: mine.body, seen: JSON.parse(mine.body.split('\n')[0].slice(25, -4)).seen, comments: gh.comments.map((c) => c.body) };
}

/** A source with every result at its limit. */
function worst() {
  const numbers = Array.from({ length: 20 }, (_, i) => `${BIG}.${999999980 + i}`);
  const notes = page(...numbers.map((version, i) => entry({ version, date: `2026-12-${i + 10}`, title: '\u4e00'.repeat(400), tags: 'Correction', old: '"\u4e00'.repeat(900) })));
  const pkg = examplePackage({ notes });
  for (const version of numbers) addRelease(pkg, version);
  pkg.record.versions['1.1.0'].dist.integrity = 'sha512-AAAA';
  for (const version of numbers) Object.assign(pkg.record.versions[version], { license: 'AGPL-3.0-or-later', engines: Object.fromEntries(['node', 'bun', 'deno', 'npm', 'pnpm', 'yarn'].map((n) => [n, '>=9999.9999.9999'])) });
  pkg.pinned.deprecated = 'old';
  pkg.record.versions['0.9.9'] = { ...pkg.pinned, version: '0.9.9' };
  return pkg;
}

test('every limit at once, for eight sources and a full saved list, and both jobs finish', async () => {
  const inventory = several(8);
  const aliases = JSON.parse(inventory).entries.map((e) => e.alias);
  const old = Object.fromEntries(aliases.flatMap((a) => Array.from({ length: 60 }, (_, i) => [`correction|${a}|${BIG}.9999999${10 + i}|20`, ['2026-12-01', 1]])));
  const gh = github({ issues: [issueWith(old)] });
  for (const day of ['2027-01-01', '2027-02-01']) {
    const { sources, json, body, seen, comments } = await run(worst(), { gh, day, inventory, site: several(8, { version: '0.9.9' }) });
    for (const s of sources) {
      assert.deepEqual([s.hand, s.corrections.length, s.runtime.changes.length, s.deprecated.length, s.licence.to], [false, 20, 6, 2, 'AGPL-3.0-or-later']);
    }
    assert.ok(Buffer.from(json).toString('base64').length <= 100_000);
    assert.ok(body.length <= 65_536 && comments.every((c) => c.length <= 65_536));
    assert.equal(Object.keys(seen).filter((id) => seen[id][0] === '2027-01-01').length, 8 * 24, 'every open finding is in the list');
    assert.ok(body.split('\n')[0].length <= 30_000, 'the whole list has a limit');
    assert.match(body, /more are not shown, for length|left out for length/);
  }
  assert.equal(gh.comments.length, 2);
});

test('more corrections than one report holds: the longest sources are by hand, and nothing is red', async () => {
  const inventory = several(30);
  const { sources, body } = await run(worst(), { inventory, site: several(30, { version: '0.9.9' }) });
  assert.ok(sources.some((s) => s.hand) && sources.some((s) => !s.hand));
  assert.ok(body.includes(NEUTRAL));
});

test('an amount or a name a publisher chooses gives by hand, not red', async () => {
  const changelog = (count) => {
    const all = Array.from({ length: count }, (_, i) => `1.1.${i}`);
    const pkg = examplePackage({ files: [MANIFEST, ...all.map((v) => ({ path: `package/changelog/x/${v}.md`, text: '## Fixed\n- x' }))] });
    for (const version of all) addRelease(pkg, version);
    return pkg;
  };
  const engines = (names) => {
    const pkg = examplePackage();
    pkg.newest.engines = { ...pkg.newest.engines, ...Object.fromEntries(names.map((n) => [n, '>=1'])) };
    return pkg;
  };
  const many = (count) => Array.from({ length: count }, (_, i) => `n${String(i).replace(/\d/g, (d) => 'abcdefghij'[d])}`);
  const elsewhere = examplePackage();
  elsewhere.newest.dist.tarball = 'https://registry.npmjs.org/-/other';
  const cases = {
    'eleven runtime names': [engines(many(11))],
    'thousands of runtime names': [engines(many(5_000))],
    'one name that is words': [engines(['pleaserunthis'.slice(0, 12)])],
    'a changelog with ten thousand releases': [changelog(10_001)],
    'a tarball address of another form': [elsewhere, { tarball: () => new Response('', { status: 403 }) }],
  };
  for (const [name, [pkg, answers]] of Object.entries(cases)) {
    const { sources, body } = await run(pkg, { answers });
    assert.equal(sources[0].hand, true, name);
    assert.doesNotMatch(body, /pleaserun|`n[a-j]+`/, name);
  }
  const accepted = await run(engines(many(5_000)), { accepted: acceptThrough('1.1.0') });
  assert.deepEqual([accepted.sources[0].hand, accepted.sources[0].runtime], [false, null]);
  const node = engines(many(3));
  node.newest.engines.node = '>=20';
  assert.deepEqual((await run(node, { accepted: acceptThrough('1.1.0') })).sources[0].runtime.changes, [{ name: 'node', from: '>=18', to: '>=20' }]);
});

test('a character that only one of the two jobs knows is cleaned again, not refused', async () => {
  const { written } = await runVersions(versions, { fetch: registry(examplePackage()).fetch });
  const gh = github();
  const told = await runReport(report, { json: written.replace('Wrong totals', 'Wrong \u{2FE0F} \u200Btotals'), fetch: gh.fetch });
  assert.equal(told.code, 0, told.stderr);
  assert.match(gh.issues[0].body, /Title: Wrong totals/);
});

test('a long accepted list is cut, not red', async () => {
  const all = Array.from({ length: 20 }, () => CORRECTION);
  const inventory = several(8);
  const accepted = JSON.stringify(JSON.parse(inventory).entries.flatMap(({ alias }) =>
    all.map((_, i) => ({ finding: `correction|${alias}|1.1.0|${i + 1}`, reason: 'x'.repeat(300), date: '2027-01-01' }))));
  const { body, comments } = await run(examplePackage({ notes: page(...all) }), { inventory, site: inventory, accepted });
  assert.match(body, /## Accepted: 160/);
  assert.match(body, /more are not shown/);
  assert.equal(comments.length, 0);
});

// ── a finding that comes and goes ───────────────────────────────────────────

const clear = () => examplePackage({ notes: page(entry()) });
const ID = 'correction|test_source|1.1.0|1';

test('a correction that flickers on alternate days gives one comment, and one reminder when open at day 30', async () => {
  const gh = github();
  for (let d = 1; d <= 29; d += 1) await run(d % 2 ? examplePackage() : clear(), { gh, day: `2027-01-${String(d).padStart(2, '0')}` });
  assert.equal(gh.comments.length, 1);
  const away = await run(clear(), { gh, day: '2027-02-05' });
  assert.equal(away.comments.length, 1, 'no reminder while it is away');
  assert.deepEqual(away.seen, { [ID]: ['2027-01-01', 0] });
  const back = await run(examplePackage(), { gh, day: '2027-02-06' });
  assert.equal(back.comments.length, 2);
  assert.match(back.body, /First seen 2027-01-01/);
  await run(clear(), { gh, day: '2027-02-07' });
  const again = await run(examplePackage(), { gh, day: '2027-02-08' });
  assert.equal(again.comments.length, 2);
  assert.deepEqual(again.seen, { [ID]: ['2027-01-01', 1] });
});

test('every other kind that flickers gives one comment too', async () => {
  const kinds = {
    maintainers: (p) => { p.record.maintainers = [{ name: 'x' }]; },
    licence: (p) => { p.newest.license = 'ISC'; },
    runtime: (p) => { p.newest.engines = { node: '>=20' }; },
    deprecated: (p) => { p.pinned.deprecated = 'old'; },
  };
  const fixes = () => examplePackage({ files: [MANIFEST, { path: 'package/changelog/x/1.1.0.md', text: '## Fixed\n- x' }] });
  for (const [name, change] of [...Object.entries(kinds), ['unmarked', null]]) {
    const gh = github();
    for (let d = 1; d <= 6; d += 1) {
      const pkg = d % 2 && !change ? fixes() : clear();
      if (d % 2) change?.(pkg);
      await run(pkg, { gh, day: `2027-01-0${d}` });
    }
    assert.equal(gh.comments.length, 1, name);
  }
});

test('an entry leaves the list when it can no longer apply: the pin moves, the month ends, a newer acceptance', async () => {
  const seen = Object.fromEntries([
    ID, 'correction|test_source|1.2.0|1', 'licence|test_source|1.1.0', 'runtime|test_source|1.2.0', 'deprecated|test_source|1.0.0',
    'deprecated|test_source|1.1.0', 'hand|test_source|1.0.0', 'hand|test_source|1.1.0', 'unmarked|test_source|2026-12', 'unmarked|test_source|2027-01',
  ].map((id) => [id, ['2026-12-30', 0]]));
  const pkg = () => addRelease(clear(), '1.2.0');
  const left = async (options) => Object.keys((await run(pkg(), { gh: github({ issues: [issueWith(seen)] }), ...options })).seen).sort();
  const before = ['correction|test_source|1.1.0|1', 'correction|test_source|1.2.0|1', 'deprecated|test_source|1.0.0', 'hand|test_source|1.0.0',
    'licence|test_source|1.1.0', 'runtime|test_source|1.2.0', 'unmarked|test_source|2027-01'];
  assert.deepEqual(await left(), before);
  const inventory = inventoryOf({ version: '1.1.0' });
  assert.deepEqual(await left({ inventory, site: inventory }), ['correction|test_source|1.2.0|1', 'deprecated|test_source|1.1.0',
    'hand|test_source|1.1.0', 'runtime|test_source|1.2.0', 'unmarked|test_source|2027-01']);
  assert.ok((await left({ inventory })).includes(ID), 'the website is still behind it');
  const accepted = await left({ accepted: acceptThrough('1.1.0') });
  assert.ok(accepted.includes('hand|test_source|1.1.0') && !accepted.includes('hand|test_source|1.0.0'));
  assert.ok((await left({ day: '2027-02-01' })).every((id) => !id.startsWith('unmarked')));
});

test('the list keeps at most 40 entries a source that are not open today, and the oldest go first', async () => {
  const seen = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`correction|test_source|1.0.${i + 1}|1`, [`2026-${i < 30 ? 11 : 12}-${String((i % 30) + 1).padStart(2, '0')}`, 0]]));
  const got = await run(examplePackage(), { gh: github({ issues: [issueWith(seen)] }) });
  assert.equal(Object.keys(got.seen).length, 41);
  assert.ok(ID in got.seen);
  assert.ok(!('correction|test_source|1.0.20|1' in got.seen) && 'correction|test_source|1.0.21|1' in got.seen);
});

test('an accepted finding stays in the list: when the acceptance lapses, also on alternate days, it is open with no second comment', async () => {
  const changes = {
    licence: (p) => { for (const m of Object.values(p.record.versions).slice(1)) m.license = 'ISC'; },
    runtime: (p) => { for (const m of Object.values(p.record.versions).slice(1)) m.engines = { node: '>=20' }; },
    deprecated: (p) => { p.pinned.deprecated = 'old'; },
  };
  for (const [kind, change] of Object.entries(changes)) {
    const gh = github();
    const accepted = acceptThrough('1.1.0', kind);
    for (let d = 1; d <= 8; d += 1) {
      const pkg = d % 2 ? clear() : addRelease(clear(), '1.2.0');
      change(pkg);
      const got = await run(pkg, { gh, accepted, day: `2027-01-0${d}` });
      assert.equal(got.comments.length, d === 1 ? 0 : 1, `${kind}, day ${d}`);
      assert.match(got.body, d % 2 ? /## Accepted: 1/ : /## Accepted: 0/);
    }
  }
});

test('a neutral finding that is away at day 30 or later is new when it returns, and not before', async () => {
  const hand = () => { const pkg = clear(); pkg.record.maintainers = [{ name: 'x' }]; return pkg; };
  const after = async (...days) => {
    const gh = github();
    let got;
    for (const [day, pkg] of days) got = await run(pkg, { gh, day });
    return [got.comments.length, ...got.seen['hand|test_source|1.0.0']];
  };
  const first = ['2027-01-01', hand()];
  assert.deepEqual(await after(first, ['2027-01-29', clear()], ['2027-01-30', hand()]), [1, '2027-01-01', 0], 'day 29');
  assert.deepEqual(await after(first, ['2027-01-31', clear()], ['2027-02-01', hand()]), [2, '2027-02-01', 0], 'away at day 30');
  assert.deepEqual(await after(first, ['2027-01-02', clear()], ['2027-01-03', hand()], ['2027-01-31', hand()]), [2, '2027-01-01', 1], 'a second time gets the reminder');
  assert.deepEqual(await after(first, ['2027-01-31', hand()], ['2027-02-01', clear()], ['2027-02-02', hand()]), [3, '2027-02-02', 0], 'after the reminder');
});

test('accepted by hand, then gone from the registry: one notice, also when it flickers', async () => {
  const gh = github();
  const accepted = acceptThrough('1.1.0');
  const gone = { record: () => new Response('{}', { status: 404 }) };
  await run(clear(), { gh, accepted });
  assert.equal(gh.comments.length, 0);
  const lost = await run(clear(), { gh, accepted, answers: gone, day: '2027-01-02' });
  assert.deepEqual([lost.sources[0].hand, lost.sources[0].held, lost.comments.length], [true, false, 1]);
  await run(clear(), { gh, accepted, day: '2027-01-03' });
  assert.equal((await run(clear(), { gh, accepted, answers: gone, day: '2027-01-04' })).comments.length, 1);
});

test('a short page of issues is not taken for the last one', async () => {
  const other = (number) => ({ number, title: 'x', state: 'open', body: 'x', user: { login: 'someone', type: 'User' } });
  const gh = github({ issues: [...Array.from({ length: 100 }, (_, i) => other(1000 + i)), issueWith({})] });
  const { fetch } = gh;
  gh.fetch = async (url, options) => {
    const answer = await fetch(url, options);
    return new URL(url).searchParams.get('page') === '1' ? new Response(JSON.stringify((await answer.json()).slice(0, 97))) : answer;
  };
  await run(examplePackage(), { gh });
  assert.equal(gh.issues.length, 101, 'no second issue');
});
