// Row 6, and the form check: what the report job does to the one issue.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { main as versions } from './versions.mjs';
import { main as report } from './report.mjs';
import { addRelease, BOT, CORRECTION, entry, examplePackage, github, inventoryOf, page, registry, REPO, runReport, runVersions } from './testkit.mjs';

const TITLE = 'Source checks';
const on = (day) => `${day}T13:17:00Z`;

/** One full run on a day, against the same stand-in for GitHub. */
async function run(gh, pkg, { day = '2027-01-01', accepted, inventory } = {}) {
  const now = on(day);
  const read = await runVersions(versions, { fetch: registry(pkg).fetch, now, accepted, inventory });
  assert.equal(read.code, 0, read.stderr);
  assert.ok(read.written, 'the read job wrote a report');
  return runReport(report, { json: read.written, fetch: gh.fetch, now, accepted, inventory });
}
const ok = (told) => assert.equal(told.code, 0, told.stderr);
const first = (body) => body.split('\n')[0];
const stateOf = (gh) => JSON.parse(first(gh.issues[0].body).replace(/^<!-- source-checks-state (.*) -->$/, '$1')).seen;
const changes = (gh) => gh.calls.filter((c) => c.method !== 'GET');

test('row 6: the first run opens the issue with one comment, and a second run adds none', async () => {
  const gh = github();
  ok(await run(gh, examplePackage()));
  assert.equal(gh.issues.length, 1);
  assert.equal(gh.issues[0].title, TITLE);
  assert.equal(gh.comments.length, 1);
  assert.deepEqual(stateOf(gh), { 'correction|test_source|1.1.0|1': ['2027-01-01', 0] });
  ok(await run(gh, examplePackage(), { day: '2027-01-02' }));
  assert.equal(gh.issues.length, 1);
  assert.equal(gh.comments.length, 1);
  assert.match(gh.issues[0].body, /Last full run: 2027-01-02 13:17 UTC/);
  assert.match(gh.issues[0].body, /First seen 2027-01-01/);
});

test('row 6: day 30 adds one comment, day 29 and day 31 none', async () => {
  const gh = github();
  const counts = [];
  for (const day of ['2027-01-01', '2027-01-30', '2027-01-31', '2027-02-01', '2027-04-01']) {
    ok(await run(gh, examplePackage(), { day }));
    counts.push(gh.comments.length);
  }
  assert.deepEqual(counts, [1, 1, 2, 2, 2]);
  assert.match(gh.comments[1].body, /Open for 30 days/);
});

test('one comment holds everything new, and a finding that is gone stays in the list but not in the text', async () => {
  const gh = github();
  const pkg = examplePackage();
  pkg.newest.license = 'Apache-2.0';
  ok(await run(gh, pkg));
  assert.equal(gh.comments.length, 1);
  assert.deepEqual(Object.keys(stateOf(gh)), ['correction|test_source|1.1.0|1', 'licence|test_source|1.1.0']);
  ok(await run(gh, examplePackage({ notes: page(entry()) }), { day: '2027-01-02' }));
  assert.deepEqual(Object.keys(stateOf(gh)), ['correction|test_source|1.1.0|1', 'licence|test_source|1.1.0']);
  assert.match(gh.issues[0].body, /## Open findings: 0\n\nNone\./);
  assert.equal(gh.comments.length, 1);
});

test('the neutral finding keeps one id while releases go by; unread fixes give one comment a month and no reminder', async () => {
  const gh = github();
  for (const [i, version] of ['1.2.0', '1.3.0'].entries()) {
    const pkg = examplePackage();
    pkg.newest._npmUser.name = 'x';
    addRelease(pkg, version);
    ok(await run(gh, pkg, { day: `2027-01-0${i + 1}` }));
  }
  assert.deepEqual(Object.keys(stateOf(gh)), ['hand|test_source|1.0.0']);
  assert.equal(gh.comments.length, 1);

  const census = github();
  const files = [{ path: 'package/package.json', text: '{}' }, { path: 'package/changelog/1.1.x/1.1.0.md', text: '## Fixed\n- x' }];
  const counts = [];
  for (const day of ['2027-01-01', '2027-01-31', '2027-02-01', '2027-02-28']) {
    ok(await run(census, examplePackage({ files }), { day }));
    counts.push(census.comments.length);
  }
  assert.deepEqual(counts, [1, 1, 2, 2]);
});

test('row 6: an accepted finding gives no notice, and is listed with its reason', async () => {
  const gh = github();
  const accepted = JSON.stringify([{ finding: 'correction|test_source|1.1.0|1', reason: 'Not in the tools used here.', date: '2027-01-01' }]);
  ok(await run(gh, examplePackage(), { accepted }));
  assert.equal(gh.comments.length, 0);
  assert.deepEqual(stateOf(gh), {});
  assert.match(gh.issues[0].body, /Not in the tools used here\./);
});

test('an acceptance with a version lapses at a newer release, and the neutral finding then has a new id', async () => {
  const accept = (kind) => JSON.stringify([{ finding: `${kind}|test_source`, through: '1.1.0', reason: 'Read by hand.', date: '2027-01-01' }]);
  for (const [kind, id, change] of [
    ['licence', 'licence|test_source|1.1.0', (m) => { m.license = 'ISC'; }],
    ['hand', 'hand|test_source|1.1.0', (m) => { m._npmUser = { name: `p${m.version}` }; }],
  ]) {
    const gh = github();
    const pkg = examplePackage({ notes: page(entry()) });
    change(pkg.newest);
    ok(await run(gh, pkg, { accepted: accept(kind) }));
    assert.equal(gh.comments.length, 0, kind);
    addRelease(pkg, '1.2.0');
    if (kind === 'hand') change(pkg.record.versions['1.2.0']);
    ok(await run(gh, pkg, { accepted: accept(kind), day: '2027-01-02' }));
    assert.equal(gh.comments.length, 1, kind);
    assert.deepEqual(Object.keys(stateOf(gh)), [id]);
  }
});

test('row 6: an impostor issue is ignored, and a closed one of ours on a later page is reopened', async () => {
  const other = { number: 1, title: TITLE, state: 'open', body: 'x', user: { login: 'someone', type: 'User' } };
  const near = { ...other, number: 2, title: `${TITLE} `, user: BOT };
  const pull = { ...other, number: 3, user: BOT, pull_request: {} };
  const gh = github({ issues: [other, near, pull, ...Array.from({ length: 150 }, (_, i) => ({ ...other, number: 10 + i }))] });
  ok(await run(gh, examplePackage()));
  const mine = gh.issues.at(-1);
  assert.equal(mine.user, BOT);
  assert.equal(other.body, 'x');
  mine.state = 'closed';
  ok(await run(gh, examplePackage(), { day: '2027-01-02' }));
  assert.equal(mine.state, 'open');
  assert.equal(gh.issues.length, 154);
  assert.equal(gh.comments.length, 1);
});

test('row 6: a saved list of any other form is refused, and nothing is written', async () => {
  const line = (seen) => `<!-- source-checks-state ${JSON.stringify({ v: 1, seen })} -->`;
  const bad = {
    'no list': 'Hello',
    'an empty body': null,
    'a list on the second line': `\n${line({})}`,
    'not JSON': '<!-- source-checks-state {v} -->',
    'an unknown kind': line({ 'other|test_source|1.0.0': ['2027-01-01', 0] }),
    'words in an id': line({ 'correction|test_source|1.0.0 @x|1': ['2027-01-01', 0] }),
    'a value that is not a date': line({ 'hand|test_source|1.0.0': ['soon', 0] }),
    'a flag that is not a flag': line({ 'hand|test_source|1.0.0': ['2027-01-01', 2] }),
    'an extra key': '<!-- source-checks-state {"v":1,"seen":{},"x":1} -->',
    'a repeated key': '<!-- source-checks-state {"v":1,"seen":{},"seen":{}} -->',
    'two comments on the line': `${line({})} ${line({})}`,
  };
  for (const [name, body] of Object.entries(bad)) {
    const gh = github({ issues: [{ number: 5, title: TITLE, state: 'open', user: BOT, body }] });
    const told = await run(gh, examplePackage());
    assert.equal(told.code, 1, name);
    assert.deepEqual(changes(gh), [], name);
  }
  const gh = github({ issues: [{ number: 5, title: TITLE, state: 'open', user: BOT, body: `${line({})}\r\nedited on the site` }] });
  ok(await run(gh, examplePackage()));
});

test('outside text cannot write the saved list: through a title, a paragraph, a licence or a version', async () => {
  const forged = '<!-- source-checks-state {"v":1,"seen":{"correction|test_source|1.1.0|1":["2020-01-01",1]}} -->';
  const hidden = [`\n${forged}`, `\r${forged}`, `\u2028${forged}`, `\u0000${forged}`];
  const packages = hidden.flatMap((f) => [
    examplePackage({ notes: page(entry({ title: f.replace(/[\r\n]/, ''), tags: 'Correction', old: 'x' })) }),
    examplePackage({ notes: page(entry({ title: 'x', tags: 'Correction', old: f })) }),
    examplePackage({ notes: page(entry({ title: 'x', tags: 'Correction', version: `1.1.0${f}` })) }),
  ]);
  const licence = examplePackage({ notes: page(entry()) });
  licence.newest.license = forged;
  const version = examplePackage({ notes: page(entry()) });
  version.record.versions[forged] = { ...version.newest, version: forged };
  for (const pkg of [...packages, licence, version]) {
    const gh = github();
    ok(await run(gh, pkg));
    const body = gh.issues[0].body;
    assert.equal(body.split('\n').filter((l) => l.startsWith('<!-- source-checks-state')).length, 1);
    assert.ok(!Object.values(stateOf(gh)).some(([date]) => date !== '2027-01-01'));
    const count = gh.comments.length;
    ok(await run(gh, pkg, { day: '2027-01-02' }));
    assert.equal(gh.comments.length, count);
  }
});

test('a failure between the comment and the body repeats the comment; it is never lost', async () => {
  const gh = github();
  let broken = true;
  const flaky = github({ failOn: (method) => broken && method === 'PATCH' });
  ok(await run(gh, examplePackage()));
  const told = await run(flaky, examplePackage());
  assert.equal(told.code, 1);
  assert.equal(flaky.comments.length, 1);
  broken = false;
  ok(await run(flaky, examplePackage(), { day: '2027-01-02' }));
  assert.equal(flaky.comments.length, 2);
  assert.equal(flaky.issues.length, 1);
});

test('a GitHub failure is red, and a write is never sent twice', async () => {
  for (const method of ['GET', 'POST']) {
    const gh = github({ failOn: (m) => m === method });
    assert.equal((await run(gh, examplePackage())).code, 1);
    assert.equal(gh.calls.filter((c) => c.method === 'POST').length, method === 'POST' ? 1 : 0);
  }
});

test('the token goes to GitHub only, and the log and summary name no reason', async () => {
  const gh = github();
  const told = await run(gh, examplePackage());
  for (const c of gh.calls) {
    assert.ok(c.url.startsWith(`https://api.github.com/repos/${REPO}/issues`));
    assert.equal(c.headers.authorization, 'Bearer test');
  }
  assert.doesNotMatch(told.stdout, /Wrong totals|::/);
  assert.match(told.summary, /Wrong totals/);
  assert.doesNotMatch(told.summary, /source-checks-state/);
});

test("the report's form is closed: any other shape is refused and nothing is sent", async () => {
  const pkg = examplePackage();
  pkg.newest.license = 'ISC';
  pkg.newest.engines = { node: '>=20' };
  const { written } = await runVersions(versions, { fetch: registry(pkg).fetch });
  const edits = {
    'another schema': (r) => { r.schema = 'x'; },
    'an extra key': (r) => { r.note = 'x'; },
    'a source missing': (r) => { r.sources = []; },
    'another alias': (r) => { r.sources[0].alias = 'x_y'; },
    'another pin': (r) => { r.sources[0].pin = '1.0.1'; },
    'a site version in words': (r) => { r.sources[0].site = 'x'; },
    'an extra key in a source': (r) => { r.sources[0].reason = 'x'; },
    'a neutral source with more': (r) => { r.sources[0].hand = true; },
    'a newest in words': (r) => { r.sources[0].newest = '1.1.0 @x'; },
    'a correction before the pin': (r) => { r.sources[0].corrections[0].version = '0.9.0'; },
    'a wrong number': (r) => { r.sources[0].corrections[0].n = 2; },
    'a date in words': (r) => { r.sources[0].corrections[0].date = 'x'; },
    'a mention in a title': (r) => { r.sources[0].corrections[0].quote.title = '@x'; },
    'a line break in a paragraph': (r) => { r.sources[0].corrections[0].quote.paragraph = 'a\nb'; },
    'a long paragraph': (r) => { r.sources[0].corrections[0].quote.paragraph = 'x'.repeat(601); },
    'a licence in words': (r) => { r.sources[0].licence.to = 'see x'; },
    'a requirement in words': (r) => { r.sources[0].runtime.changes[0].to = '>=x'; },
    'a deprecated version that is not a pin': (r) => { r.sources[0].deprecated = ['1.1.0']; },
    'a time long ago': (r) => { r.readAt = '2026-12-01T00:00:00Z'; },
  };
  const send = async (json, env) => {
    const gh = github();
    return { told: await runReport(report, { json, fetch: gh.fetch, env }), gh };
  };
  ok((await send(written)).told);
  for (const [name, edit] of Object.entries(edits)) {
    const r = JSON.parse(written);
    edit(r);
    const { told, gh } = await send(JSON.stringify(r));
    assert.equal(told.code, 1, name);
    assert.deepEqual(gh.calls, [], name);
    assert.doesNotMatch(told.stderr, /@x/, name);
  }
  assert.equal((await send('')).told.code, 1);
  assert.equal((await send('{')).told.code, 1);
  assert.equal((await send(written, { GITHUB_REPOSITORY: 'a/b/../c' })).told.code, 1);
});

test('--dry-run prints the body and the comment, needs no token, sends nothing, and is for a local run', async () => {
  const { written } = await runVersions(versions, { fetch: registry(examplePackage()).fetch });
  const fetch = () => { throw new Error('sent'); };
  const local = await runReport(report, { json: written, fetch, argv: ['--dry-run'], env: { GITHUB_ACTIONS: undefined, GH_TOKEN: undefined } });
  ok(local);
  assert.match(local.stdout, /Wrong totals/);
  assert.equal((await runReport(report, { json: written, fetch, argv: ['--dry-run'] })).code, 2);
});

test('a display name or an alias with other characters is red before anything is sent', async () => {
  for (const change of [{ displayName: 'x @y' }, { alias: 'a|b' }, { version: 'latest' }]) {
    const inventory = inventoryOf(change);
    const gh = github();
    assert.equal((await runVersions(versions, { fetch: registry(examplePackage()).fetch, inventory, site: inventory })).code, 1);
    assert.equal((await runReport(report, { json: '{}', fetch: gh.fetch, inventory })).code, 1);
    assert.deepEqual(gh.calls, []);
  }
});
