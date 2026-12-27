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

import { byCodePoint, candidates, catalogUrl, digests, FORM as LOG_FORM, passes, REQUEST, PASS } from './inventory-live-check.mjs';
import {
  aliasOf,
  applyReads,
  COUNTRIES,
  excluded,
  generateVersion,
  idOf,
  ownerPhrase,
  placeLine,
  placeNames,
  rankingTable,
  readInputs,
  readsRequired,
  REPO,
  serialize,
  sourceIdOf,
  STATE_WORDS,
  templateLines,
  templatePack,
} from './inventory-portal-packs.mjs';
import { heldLines, inventoryProblems, readInputs as checkInputs } from './check-inventory.mjs';

const router = await import('@typedstandards/civic-typed-router');

const DIRECTORY_PATH = 'inventory/sources/socrata-portals.json';
const HELD_PATH = 'inventory/sources/nyc-record-server.json';
const DIRECTORY_BYTES = readFileSync(join(REPO, DIRECTORY_PATH));
const ROWS = JSON.parse(DIRECTORY_BYTES.toString('utf8'));
const DOMAINS = candidates(ROWS);
/** The committed live check's log: a second statement of the directory's rows and domains. */
const LOG = JSON.parse(readFileSync(join(REPO, 'inventory/sources/live-check.log.json'), 'utf8'));
const readJson = (path) => JSON.parse(readFileSync(join(REPO, path), 'utf8'));
/** The portal packs a stub version takes: this file's own choice, fewer than the directory's domains. The
 *  inventory's own number is no concern of these tests. */
const PACKS = 91;
/** The entries a stub version keeps from the inventory: all but its portal packs and the held server the stub
 *  seed names (the generator's rule, written again here). */
const CURATED = checkInputs().inventory.entries.filter((e) => e.provenance.from !== 'portal-catalog' && e.id !== readJson(HELD_PATH).id);
/** A stub version's entries: those kept, the held server, then the packs. */
const ENTRIES = CURATED.length + 1 + PACKS;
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

/** The domains the cut takes from `log` (the generator's rule, written again
 *  here): those left in that pass, by count and then by domain, `PACKS` of them. */
function takenFrom(log, exclude) {
  const left = exclude === undefined ? new Map() : excluded({ exclude }, DOMAINS);
  const resultOf = new Map(log.results.map((r) => [r.domain, r]));
  return DOMAINS.filter((d) => !left.has(d) && passes(resultOf.get(d)))
    .sort((a, b) => {
      const ca = BigInt(resultOf.get(a).count);
      const cb = BigInt(resultOf.get(b).count);
      return ca > cb ? -1 : ca < cb ? 1 : byCodePoint(a, b);
    })
    .slice(0, PACKS);
}

/** The categories a stub read sets: this file's own choice. */
const STUB_CATEGORIES = ['education'];

/** For each domain the cut takes, a read setting its categories, which the
 *  template leaves empty, and each member the template guards for its row
 *  (`readsRequired`) to the template's own value: the guards ask that a read
 *  set it, not that it move it. */
function guardReads(log, exclude) {
  const reads = {};
  for (const domain of takenFrom(log, exclude)) {
    const row = rowOf(domain);
    const required = readsRequired(row);
    const lines = templateLines(row);
    const value = { displayName: lines.displayName, description: lines.description, 'place.level': row.government_level };
    reads[domain] = [{ by: 'a test read', readOn: '2026-12-09', set: { ...Object.fromEntries(required.map(([member]) => [member, value[member]])), categories: STUB_CATEGORIES } }];
  }
  return reads;
}

/** The generator's inputs over `log` and `reads`, as the CLI reads them; the
 *  reads the template guards ask for are added for every taken domain `reads`
 *  does not name. */
function inputsWith(log, reads = {}, exclude = undefined) {
  reads = { ...guardReads(log, exclude), ...reads };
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
      entries: String(ENTRIES),
      note: 'A test version: the kept entries, the held server and portal packs.',
      directory: { path: DIRECTORY_PATH, file: 'data/portals/socrata.json', commit: WEBSITE_COMMIT, gitBlob: WEBSITE_BLOB },
      log: { path: 'inventory/sources/live-check.log.json', sha256: createHash('sha256').update(logBytes).digest('hex') },
      held: [HELD_PATH],
      ...(exclude === undefined ? {} : { exclude }),
      reads,
    },
    held: [JSON.parse(readFileSync(join(REPO, HELD_PATH), 'utf8'))],
    capture: JSON.parse(readFileSync(join(REPO, 'packages/civic-typed-router/src/__fixtures__/socrata-tools.json'), 'utf8')),
    router,
  };
}
const generate = (log, reads) => generateVersion(inputsWith(log, reads));

test("the directory copy is the website's data/portals/socrata.json at d040fb7, blob 719cf64d, with the rows and the United States domains marked active that the live check's log counted", () => {
  assert.equal(digests(DIRECTORY_BYTES).gitBlob, WEBSITE_BLOB);
  assert.equal(LOG.directory.gitBlob, WEBSITE_BLOB, 'the log checked this copy');
  assert.ok(DOMAINS.length > PACKS, 'a control: more domains than a stub version takes');
  assert.equal(String(ROWS.length), LOG.directory.rows);
  assert.equal(String(DOMAINS.length), LOG.directory.domains);
  assert.equal(DOMAINS.length, LOG.results.length);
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
    assert.match(run.stdout, new RegExp(`wrote the version 2026-12-09\\.1: ${ENTRIES} entries, ${PACKS} portal packs; sha256 [0-9a-f]{64}\\.\\n$`));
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

test('the cut: the kept entries, then the held server, then packs up to the number of entries the seed states; a portal that fails is skipped and the next is taken', () => {
  const all = generate(stubLog());
  const largest = all.taken[0];
  const refusedOne = generate(stubLog({ refused: { [largest]: 'redirect' } }));
  assert.equal(refusedOne.doc.entries.length, ENTRIES);
  assert.equal(refusedOne.taken.includes(largest), false, 'the refused portal is skipped');
  assert.deepEqual(refusedOne.taken, [...all.taken.slice(1), all.ranking.filter((r) => r.rank !== '')[PACKS].domain], 'the next is taken');
  const kinds = all.doc.entries.map((e) => (e.provenance.from === 'portal-catalog' ? 'pack' : e.sourceId));
  assert.deepEqual(kinds.slice(0, CURATED.length + 1), [...CURATED.map((e) => e.sourceId), 'nyc-record-server']);
  const codeList = router.CIVIC_MANIFEST.map((e) => e.sourceId);
  assert.ok(codeList.length > 0, "a control: the router's code list");
  assert.deepEqual(kinds.filter((k) => codeList.includes(k)), codeList, "the kept entries hold the router's code list, in its order");
  assert.deepEqual(new Set(kinds.slice(CURATED.length + 1)), new Set(['pack']));
  assert.equal(all.taken.length, PACKS);
  // One domain short: every domain past the first PACKS - 1 refused.
  assert.throws(() => generate(stubLog({ refused: Object.fromEntries(DOMAINS.slice(PACKS - 1).map((d) => [d, 'http-404'])) })), new RegExp(`: ${PACKS - 1} domains passed the live check; the version needs ${PACKS}$`));
});

test("every portal pack: the check's rules pass, a non-empty place.names, a country, a level, provenance from portal-catalog, a hash equal to packHash, and a held line for each server the inventory's seed names as held", () => {
  const { doc, sha256 } = generate(stubLog());
  const given = checkInputs();
  const problems = inventoryProblems({ ...given, inventory: doc, sha256Text: `${sha256}\n`, changelog: `${given.changelog}- \`${doc.version}\`: a test version.\n`, router });
  assert.deepEqual(problems, []);
  const held = readJson('inventory/sources/version-seed.json').held.map(readJson).map((e) => `${e.alias} (${e.sourceId})`);
  assert.ok(held.includes('nyc_record_server (nyc-record-server)'), 'a control: the held server');
  assert.deepEqual(heldLines({ inventory: doc, toolsFiles: given.toolsFiles, router }).map((line) => line.split(':')[1].trim()).sort(), held.sort());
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
    description: "Open data that the City of New York publishes on its Socrata portal, NYC Open Data Portal (data.cityofnewyork.us): the portal's catalog of datasets, searched and queried with the portal fixed to data.cityofnewyork.us. Covers this one portal only.",
    freshness: "Live: queries reach data.cityofnewyork.us when they are made (a row fetched by its ID may be reused for up to five minutes); each dataset updates on its publisher's schedule.",
    citation: 'the dataset ID on data.cityofnewyork.us (for NYC Open Data Portal)',
  });
  assert.deepEqual(placeNames(nyc), ['City of New York', 'New York', 'NYC']);
  assert.deepEqual(placeNames(rowOf('data.bayareametro.gov')), ['Metropolitan Transportation Commission', 'Bay Area Metro']);
  assert.deepEqual(placeNames({ owner_name: 'Open Data', name: 'Data Portal' }), ['Open Data'], 'none kept: the owner as given');
});

test("the template's article: \"the\" before an owner in a government's form, a leading \"The\" lower-cased, any other owner as given", () => {
  for (const [owner, phrase] of [
    ['City of Austin', 'the City of Austin'],
    ['County of San Mateo', 'the County of San Mateo'],
    ['State of New York', 'the State of New York'],
    ['Commonwealth of Massachusetts', 'the Commonwealth of Massachusetts'],
    ['City and County of San Francisco', 'the City and County of San Francisco'],
    ['The Department of Veterans Affairs', 'the Department of Veterans Affairs'],
    ['The City of Chicago', 'the City of Chicago'],
    ['King County', 'King County'],
    ['USDA', 'USDA'],
    ['Town of Dumfries', 'the Town of Dumfries'],
    ['Village of Oak Park', 'the Village of Oak Park'],
    ['Borough of Brooklyn', 'the Borough of Brooklyn'],
    ['Township of Cheltenham', 'the Township of Cheltenham'],
    ['Parish of East Baton Rouge', 'the Parish of East Baton Rouge'],
    ['Municipality of Anchorage', 'the Municipality of Anchorage'],
    ['District of Columbia', 'the District of Columbia'],
    ['Government of Guam', 'the Government of Guam'],
    ['Cityscape Institute', 'Cityscape Institute'],
    ['Townsend Library', 'Townsend Library'],
  ]) {
    assert.equal(ownerPhrase(owner), phrase, owner);
  }
  assert.match(templateLines(rowOf('data.va.gov')).description, /^Open data that the Department of Veterans Affairs publishes /);
});

test('the template guards: a row whose name holds " | ", whose owner begins "Unknown", whose owner_type is Academy or Business, or whose "State of" owner is marked local needs a read that sets the member; without it the generator refuses by name', () => {
  const row = { name: 'A Portal', owner_name: 'City of X', owner_type: 'Local government', government_level: 'local' };
  assert.deepEqual(readsRequired(row), []);
  assert.deepEqual(readsRequired({ ...row, name: 'Open Data | A Portal' }).map(([m]) => m), ['displayName']);
  assert.deepEqual(readsRequired({ ...row, owner_name: 'Unknown (likely the city)' }).map(([m]) => m), ['description']);
  assert.deepEqual(readsRequired({ ...row, owner_type: 'Academy' }).map(([m]) => m), ['place.level']);
  assert.deepEqual(readsRequired({ ...row, owner_type: 'Business' }).map(([m]) => m), ['place.level']);
  assert.deepEqual(readsRequired({ ...row, owner_name: 'State of X' }).map(([m]) => m), ['place.level']);
  assert.deepEqual(readsRequired({ ...row, owner_name: 'State of X', government_level: 'state' }), [], 'a "State of" owner marked state needs no read');
  // Each guard on a real taken row: drop the read that satisfies it, and the generator refuses by name.
  const log = stubLog();
  const reads = guardReads(log);
  const cases = [
    ['displayName', 'its name holds " | "'],
    ['place.level', 'its owner begins "State of" and the row marks it local'],
  ];
  for (const [member, why] of cases) {
    const domain = Object.keys(reads).find((d) => readsRequired(rowOf(d)).some(([m, w]) => m === member && w === why));
    assert.ok(domain, `a control: a taken row the ${member} guard holds`);
    const kept = Object.fromEntries(Object.entries(reads[domain][0].set).filter(([m]) => m !== member));
    const without = { ...reads, [domain]: [{ by: 'a test read', readOn: '2026-12-09', set: kept }] };
    assert.throws(() => generateVersion({ ...inputsWith(log), seed: { ...inputsWith(log).seed, reads: without } }), new RegExp(`${domain.replaceAll('.', '\\.')}: ${why.replace('|', '\\|')}, so a read must set ${member.replace('.', '\\.')}, and none does`));
  }
  // The "Unknown" and Academy guards on rows the stub cut takes when their counts are raised.
  const raised = stubLog({ counts: { 'covid19.buffalony.gov': '900001', 'bronx.lehman.cuny.edu': '900000' } });
  const raisedReads = guardReads(raised);
  for (const [domain, member, why] of [
    ['covid19.buffalony.gov', 'description', 'its owner_name begins "Unknown"'],
    ['bronx.lehman.cuny.edu', 'place.level', 'its owner_type is Academy'],
  ]) {
    const without = { ...raisedReads, [domain]: [{ by: 'a test read', readOn: '2026-12-09', set: Object.fromEntries(Object.entries(raisedReads[domain][0].set).filter(([m]) => m !== member)) }] };
    assert.throws(() => generateVersion({ ...inputsWith(raised), seed: { ...inputsWith(raised).seed, reads: without } }), new RegExp(`${domain.replaceAll('.', '\\.')}: ${why}, so a read must set ${member.replace('.', '\\.')}, and none does`));
  }
  assert.doesNotThrow(() => generate(raised), 'with every guard read in place, the version is written');
});

test('the categories guard (hub issue 371): the template gives a pack no categories, and the generator refuses, by name, a taken domain whose reads set none', () => {
  const given = inputsWith(stubLog());
  const { taken } = generateVersion(given);
  const socrata = given.inventory.entries.find((e) => e.sourceId === 'socrata');
  assert.ok(socrata.categories.length > 0, 'a control: the Socrata server entry has categories');
  const draft = templatePack(rowOf(taken[0]), { socrata, pin: {}, result: { count: '1' }, addedOn: '2026-12-09', refreshedOn: '2026-12-09', directory: given.seed.directory });
  assert.deepEqual(draft.categories, []);
  // Domains no other guard holds, so the refusal can only be this one: the first taken and the last.
  const plain = taken.filter((d) => readsRequired(rowOf(d)).length === 0);
  const withReads = (domain, reads) => generateVersion({ ...given, seed: { ...given.seed, reads: { ...given.seed.reads, [domain]: reads } } });
  for (const domain of [plain[0], plain.at(-1)]) {
    const refusal = new RegExp(`: ${domain.replaceAll('.', '\\.')}: the template gives no categories, so a read must set categories, and none does$`);
    const { [domain]: _, ...others } = given.seed.reads;
    assert.throws(() => generateVersion({ ...given, seed: { ...given.seed, reads: others } }), refusal, 'no read of it');
    const other = { by: 'a test read', readOn: '2026-12-09', set: { displayName: 'A Portal' } };
    assert.throws(() => withReads(domain, [other]), refusal, 'a read of another member');
    const pack = withReads(domain, [other, { by: 'a later test read', readOn: '2026-12-10', set: { categories: ['health'] } }]).doc.entries.find((e) => e.filter?.portal === domain && e.provenance.from === 'portal-catalog');
    assert.deepEqual(pack.categories, ['health'], 'a later read may be the one that sets them');
    assert.deepEqual(pack.provenance.read.map((r) => r.changed), [['displayName'], ['categories']]);
  }
});

test("the seed's versions (hub issue 371): a pack takes the version the seed states for its domain, inside its hash; a seed with none generates every pack at 1.0; a domain the cut did not take and a value not <major>.<minor> are refused", () => {
  const given = inputsWith(stubLog());
  assert.equal(Object.hasOwn(given.seed, 'versions'), false, 'a control: the stub seed states no versions');
  const portalPacks = ({ doc }) => doc.entries.filter((e) => e.provenance.from === 'portal-catalog');
  const base = generateVersion(given);
  assert.deepEqual([...new Set(portalPacks(base).map((p) => p.version))], ['1.0']);
  const withVersions = (versions) => generateVersion({ ...given, seed: { ...given.seed, versions } });
  const [first, second] = base.taken;
  const moved = withVersions({ [first]: '1.1', [second]: '2.10' });
  assert.deepEqual(portalPacks(moved).slice(0, 3).map((p) => p.version), ['1.1', '2.10', '1.0']);
  for (const [i, pack] of portalPacks(moved).entries()) {
    const before = portalPacks(base)[i];
    assert.equal(pack.hash, router.packHash(pack), pack.alias);
    if (i < 2) assert.notEqual(pack.hash, before.hash, `${pack.alias}: the version is inside the hash`);
    assert.deepEqual({ ...pack, version: before.version, hash: before.hash }, before, `${pack.alias}: nothing else moves`);
  }
  const untaken = base.ranking.find((r) => r.taken === '').domain;
  assert.throws(() => withVersions({ [untaken]: '1.1' }), new RegExp(`the seed states a version for ${untaken.replaceAll('.', '\\.')}, which the cut did not take`));
  for (const value of ['1', '1.', '.1', '01.1', '1.01', '1.1.0', 'v1.1', ' 1.1', '1.1\n', '', 1.1, null, ['1.1']]) {
    assert.throws(() => withVersions({ [first]: value }), new RegExp(`the seed's versions\\.${first.replaceAll('.', '\\.')} is not <major>\\.<minor>$`), JSON.stringify(value));
  }
  for (const versions of [null, [], ['1.1'], '1.1']) assert.throws(() => withVersions(versions), /the seed's versions is not an object of domains, each with its pack's version$/, JSON.stringify(versions));
});

test('the place line: one rule from the place members, written after the reads; a United States city, a state, a federal agency, a portal in another country, and one tied to no country', () => {
  const plain = 'Open data that someone publishes on its Socrata portal.';
  assert.equal(placeLine({ country: 'US', level: 'local', names: ['Austin', 'City of Austin', 'Texas'] }, plain), 'Place: Texas, United States.');
  assert.equal(placeLine({ country: 'US', level: 'state', names: ['Texas', 'State of Texas'] }, plain), 'Place: United States.', 'a state pack names its country, not a state');
  assert.equal(placeLine({ country: 'US', level: 'federal', names: ['United States', 'U.S.'] }, plain), 'Place: United States.');
  assert.equal(placeLine({ country: 'CA', level: 'local', names: ['Toronto'] }, plain), 'Place: Canada.', 'a country with no state table: the country alone');
  assert.equal(placeLine({ country: 'multiple', level: 'international', names: ['European Union', 'EU'] }, plain), 'Place: European Union, tied to no one country.');
  assert.equal(placeLine({ country: 'US', level: 'multiple', names: ['Example Network'] }, plain), 'Place: United States.', 'level multiple within one country: the country, not "tied to no one country"');
  assert.equal(placeLine({ country: 'multiple', level: 'multiple', names: ['Example Network'] }, plain), 'Place: Example Network, tied to no one country.', 'country multiple is tied to no one country');
  // A state whose name alone is also a city's is written as its own portals write it; place.names keeps the name.
  assert.equal(placeLine({ country: 'US', level: 'local', names: ['Buffalo', 'City of Buffalo', 'New York'] }, plain), 'Place: New York State, United States.');
  assert.equal(placeLine({ country: 'US', level: 'local', names: ['Seattle', 'City of Seattle', 'Washington'] }, plain), 'Place: Washington State, United States.');
  assert.deepEqual(STATE_WORDS.US, { 'New York': 'New York State', Washington: 'Washington State' });
  // A place the description already names is left out, the two states above included, and never written twice.
  assert.equal(placeLine({ country: 'US', level: 'local', names: ['King County', 'Washington'] }, 'Open data that King County, Washington publishes.'), 'Place: United States.');
  assert.equal(placeLine({ country: 'US', level: 'local', names: ['Spokane', 'Washington'] }, 'Open data that the City of Spokane, Washington State publishes.'), 'Place: United States.');
  assert.equal(placeLine({ country: 'US', level: 'local', names: ['Albany', 'New York'] }, 'Open data that Albany, in New York State, publishes.'), 'Place: United States.');
  assert.equal(placeLine({ country: 'US', level: 'local', names: ['Austin', 'Texas'] }, 'Austin, Texas, in the United States.'), '');
  assert.equal(placeLine({ country: 'multiple', level: 'international', names: ['European Union'] }, 'Open data of the European Union.'), '');
  assert.equal(placeLine({ country: 'US', level: 'local', names: ['New York City', 'New York'] }, 'Open data that the City of New York publishes.'), 'Place: New York State, United States.', '"City of New York" names the city, not the state');
  // The rule refuses a country its table does not hold, the country "unstated", and a place tied to no country that names none.
  assert.ok(!Object.hasOwn(COUNTRIES, 'ZZ'));
  assert.throws(() => placeLine({ country: 'ZZ', level: 'federal', names: ['Zed'] }, plain), /has no name for the country "ZZ"; add it to COUNTRIES/);
  assert.throws(() => placeLine({ country: 'unstated', level: 'unstated', names: ['Somewhere'] }, plain), /the place line refuses the country "unstated"/);
  assert.throws(() => placeLine({ country: 'unstated', level: 'local', names: ['Somewhere', 'Texas'] }, plain), /the place line refuses the country "unstated"/);
  assert.throws(() => placeLine({ country: 'multiple', level: 'international', names: [] }, plain), /a place tied to no one country needs a body or region in place\.names/);
  // In a version: after the reads, so a read-set description gets it too.
  const domain = generate(stubLog()).taken.find((d) => rowOf(d).government_level === 'local');
  const set = { description: 'Open data that a test owner publishes.', 'place.names': ['Testville', 'Ohio'] };
  const pack = generate(stubLog(), { [domain]: [{ by: 'a test read', readOn: '2026-12-09', set: { ...set, ...(guardReads(stubLog())[domain]?.[0].set ?? {}), ...set } }] }).doc.entries.find((e) => e.provenance.from === 'portal-catalog' && e.filter.portal === domain);
  assert.equal(pack.description, 'Open data that a test owner publishes. Place: Ohio, United States.');
  assert.deepEqual(pack.provenance.read[0].changed.includes('description'), true, 'the read moved the description; the place line is the template\'s');
});

test("the names: over the directory's domains every alias fits the router's pattern with no __, and alias, sourceId and id are each unique and held by no curated entry of the file", () => {
  const ALIAS = /^[A-Za-z_][A-Za-z0-9_-]{0,31}$/;
  const aliases = DOMAINS.map(aliasOf);
  for (const alias of aliases) {
    assert.match(alias, ALIAS);
    assert.ok(!alias.includes('__'), alias);
  }
  assert.equal(new Set(aliases).size, DOMAINS.length);
  assert.equal(new Set(DOMAINS.map(sourceIdOf)).size, DOMAINS.length);
  assert.equal(new Set(DOMAINS.map(idOf)).size, DOMAINS.length);
  // The file's curated entries: a portal pack the file may hold is one of these names.
  const file = checkInputs().inventory.entries.filter((e) => e.provenance.from !== 'portal-catalog');
  assert.ok(file.length >= router.CIVIC_MANIFEST.length && file.length > 0, "a control: the router's code list at least");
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
      { by: 'an agent', readOn: '2026-12-09', set: { displayName: 'NYC Open Data', 'place.names': ['New York City', 'NYC'], 'place.level': 'local', categories: STUB_CATEGORIES } },
      { by: 'the owner', readOn: '2026-12-10', set: {} },
    ],
  };
  const read = generate(stubLog(), reads);
  const portalPack = (doc) => doc.entries.find((e) => e.provenance.from === 'portal-catalog' && e.filter.portal === domain);
  const pack = portalPack(read.doc);
  assert.deepEqual(pack.provenance.read, [
    { by: 'an agent', readOn: '2026-12-09', changed: ['categories', 'displayName', 'place.names'] },
    { by: 'the owner', readOn: '2026-12-10', changed: [] },
  ]);
  assert.equal(pack.displayName, 'NYC Open Data');
  assert.notEqual(pack.hash, portalPack(all.doc).hash, 'a read that moves a routing line moves the hash');
  for (const path of ['generated.datasetCount', 'alias', 'id', 'filter.portal', 'provenance.by', 'hash', 'place.country']) {
    assert.throws(() => generate(stubLog(), { [domain]: [{ by: 'an agent', readOn: '2026-12-09', set: { categories: STUB_CATEGORIES, [path]: 'x' } }] }), /a read sets displayName, /, path);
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
  assert.throws(() => generate(short), new RegExp(`the log's domains are not the directory's ${DOMAINS.length}, in order`));
  assert.throws(() => generateVersion({ ...given, seed: { ...given.seed, version: '2026-12-09' } }), /the seed's version is not YYYY-MM-DD\.N/);
});

test('the table for the read: one line per domain, ranked first, then the refused by directory count', () => {
  const { ranking } = generate(stubLog({ refused: { 'data.bayareametro.gov': 'http-404' } }));
  const text = rankingTable(ranking);
  assert.ok(text.endsWith('\n'));
  const lines = text.slice(0, -1).split('\n');
  assert.equal(lines.length, DOMAINS.length + 1, 'the header and a line for each domain');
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

test("the seed's exclusion rules (F4 = A; flags 2 and 3 = A): each rule's listed domains are left out of the cut with their reasons, and the next are taken; a pattern and a list that differ, a listed domain the directory lacks, a domain two rules list, and a kept host that is absent or left out are refused", () => {
  const all = generate(stubLog());
  const [first, second, third, fourth] = all.taken;
  const re = (d) => d.replaceAll('.', '\\.');
  const pattern = `^(${[first, second].map(re).join('|')})$`;
  const given = inputsWith(stubLog());
  // The guard reads follow the cut each rule set gives; where the rules are refused, none is needed.
  const readsFor = (exclude) => {
    try {
      return guardReads(stubLog(), exclude);
    } catch {
      return {};
    }
  };
  const withRules = (exclude) => generateVersion({ ...given, seed: { ...given.seed, exclude, reads: readsFor(exclude) } });
  const rule = 'Two domains, by name (a test).';
  const byPattern = { name: 'by-pattern', rule, pattern, domains: { [first]: 'demo: a test', [second]: 'internal: a test' } };
  const oneHost = { name: 'one-host', rule: 'One host per catalog (a test).', domains: { [third]: 'one catalog: a test' }, keeps: { [third]: fourth } };
  const out = withRules([byPattern, oneHost]);
  assert.equal(out.doc.entries.length, ENTRIES);
  assert.deepEqual([first, second, third].filter((d) => out.taken.includes(d)), [], 'all three are left out');
  assert.ok(out.taken.includes(fourth), 'the kept host is taken');
  const ranked = all.ranking.filter((r) => r.rank !== '').map((r) => r.domain);
  assert.deepEqual(out.taken, ranked.slice(3, 3 + PACKS), 'the next three are taken');
  const row = (domain) => out.ranking.find((r) => r.domain === domain);
  assert.deepEqual([row(first).rank, row(first).taken], ['', 'excluded: demo: a test']);
  assert.deepEqual([row(second).rank, row(second).taken], ['', 'excluded: internal: a test']);
  assert.deepEqual([row(third).rank, row(third).taken], ['', 'excluded: one catalog: a test']);
  assert.deepEqual([...excluded(given.seed, DOMAINS)], [], 'no exclude, none left out');
  assert.throws(() => withRules([{ ...byPattern, domains: { [first]: 'demo: a test' } }]), new RegExp(`the seed's rule by-pattern: its pattern and its domains differ: the pattern finds ${re(second)} unlisted`));
  assert.throws(() => withRules([{ ...byPattern, pattern: `^${re(first)}$` }]), new RegExp(`it does not find ${re(second)} listed`));
  assert.throws(() => withRules([{ name: 'x', rule, domains: { 'nowhere.example': 'demo: a test' } }]), /the seed's rule x excludes nowhere\.example, which the directory does not list/);
  assert.throws(() => withRules([byPattern, { name: 'again', rule, domains: { [first]: 'vendor catalog: a test' } }]), new RegExp(`the seed excludes ${re(first)} by two rules`));
  assert.throws(() => withRules([{ ...oneHost, keeps: { [third]: 'nowhere.example' } }]), new RegExp(`the seed's rule one-host keeps nowhere\\.example in place of ${re(third)}, and the directory does not list nowhere\\.example`));
  assert.throws(() => withRules([byPattern, { ...oneHost, keeps: { [third]: first } }]), new RegExp(`keeps ${re(first)} in place of ${re(third)}, and a rule excludes ${re(first)}`));
  assert.throws(() => withRules([{ ...oneHost, keeps: {} }]), /exclude\[0\]\.keeps does not name, for each listed domain, the host kept in its place/);
  assert.throws(() => withRules([{ ...byPattern, pattern: '(' }]), /exclude\[0\]\.pattern is not a regular expression/);
  assert.throws(() => withRules([{ ...byPattern, domains: { [first]: '' } }]), /exclude\[0\]\.domains is not an object of domains, each with its reason/);
  assert.throws(() => withRules([{ ...byPattern, name: undefined }]), /exclude\[0\] is not \{ name, rule, pattern\?, domains, keeps\? \}/);
  assert.throws(() => withRules([byPattern, { ...oneHost, name: 'by-pattern' }]), /exclude\[1\]\.name "by-pattern" names an earlier rule/);
  assert.throws(() => withRules(byPattern), /the seed's exclude is not a non-empty list of rules/);
  const readExcluded = { ...given.seed, exclude: [byPattern], reads: { [first]: [{ by: 'an agent', readOn: '2026-12-09', set: {} }] } };
  assert.throws(() => generateVersion({ ...given, seed: readExcluded }), new RegExp(`the seed reads ${re(first)}, which the cut did not take`));
});
