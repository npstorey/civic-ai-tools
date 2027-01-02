// Accepting "by hand" means a person has read everything up to `through`; and a source
// that is by hand hides its other findings, and does not close them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NEUTRAL } from './lib.mjs';
import { main as versions } from './versions.mjs';
import { main as report } from './report.mjs';
import { addRelease, CORRECTION, entry, examplePackage, github, inventoryOf, page, registry, runReport, runVersions } from './testkit.mjs';

const MANIFEST = { path: 'package/package.json', text: '{}' };
const log = (version, body, flag = 'false') => ({ path: `package/changelog/x/${version}.md`, text: `---\nsecurity: ${flag}\n---\n## Fixed\n- ${body}\n` });
const acceptThrough = (through) => JSON.stringify([{ finding: 'hand|test_source', through, reason: 'Read by hand.', date: '2027-01-01' }]);
const fixed = entry({ version: '1.1.0', title: 'First', tags: 'Correction', old: 'a' });
const secret = entry({ version: '1.2.0', title: 'Hidden one', tags: 'Correction', old: 'A security matter.', date: '2026-12-22' });

/** One full run; the source as the report gives it, and what the issue has. */
async function run(pkg, { gh = github(), day = '2027-01-01', ...options } = {}) {
  const now = `${day}T13:17:00Z`;
  const read = await runVersions(versions, { fetch: registry(pkg).fetch, now, ...options });
  assert.equal(read.code, 0, read.stderr);
  const told = await runReport(report, { json: read.written, fetch: gh.fetch, now, accepted: options.accepted, inventory: options.inventory });
  assert.equal(told.code, 0, told.stderr);
  const { body } = gh.issues[0];
  const seen = JSON.parse(body.split('\n')[0].slice('<!-- source-checks-state '.length, -' -->'.length)).seen;
  return { source: JSON.parse(read.written).sources[0], body, seen, comments: gh.comments.map((c) => c.body) };
}

// ── an acceptance gives the other results back ──────────────────────────────

/** A source with a changelog: fixes in 1.1.0, words the check will not quote in 1.2.0, and a raised requirement. */
function changelogSource(next) {
  const logs = [log('1.1.0', 'a bug'), log('1.2.0', 'a vulnerability')];
  const pkg = addRelease(examplePackage({ files: [MANIFEST, logs[0]] }), '1.2.0', { files: [MANIFEST, ...logs] });
  pkg.newest.engines = { node: '>=20' };
  return next ? addRelease(pkg, '1.3.0', { files: [MANIFEST, ...logs, log('1.3.0', next)] }) : pkg;
}

test('a changelog source: accepted, its notices come back; a clean release adds its fixes; a security word reopens it', async () => {
  const gh = github();
  assert.equal((await run(changelogSource(), { gh })).source.hand, true);
  const accepted = acceptThrough('1.2.0');

  const back = await run(changelogSource(), { gh, accepted, day: '2027-01-02' });
  assert.equal(back.source.hand, false);
  assert.deepEqual(back.source.runtime, { since: '1.2.0', changes: [{ name: 'node', from: '>=18', to: '>=20' }] });
  assert.equal(back.source.unmarked, 0, 'every release up to the accepted one has been read');
  assert.deepEqual(Object.keys(back.seen), ['runtime|test_source|1.2.0']);
  assert.equal(back.comments.length, 2);
  assert.ok(!back.comments[1].includes(NEUTRAL));
  assert.doesNotMatch(back.body, /vulnerab|security/i);

  const clean = await run(changelogSource('another bug'), { gh, accepted, day: '2027-01-03' });
  assert.equal(clean.source.hand, false);
  assert.equal(clean.source.unmarked, 1, 'only the release after the accepted one is unread');
  assert.equal(clean.comments.length, 3);

  const again = await run(changelogSource('a security fix'), { gh, accepted, day: '2027-01-04' });
  assert.deepEqual([again.source.hand, again.source.held], [true, false]);
  assert.ok('hand|test_source|1.2.0' in again.seen);
  assert.equal(again.comments.length, 4);
});

test('a source with marked corrections: the same three, and the accepted security entry is never quoted or counted', async () => {
  const at = (...entries) => addRelease(addRelease(examplePackage(), '1.2.0'), '1.3.0', { notes: page(...entries, secret, fixed) });
  const accepted = acceptThrough('1.2.0');
  const two = addRelease(examplePackage(), '1.2.0', { notes: page(secret, fixed) });
  assert.equal((await run(two)).source.hand, true);

  const back = await run(two, { accepted });
  assert.equal(back.source.hand, false);
  assert.deepEqual(back.source.corrections.map((c) => [c.version, c.n]), [['1.1.0', 1]]);
  assert.match(back.body, /\| 1\.2\.0 \| 1 \|/);
  assert.doesNotMatch(back.body + back.comments, /Hidden one|security/i);

  const clean = await run(at(entry({ version: '1.3.0', tags: 'Correction', old: 'b' })), { accepted });
  assert.deepEqual(clean.source.corrections.map((c) => c.version), ['1.1.0', '1.3.0']);
  const again = await run(at(entry({ version: '1.3.0', title: 'Security' })), { accepted });
  assert.deepEqual([again.source.hand, again.source.held], [true, false]);
});

test('each reason that belongs to a release clears when accepted, stays clear at a clean release, and returns at a new one', async () => {
  const notes = (version, more) => (more ? page(more, CORRECTION) : page(entry({ version }), CORRECTION));
  const cases = {
    publisher: (m) => { m._npmUser = { name: `p${m.version}` }; },
    maintainer: (m, pkg) => { m.maintainers = [{ name: `p${m.version}` }]; pkg.record.maintainers = m.maintainers; },
    'install script': (m) => { m.scripts = { install: `run ${m.version}` }; },
    attestation: null,
    licence: (m) => { m.license = `SEE ${m.version}`; },
    requirement: (m) => { m.engines = { node: `^${m.version}` }; },
    'deprecation message': null,
    'no tags': (version) => entry({ version, tags: '' }),
    'no version': (version, date) => entry({ version: '', tags: 'Correction', date }),
  };
  const notesCase = (name) => name.startsWith('no ');
  for (const [name, change] of Object.entries(cases)) {
    if (!change) continue;
    const make = (last) => {
      const first = notesCase(name) ? change('1.1.0', '2026-12-20') : undefined;
      const pkg = examplePackage({ notes: notes('1.1.0', first) });
      if (!first) change(pkg.newest, pkg);
      if (last === undefined) return pkg;
      const older = first ? [first, CORRECTION] : [CORRECTION];
      const added = last === 'changed' && first ? change('1.2.0', '2026-12-25') : entry({ version: '1.2.0', date: '2026-12-25' });
      addRelease(pkg, '1.2.0', { notes: page(added, ...older) });
      if (last === 'changed' && !first) change(pkg.newest, pkg);
      return pkg;
    };
    const accepted = acceptThrough('1.1.0');
    assert.equal((await run(make())).source.hand, true, `${name}: by hand at first`);
    assert.equal((await run(make(), { accepted })).source.hand, false, `${name}: clear when accepted`);
    const same = (await run(make('same'), { accepted })).source;
    assert.equal(same.hand, false, `${name}: clear at a clean release`);
    assert.equal(same.corrections.length, 1, name);
    const again = (await run(make('changed'), { accepted })).source;
    assert.deepEqual([again.hand, again.held], [true, false], `${name}: back at a new one`);
  }
});

test('a lost attestation and a deprecation message are judged from the accepted release on', async () => {
  const lost = examplePackage();
  delete lost.newest.dist.attestations;
  assert.equal((await run(lost)).source.hand, true);
  assert.equal((await run(lost, { accepted: acceptThrough('1.1.0') })).source.hand, false);
  assert.equal((await run(addRelease(lost, '1.2.0'), { accepted: acceptThrough('1.1.0') })).source.hand, false);

  const old = examplePackage();
  old.pinned.deprecated = 'a vulnerability';
  assert.equal((await run(old)).source.hand, true);
  const back = await run(old, { accepted: acceptThrough('1.1.0') });
  assert.deepEqual(back.source.deprecated, ['1.0.0']);
  assert.match(back.comments[0], /pinned version 1\.0\.0 is marked deprecated/);
  addRelease(old, '1.2.0').newest.deprecated = 'a vulnerability';
  assert.deepEqual((await run(old, { accepted: acceptThrough('1.1.0') })).source.held, false);
});

test('an accepted version that was never published is placed by version order', async () => {
  const pkg = examplePackage();
  pkg.newest._npmUser.name = 'x';
  const next = addRelease(pkg, '1.2.0');
  for (const through of ['1.1.5', '9.0.0']) assert.equal((await run(next, { accepted: acceptThrough(through) })).source.hand, false, through);
  assert.equal((await run(next, { accepted: acceptThrough('1.0.5') })).source.hand, true);
});

test('an accepted requirement that cannot be shown is left out, and the others are still shown', async () => {
  const pkg = examplePackage();
  pkg.newest.engines = { node: '>=20', npm: 'see the readme' };
  const { source } = await run(pkg, { accepted: acceptThrough('1.1.0') });
  assert.deepEqual(source.runtime, { since: '1.1.0', changes: [{ name: 'node', from: '>=18', to: '>=20' }] });
});

test('a pin above the accepted version is compared from the pin, as with no acceptance', async () => {
  const pkg = addRelease(examplePackage(), '1.2.0');
  for (const m of [pkg.newest, pkg.record.versions['1.1.0']]) m._npmUser = { name: 'x' };
  const inventory = inventoryOf({ version: '1.1.0' });
  assert.equal((await run(pkg, { inventory, site: inventory, accepted: acceptThrough('1.0.0') })).source.hand, false);
});

test('a reason that is a state stays by hand after it is accepted, without a notice, until a newer release', async () => {
  const pkg = examplePackage();
  pkg.pinned.dist.integrity = 'sha512-BBBB';
  const accepted = acceptThrough('1.1.0');
  const held = await run(pkg, { accepted });
  assert.deepEqual([held.source.hand, held.source.held, held.comments.length], [true, true, 0]);
  assert.equal((await run(addRelease(pkg, '1.2.0'), { accepted })).source.held, false);
});

// ── hidden, not closed ──────────────────────────────────────────────────────

const byHand = () => {
  const pkg = examplePackage();
  pkg.newest._npmUser.name = 'x';
  return pkg;
};
const ID = 'correction|test_source|1.1.0|1';

test('corrections seen, then by hand, then clear: no second comment, and the first-seen date holds', async () => {
  const gh = github();
  assert.equal((await run(examplePackage(), { gh })).comments.length, 1);
  const hidden = await run(byHand(), { gh, day: '2027-01-02' });
  assert.deepEqual(hidden.seen, { 'hand|test_source|1.0.0': ['2027-01-02', 0], [ID]: ['2027-01-01', 0] });
  assert.equal(hidden.comments.length, 2);
  assert.match(hidden.body, /hidden, not closed/);
  assert.doesNotMatch(hidden.body.split('\n').slice(1).join('\n'), /correction in|Wrong totals/);
  const clear = await run(examplePackage(), { gh, day: '2027-01-10' });
  assert.equal(clear.comments.length, 2);
  assert.deepEqual(clear.seen[ID], ['2027-01-01', 0]);
  assert.match(clear.body, /First seen 2027-01-01/);
});

test('a hidden finding gets no reminder, and keeps its flag', async () => {
  const gh = github();
  await run(examplePackage(), { gh });
  await run(byHand(), { gh, day: '2027-01-20' });
  assert.equal((await run(byHand(), { gh, day: '2027-02-05' })).comments.length, 2, 'day 35 of the hidden one');
  const due = await run(examplePackage(), { gh, day: '2027-02-06' });
  assert.equal(due.comments.length, 3);
  assert.deepEqual(due.seen[ID], ['2027-01-01', 1]);
  assert.deepEqual((await run(byHand(), { gh, day: '2027-02-07' })).seen[ID], ['2027-01-01', 1]);
  assert.equal((await run(examplePackage(), { gh, day: '2027-02-08' })).comments.length, 3);
});

test('the hidden findings of an accepted source are kept too, and only that source is affected', async () => {
  const gh = github();
  await run(examplePackage(), { gh });
  const state = examplePackage({ notes: null });
  const held = await run(state, { gh, day: '2027-01-02', accepted: acceptThrough('1.1.0') });
  assert.deepEqual(held.seen, { [ID]: ['2027-01-01', 0] });
  const moved = inventoryOf({ alias: 'another_one' });
  assert.ok(!(ID in (await run(state, { gh, day: '2027-01-03', inventory: moved, site: moved })).seen));
});

test('by hand again after an acceptance: the list has the new name only, and it is a new finding', async () => {
  const gh = github();
  await run(byHand(), { gh });
  const next = addRelease(byHand(), '1.2.0');
  next.newest._npmUser = { name: 'y' };
  const again = await run(next, { gh, day: '2027-01-02', accepted: acceptThrough('1.1.0') });
  assert.deepEqual(again.seen, { 'hand|test_source|1.1.0': ['2027-01-02', 0] });
  assert.equal(again.comments.length, 2);
});
