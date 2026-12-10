// Tests for inventory-portal-packs.mjs (S6a A2, hub issue 346), against
// stubs: the directory is the repository's copy, the live-check logs are
// written here, and nothing reaches a network.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { candidates, catalogUrl, digests, FORM as LOG_FORM, REQUEST, PASS } from './inventory-live-check.mjs';
import { aliasOf, applyReads, generateVersion, idOf, placeNames, rankingTable, readInputs, REPO, serialize, sourceIdOf, templateLines } from './inventory-portal-packs.mjs';
import { heldLines, inventoryProblems, readInputs as checkInputs } from './check-inventory.mjs';

const router = await import('@typedstandards/civic-typed-router');

const DIRECTORY_PATH = 'inventory/sources/socrata-portals.json';
const HELD_PATH = 'inventory/sources/nyc-record-server.json';
const DIRECTORY_BYTES = readFileSync(join(REPO, DIRECTORY_PATH));
const ROWS = JSON.parse(DIRECTORY_BYTES.toString('utf8'));
const DOMAINS = candidates(ROWS);
const WEBSITE_COMMIT = 'd040fb7161f45fb5b0dfe6459858cebc21fdc8d6';
const WEBSITE_BLOB = '719cf64d65ce5cdb719a769ba34b8e5ef2bd6e89';
const scratch = () => mkdtempSync(join(tmpdir(), 'portal-packs-'));
const rowOf = (domain) => ROWS.find((row) => row.id === domain);

/** A live-check log over the directory copy: every domain answers with its
 *  directory count (1 where that is 0), except those `refused` names;
 *  `counts` overrides a count. */
function stubLog({ refused = {}, counts = {} } = {}) {
  return {
    form: LOG_FORM,
    script: 'scripts/inventory-live-check.mjs',
    request: REQUEST,
    pass: PASS,
    directory: { ...digests(DIRECTORY_BYTES), rows: String(ROWS.length), domains: String(DOMAINS.length) },
    startedAt: '2026-12-09T15:00:00.000Z',
    endedAt: '2026-12-09T15:02:00.000Z',
    summary: { answered: String(DOMAINS.length - Object.keys(refused).length), refused: String(Object.keys(refused).length) },
    results: DOMAINS.map((domain) =>
      refused[domain]
        ? { domain, verdict: 'refused', attempts: '1', status: '301', reason: refused[domain] }
        : { domain, verdict: 'answered', attempts: '1', status: '200', count: counts[domain] ?? String(Math.max(1, rowOf(domain).dataset_count)) },
    ),
  };
}

/** The generator's inputs over `log` and `reads`, as the CLI reads them. */
function inputsWith(log, reads = {}) {
  const logBytes = Buffer.from(`${JSON.stringify(log, null, 2)}\n`);
  const given = checkInputs();
  return {
    inventory: given.inventory,
    directoryBytes: DIRECTORY_BYTES,
    logBytes,
    seed: {
      form: 'civic-inventory-version-seed/1',
      version: '2026-12-09.1',
      addedOn: '2026-12-09',
      entries: '100',
      note: 'A test version: the eight, the held server and portal packs.',
      directory: { path: DIRECTORY_PATH, file: 'data/portals/socrata.json', commit: WEBSITE_COMMIT, gitBlob: WEBSITE_BLOB },
      log: { path: 'inventory/sources/live-check.log.json', sha256: createHash('sha256').update(logBytes).digest('hex') },
      held: [HELD_PATH],
      reads,
    },
    held: [JSON.parse(readFileSync(join(REPO, HELD_PATH), 'utf8'))],
    capture: JSON.parse(readFileSync(join(REPO, 'packages/civic-typed-router/src/__fixtures__/socrata-tools.json'), 'utf8')),
    router,
  };
}
const generate = (log, reads) => generateVersion(inputsWith(log, reads));

test("the directory copy is the website's data/portals/socrata.json at d040fb7, blob 719cf64d: 364 rows, 217 United States domains marked active", () => {
  assert.equal(digests(DIRECTORY_BYTES).gitBlob, WEBSITE_BLOB);
  assert.equal(ROWS.length, 364);
  assert.equal(DOMAINS.length, 217);
});

test('A2-1: two rebuilds from the same directory, log and seed, in separate copies, are byte-equal, and so are their .sha256', () => {
  const log = stubLog({ refused: { 'data.bayareametro.gov': 'http-404' } });
  const first = generate(log);
  const second = generate(structuredClone(log));
  assert.equal(serialize(first.doc), serialize(second.doc));
  assert.equal(first.sha256, second.sha256);
  assert.equal(first.sha256, router.sha256Hex(router.canonicalJson(JSON.parse(serialize(first.doc)))));
});

test('A2-1: the command writes the same two files twice, in two directories', () => {
  const dir = scratch();
  const log = stubLog();
  const logPath = join(dir, 'live-check.log.json');
  const logText = `${JSON.stringify(log, null, 2)}\n`;
  writeFileSync(logPath, logText);
  const seed = { ...inputsWith(log).seed, log: { path: logPath, sha256: createHash('sha256').update(logText).digest('hex') } };
  const seedPath = join(dir, 'seed.json');
  writeFileSync(seedPath, JSON.stringify(seed));
  const outs = [join(dir, 'a'), join(dir, 'b')];
  for (const out of outs) {
    spawnSync('mkdir', ['-p', out]);
    const run = spawnSync(process.execPath, [join(REPO, 'scripts/inventory-portal-packs.mjs'), '--seed', seedPath, '--out', out, '--table', join(out, 'table.tsv')], { cwd: REPO, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /wrote the version 2026-12-09\.1: 100 entries, 91 portal packs; sha256 [0-9a-f]{64}\.\n$/);
  }
  for (const name of ['civic-inventory.json', 'civic-inventory.json.sha256', 'table.tsv']) {
    assert.equal(readFileSync(join(outs[0], name), 'utf8'), readFileSync(join(outs[1], name), 'utf8'), name);
  }
  const check = spawnSync(process.execPath, [join(REPO, 'scripts/inventory-portal-packs.mjs'), '--seed', seedPath, '--out', outs[0], '--check'], { cwd: REPO, encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr);
  writeFileSync(join(outs[1], 'civic-inventory.json.sha256'), `${'0'.repeat(64)}\n`);
  const drift = spawnSync(process.execPath, [join(REPO, 'scripts/inventory-portal-packs.mjs'), '--seed', seedPath, '--out', outs[1], '--check'], { cwd: REPO, encoding: 'utf8' });
  assert.equal(drift.status, 1);
  assert.match(drift.stderr, /civic-inventory\.json\.sha256 is not what the seed generates/);
});

test("A2-1: the cut ranks by the log's count, ties by domain; a decoy log with two counts swapped moves the two as predicted", () => {
  const ties = { 'data.auburnwa.gov': '31', 'data.richmondgov.com': '31', 'mi-treasury.data.socrata.com': '31', 'stateofalaska.data.socrata.com': '31' };
  const base = generate(stubLog({ counts: ties }));
  const order = base.ranking.filter((r) => r.rank !== '').map((r) => r.domain);
  const tied = order.filter((d) => Object.hasOwn(ties, d));
  assert.deepEqual(tied, ['data.auburnwa.gov', 'data.richmondgov.com', 'mi-treasury.data.socrata.com', 'stateofalaska.data.socrata.com'], 'ties in code-point order');
  assert.equal(order.indexOf('data.richmondgov.com'), order.indexOf('data.auburnwa.gov') + 1, 'adjacent');
  // Swap two counts: the second and the fifth portal trade places, and nothing else moves.
  const [second, fifth] = [order[1], order[4]];
  const log = stubLog({ counts: ties });
  const countOf = (d) => log.results.find((r) => r.domain === d).count;
  const swapped = stubLog({ counts: { ...ties, [second]: countOf(fifth), [fifth]: countOf(second) } });
  const moved = generate(swapped).ranking.filter((r) => r.rank !== '').map((r) => r.domain);
  const predicted = [...order];
  [predicted[1], predicted[4]] = [predicted[4], predicted[1]];
  assert.deepEqual(moved, predicted);
});

test('the cut: the eight, then the held server, then packs until a hundred; a portal that fails is skipped and the next is taken', () => {
  const all = generate(stubLog());
  const largest = all.taken[0];
  const refusedOne = generate(stubLog({ refused: { [largest]: 'redirect' } }));
  assert.equal(refusedOne.doc.entries.length, 100);
  assert.equal(refusedOne.taken.includes(largest), false, 'the refused portal is skipped');
  assert.deepEqual(refusedOne.taken, [...all.taken.slice(1), all.ranking.filter((r) => r.rank !== '')[91].domain], 'the next is taken');
  const kinds = all.doc.entries.map((e) => (e.provenance.from === 'portal-catalog' ? 'pack' : e.sourceId));
  assert.deepEqual(kinds.slice(0, 9), ['socrata', 'data-commons', 'boston-opencontext', 'nyc-charter', 'nyc-checkbook', 'nyc-record', 'nys-legislation', 'ckan-server', 'nyc-record-server']);
  assert.deepEqual(new Set(kinds.slice(9)), new Set(['pack']));
  assert.equal(all.taken.length, 91);
  assert.throws(() => generate(stubLog({ refused: Object.fromEntries(DOMAINS.slice(0, 130).map((d) => [d, 'http-404'])) })), /87 domains passed the live check; the version needs 91/);
});

test("every portal pack: the check's rules pass, a non-empty place.names, a country, a level, provenance from portal-catalog, a hash equal to packHash, and the held server's line", () => {
  const { doc, sha256 } = generate(stubLog());
  const given = checkInputs();
  const problems = inventoryProblems({ ...given, inventory: doc, sha256Text: `${sha256}\n`, changelog: `${given.changelog}- \`${doc.version}\`: a test version.\n`, router });
  assert.deepEqual(problems, []);
  assert.deepEqual(heldLines({ inventory: doc, router }).map((line) => line.split(':')[1].trim()), ['nyc_record_server (nyc-record-server)']);
  for (const pack of doc.entries.filter((e) => e.provenance.from === 'portal-catalog')) {
    assert.ok(pack.place.names.length > 0 && pack.place.names.every((n) => n.trim() !== ''), pack.alias);
    assert.equal(pack.place.country, 'US');
    assert.ok(['federal', 'state', 'local'].includes(pack.place.level), pack.alias);
    assert.equal(pack.provenance.from, 'portal-catalog');
    assert.equal(pack.hash, router.packHash(pack));
    assert.deepEqual(pack.filter, { portal: pack.place.portalDomain });
    assert.deepEqual(pack.api, { platform: 'socrata', host: pack.filter.portal });
    assert.equal(pack.generated.sourceUrl, catalogUrl(pack.filter.portal));
    assert.equal(pack.generated.refreshedOn, '2026-12-09');
  }
});

test("D1's condition: no routing line, prompt string or other hashed member carries a generated value; the count lives in generated alone", () => {
  // Counts no directory field holds, so a hit can only be the log's value.
  const counts = Object.fromEntries(DOMAINS.map((d, i) => [d, String(700001 + i * 7)]));
  const { doc } = generate(stubLog({ counts }));
  for (const pack of doc.entries.filter((e) => e.provenance.from === 'portal-catalog')) {
    // The hashed members less the hex digests (a hash or a pin may hold any digit run).
    const { generated, provenance, hash, basePins, ...lines } = pack;
    assert.ok(!JSON.stringify(lines).includes(generated.datasetCount), `${pack.alias}: ${generated.datasetCount}`);
    assert.ok(JSON.stringify(generated).includes(generated.datasetCount), 'a control: generated holds it');
  }
});

test('the template: its lines from the directory row only, and the place-name rule', () => {
  const nyc = rowOf('data.cityofnewyork.us');
  assert.deepEqual(templateLines(nyc), {
    displayName: 'NYC Open Data Portal',
    description: "Open data that City of New York publishes on its Socrata portal, NYC Open Data Portal (data.cityofnewyork.us): the portal's catalog of datasets, searched and queried with the portal fixed to data.cityofnewyork.us. Covers this one portal only.",
    freshness: "Live: every call queries data.cityofnewyork.us when it is made; each dataset updates on its publisher's schedule.",
    citation: 'the dataset ID on data.cityofnewyork.us (for NYC Open Data Portal)',
  });
  assert.deepEqual(placeNames(nyc), ['City of New York', 'New York', 'NYC']);
  assert.deepEqual(placeNames(rowOf('data.bayareametro.gov')), ['Metropolitan Transportation Commission', 'Bay Area Metro']);
  assert.deepEqual(placeNames({ owner_name: 'Open Data', name: 'Data Portal' }), ['Open Data'], 'none kept: the owner as given');
});

test("the names: over the directory's 217 domains every alias fits the router's pattern with no __, and alias, sourceId and id are each unique and held by no curated entry of the file", () => {
  const ALIAS = /^[A-Za-z_][A-Za-z0-9_-]{0,31}$/;
  const aliases = DOMAINS.map(aliasOf);
  for (const alias of aliases) {
    assert.match(alias, ALIAS);
    assert.ok(!alias.includes('__'), alias);
  }
  assert.equal(new Set(aliases).size, 217);
  assert.equal(new Set(DOMAINS.map(sourceIdOf)).size, 217);
  assert.equal(new Set(DOMAINS.map(idOf)).size, 217);
  // The file's curated entries: a portal pack the file may hold is one of these names.
  const file = checkInputs().inventory.entries.filter((e) => e.provenance.from !== 'portal-catalog');
  assert.ok(file.length >= 8, 'a control: the eight');
  for (const [member, of] of [['alias', aliasOf], ['sourceId', sourceIdOf], ['id', idOf]]) {
    const held = new Set(file.map((e) => e[member]));
    assert.deepEqual(DOMAINS.filter((d) => held.has(of(d))), [], member);
  }
  assert.equal(aliasOf('data.cityofnewyork.us'), 'data_cityofnewyork_us');
  assert.equal(sourceIdOf('data.cityofnewyork.us'), 'data-cityofnewyork-us');
  assert.equal(idOf('data.cityofnewyork.us'), 'data-cityofnewyork-us@https://data.cityofnewyork.us');
  const long = 'performance.princegeorgescountymd.gov';
  assert.equal(aliasOf(long), `performance_princegeorg_${createHash('sha256').update(long).digest('hex').slice(0, 8)}`);
  assert.equal(aliasOf('311.example.gov'), '_311_example_gov');
});

test("the reads: each recorded with who, when and the members it moved; a read naming a generated, identity or provenance member is refused; a read of a domain the cut did not take is refused", () => {
  const all = generate(stubLog());
  const domain = all.taken[0];
  const reads = {
    [domain]: [
      { by: 'an agent', readOn: '2026-12-09', set: { displayName: 'NYC Open Data', 'place.names': ['New York City', 'NYC'], 'place.level': 'local' } },
      { by: 'the owner', readOn: '2026-12-10', set: {} },
    ],
  };
  const read = generate(stubLog(), reads);
  const portalPack = (doc) => doc.entries.find((e) => e.provenance.from === 'portal-catalog' && e.filter.portal === domain);
  const pack = portalPack(read.doc);
  assert.deepEqual(pack.provenance.read, [
    { by: 'an agent', readOn: '2026-12-09', changed: ['displayName', 'place.names'] },
    { by: 'the owner', readOn: '2026-12-10', changed: [] },
  ]);
  assert.equal(pack.displayName, 'NYC Open Data');
  assert.notEqual(pack.hash, portalPack(all.doc).hash, 'a read that moves a routing line moves the hash');
  for (const path of ['generated.datasetCount', 'alias', 'id', 'filter.portal', 'provenance.by', 'hash', 'place.country']) {
    assert.throws(() => generate(stubLog(), { [domain]: [{ by: 'an agent', readOn: '2026-12-09', set: { [path]: 'x' } }] }), /a read sets displayName, /, path);
  }
  const untaken = all.ranking.find((r) => r.taken === '').domain;
  assert.throws(() => generate(stubLog(), { [untaken]: [{ by: 'an agent', readOn: '2026-12-09', set: {} }] }), new RegExp(`the seed reads ${untaken.replaceAll('.', '\\.')}, which the cut did not take`));
  assert.throws(() => applyReads({ displayName: 'x' }, [{ by: '', readOn: '2026-12-09' }], 'd'), /by is not a non-empty string/);
});

test("the generator refuses a directory copy, a log or a seed that is not the one named, and a log that does not cover every domain", () => {
  const given = inputsWith(stubLog());
  assert.throws(() => generateVersion({ ...given, directoryBytes: Buffer.concat([DIRECTORY_BYTES, Buffer.from(' ')]) }), /the directory copy's git blob hash is [0-9a-f]{40}; the seed names 719cf64d/);
  assert.throws(() => generateVersion({ ...given, logBytes: Buffer.concat([given.logBytes, Buffer.from(' ')]) }), /the log's SHA-256 is [0-9a-f]{64}; the seed names /);
  const short = stubLog();
  short.results.pop();
  assert.throws(() => generate(short), /the log's domains are not the directory's 217, in order/);
  assert.throws(() => generateVersion({ ...given, seed: { ...given.seed, version: '2026-12-09' } }), /the seed's version is not YYYY-MM-DD\.N/);
});

test('the table for the read: one line per domain, ranked first, then the refused by directory count', () => {
  const { ranking } = generate(stubLog({ refused: { 'data.bayareametro.gov': 'http-404' } }));
  const text = rankingTable(ranking);
  assert.ok(text.endsWith('\n'));
  const lines = text.slice(0, -1).split('\n');
  assert.equal(lines.length, 218);
  assert.equal(lines[0], 'rank\tdomain\tdirectoryCount\tlogCount\tverdict\ttaken');
  assert.equal(lines[1], '1\tdata.cityofnewyork.us\t2405\t2405\tanswered\ttaken');
  assert.equal(lines.at(-1), '\tdata.bayareametro.gov\t1993\t\trefused: http-404\t');
});

test('readInputs reads what a seed names, absolute paths included', () => {
  const dir = scratch();
  const log = stubLog();
  const logPath = join(dir, 'log.json');
  writeFileSync(logPath, JSON.stringify(log));
  const seed = { ...inputsWith(log).seed, log: { path: logPath, sha256: createHash('sha256').update(JSON.stringify(log)).digest('hex') } };
  const seedPath = join(dir, 'seed.json');
  writeFileSync(seedPath, JSON.stringify(seed));
  const read = readInputs(seedPath);
  assert.equal(read.logBytes.toString('utf8'), JSON.stringify(log));
  assert.equal(read.held[0].sourceId, 'nyc-record-server');
  assert.equal(read.capture.initialize.serverInfo.version, '0.9.2');
});
