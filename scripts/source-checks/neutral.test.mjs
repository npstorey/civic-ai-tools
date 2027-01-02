// Row 4: every case on the neutral list, through both scripts, must give the
// same public bytes: the report, both logs, the summary, the issue, the comment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NEUTRAL } from './lib.mjs';
import { main as versions } from './versions.mjs';
import { main as report } from './report.mjs';
import { CORRECTION, entry, examplePackage, github, integrityOf, inventoryOf, packTar, page, registry, runReport, runVersions } from './testkit.mjs';

const MANIFEST = { path: 'package/package.json', text: '{}' };
const NOTES = { path: 'package/WHATS-CHANGED.md', text: page(CORRECTION) };
const withNotes = (...entries) => () => ({ pkg: examplePackage({ notes: page(...entries) }) });
const withFiles = (...files) => () => ({ pkg: examplePackage({ files: [MANIFEST, ...files] }) });
const changed = (change) => () => {
  const pkg = examplePackage();
  change(pkg);
  return { pkg };
};
const answered = (answers) => () => ({ pkg: examplePackage(), answers });
const log = (front, body) => ({ path: 'package/changelog/1.1.x/1.1.0.md', text: `---\n${front}\n---\n${body}` });

const CASES = {
  'a changed publisher': changed((p) => { p.newest._npmUser.name = 'x'; }),
  'a changed maintainer': changed((p) => { p.newest.maintainers.push({ name: 'x' }); p.record.maintainers = p.newest.maintainers; }),
  'a maintainer changed with no release': changed((p) => { p.record.maintainers = [{ name: 'x' }]; }),
  'a maintainer changed in the newest release only': changed((p) => { p.newest.maintainers.push({ name: 'x' }); }),
  'a new install script': changed((p) => { p.newest.scripts.postinstall = 'node x.js'; }),
  'an install script only in the tarball': () => ({ pkg: examplePackage({ manifest: { scripts: { preinstall: 'x' } } }) }),
  'a lost publish attestation': changed((p) => { delete p.newest.dist.attestations; }),
  'a missing pinned release': changed((p) => { delete p.record.versions['1.0.0']; }),
  'a pinned release with another hash': changed((p) => { p.pinned.dist.integrity = 'sha512-BBBB'; }),
  'a pinned release with another commit': () => {
    const pkg = examplePackage();
    pkg.pinned.gitHead = 'b'.repeat(40);
    return { pkg, inventory: inventoryOf({ fixture: false }) };
  },
  'notes that mention security': withNotes(entry({ title: 'x', more: 'This is a security fix.' }), CORRECTION),
  'security in a title': withNotes(entry({ title: 'Security update', tags: 'Correction', old: 'x' })),
  'security in a deprecation message': changed((p) => { p.pinned.deprecated = 'vulnerability, please update'; }),
  'security: true in a changelog': withFiles(log('security: true', '## Fixed\n- x')),
  'security words in a changelog': withFiles(log('security: false', '## Fixed\n- GHSA-aaaa')),
  'a changelog without a file for the release': withFiles({ path: 'package/changelog/1.0.x/1.0.0.md', text: '## Fixed\n- x' }),
  'no known notes file': withFiles(),
  'notes with no entries': withNotes('Nothing here.'),
  'an entry with no tags': withNotes(entry({ tags: '' })),
  'a correction with no version': withNotes(entry({ tags: 'Correction', version: '' })),
  'a correction with no version, dated the day before the pin': withNotes(entry({ tags: 'Correction', version: '', date: '2026-11-30' })),
  'a correction with a version above the newest': withNotes(entry({ tags: 'Correction', version: '9.0.0' })),
  'too many corrections': withNotes(...Array(21).fill(CORRECTION)),
  'notes that are not UTF-8': withFiles({ path: NOTES.path, text: Buffer.from([0x23, 0xff, 0xfe]) }),
  'an oversized notes file': () => ({ pkg: examplePackage({ notes: page(CORRECTION) + 'x'.repeat(3_000_000) }) }),
  'a repeated notes file': withFiles(NOTES, NOTES),
  'a notes file repeated in another case': withFiles(NOTES, { ...NOTES, path: 'package/./whats-changed.md' }),
  'a linked notes file': withFiles({ path: NOTES.path, type: '2', link: '../../etc/passwd' }),
  'a path that leaves the archive': withFiles(NOTES, { path: 'package/../../x', text: 'x' }),
  'an absolute path': withFiles(NOTES, { path: '/etc/x', text: 'x' }),
  'a long-path header that leaves the archive': withFiles(NOTES, { path: 'PaxHeader', type: 'x', text: '27 path=package/../../evil\n' }, { path: 'package/x', text: 'x' }),
  'a broken archive': () => {
    const pkg = examplePackage();
    pkg.tarball = Buffer.from('not a tarball');
    pkg.newest.dist.integrity = integrityOf(pkg.tarball);
    return { pkg };
  },
  'a tarball with another hash': () => ({ pkg: { ...examplePackage(), tarball: packTar([MANIFEST, { ...NOTES, text: page(entry()) }]) } }),
  'a release with no published hash': changed((p) => { delete p.newest.dist.integrity; }),
  'a tarball on another host': changed((p) => { p.newest.dist.tarball = 'https://example.com/x.tgz'; }),
  'a tarball redirected to another host': answered({ tarball: () => new Response(null, { status: 302, headers: { location: 'https://example.com/' } }) }),
  'a record redirected to another host': answered({ record: () => new Response(null, { status: 301, headers: { location: 'https://example.com/' } }) }),
  'a package the registry no longer has': answered({ record: () => new Response('{}', { status: 404 }) }),
  'a tarball the registry no longer has': answered({ tarball: () => new Response('', { status: 404 }) }),
  'a record of another shape': answered({ record: () => new Response('{"versions":7}') }),
  'a requirement that cannot be compared': changed((p) => { p.newest.engines = { node: '^22 || ^24' }; }),
  'a requirement in words': changed((p) => { p.newest.engines = { node: '>=22 see www.example.com' }; }),
  'a requirement with a name of its own': changed((p) => { p.newest.engines = { node: '>=18', vscode: '>=1.2' }; }),
  'a tarball at another address of the registry': changed((p) => { p.newest.dist.tarball = 'https://registry.npmjs.org/-/x'; }),
  'a licence in words': changed((p) => { p.newest.license = 'SEE LICENSE IN www.example.com'; }),
};

/** The one reason each case must give, so that no case passes for another's reason. */
const REASONS = [
  [/publisher$/, /changed publisher/], [/maintainer/, /changed maintainer/], [/script only in/, /script in the tarball/],
  [/install script$/, /new install script\n/], [/attestation/, /attestation/], [/missing pinned/, /release is missing/],
  [/^a pinned release with/, /was altered/], [/deprecation/, /deprecation message mentions/], [/security/i, /notes that mention/],
  [/changelog without/, /no readable notes/], [/no known/, /no known notes/], [/no entries/, /no entries/], [/no tags/, /no tags/],
  [/^a correction with/, /cannot be placed/], [/too many/, /more corrections/], [/UTF-8/, /could not be read .*utf-8/i],
  [/oversized/, /over the size limit/], [/repeated/, /repeated notes file/], [/linked/, /a link/], [/leaves the archive|absolute/, /leaves the archive/],
  [/broken archive/, /could not be read .*header/], [/another hash/, /tarball with another hash/], [/no published hash/, /no single published/],
  [/tarball (?:on|at) another/, /another address/], [/redirected/, /redirect/], [/no longer has/, /no longer has/], [/another shape/, /no versions/],
  [/^a requirement/, /cannot be compared/], [/licence/, /not a known name/],
];

async function everything({ pkg, answers, inventory }, { accepted, issues } = {}) {
  const npm = registry(pkg, answers);
  const read = await runVersions(versions, { fetch: npm.fetch, accepted, inventory });
  assert.ok(read.written, 'the read job wrote a report');
  const gh = github({ issues });
  const told = await runReport(report, { json: read.written, fetch: gh.fetch, accepted, inventory });
  return {
    codes: [read.code, told.code], json: read.written, logs: [read.stdout, read.stderr, told.stdout, told.stderr],
    summary: told.summary, issue: gh.issues[0]?.body, comments: gh.comments.map((c) => c.body),
  };
}

for (const [name, make] of Object.entries(CASES)) {
  test(`row 4: ${name} gives the one neutral output`, async () => {
    const { pkg, answers, inventory } = make();
    const { stderr } = await runVersions(versions, { fetch: registry(pkg, answers).fetch, inventory, argv: ['--explain'] });
    assert.match(stderr, REASONS.find(([rx]) => rx.test(name))[1]);
    assert.equal(stderr.trim().split('\n').length, 1, `one reason only: ${stderr}`);
    const got = await everything(make());
    assert.deepEqual(got.codes, [0, 0], got.logs.join());
    assert.equal(got.json, '{"schema":"source-checks-report/1","readAt":"2027-01-01T13:17:00Z","sources":[{"alias":"test_source","pin":"1.0.0","site":"1.0.0","hand":true,"held":false}]}');
    assert.match(got.issue, /\| Test Source \| 1\.0\.0 \| 1\.0\.0 \| \u2014 \| \u2014 \|/);
    assert.equal(got.comments.length, 1);
    assert.ok(got.comments[0].includes(NEUTRAL) && got.summary.includes(NEUTRAL));
    assert.deepEqual(got, await everything(CASES['a changed publisher']()));
  });
}

test('row 4: with findings already in the saved list, every case still gives the same public bytes', async () => {
  const gh = github();
  const clear = await runVersions(versions, { fetch: registry(examplePackage()).fetch });
  await runReport(report, { json: clear.written, fetch: gh.fetch });
  const outputs = [];
  for (const make of Object.values(CASES)) outputs.push(await everything(make(), { issues: structuredClone(gh.issues) }));
  for (const got of outputs) assert.deepEqual(got, outputs[0]);
  assert.match(outputs[0].issue.split('\n')[0], /correction\|test_source\|1\.1\.0\|1/);
});

/** Reasons that are a state of the package, and not something one release did. */
const STATE = /no release$|release only|missing|another (?:hash|commit|host|shape)|no known|no entries|too many|UTF-8|oversized|repeated|linked|leaves|absolute|broken|no published hash|no longer has|another address/;
/** The ones with no newest version to compare with an acceptance. */
const NO_NEWEST = /^a record|^a package the registry/;

test('row 4: accepted, a reason that is a state is the same in every case, and one that belongs to a release is gone', async () => {
  const accepted = JSON.stringify([{ finding: 'hand|test_source', through: '1.1.0', reason: 'Read by hand.', date: '2027-01-01' }]);
  const held = [];
  for (const [name, make] of Object.entries(CASES)) {
    const got = await everything(make(), { accepted });
    assert.deepEqual(got.codes, [0, 0], name);
    assert.equal(got.comments.join().includes(NEUTRAL), NO_NEWEST.test(name), name);
    const { hand } = JSON.parse(got.json).sources[0];
    assert.equal(hand, STATE.test(name), name);
    if (hand && !NO_NEWEST.test(name)) held.push(got);
  }
  assert.ok(held.length > 15);
  for (const got of held) assert.deepEqual(got, held[0]);
  assert.deepEqual(held[0].comments, []);
  assert.match(held[0].issue, /\| \u2014 \| \u2014 \|/);
});
