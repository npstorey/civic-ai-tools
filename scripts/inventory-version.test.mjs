// Tests over the repository's inventory from version 7 on (S6a A2, hub issue
// 346): the entries the generator writes from the portal directory, the live
// check's log and the seed. No count of entries or packs is typed here: each
// is held to a second source (the seed's own count, held files and reads; the
// log's answers; the router's code list), so a new version edits no test.
// Criteria A2-1, A2-2, A2-3, A2-5, A2-6 and A2-7, read from the file itself;
// the generator's and the live check's own tests are in their test files,
// against stubs. No network. Version 8 (S6a's curated revision) keeps version
// 7's entries and moves two curated freshness lines, so these tests hold over
// it with the seed's new version. The log holders' lines (hub issue 411), at
// the end, are the exception: one table there states four entries' lines.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { byCodePoint, candidates, passes } from './inventory-live-check.mjs';
import { excluded, generateVersion, READABLE, readInputs as generatorInputs, serialize, STATES } from './inventory-portal-packs.mjs';
import { heldLines, inventoryProblems, readInputs, REPO } from './check-inventory.mjs';

const router = await import('@typedstandards/civic-typed-router');

const SEED = 'inventory/sources/version-seed.json';
const LOG = 'inventory/sources/live-check.log.json';
const LOG_SHA256 = '46e81e543a5613d107454a9ae45d04a23c943605bf6b4b962eb73c6e6d459ece';
const HELD_PATH = 'inventory/sources/nyc-record-server.json';
const HELD_ID = '@betanyc/nyc-record-mcp@https://github.com/BetaNYC/nyc-record-mcp';
const HELD_LINE = 'held: nyc_record_server (nyc-record-server): sourceId: the npm-package kind has no code for "nyc-record-server" (it knows nyc-charter, nyc-checkbook, nys-legislation); the router offers it nowhere';
const LEVELS = ['federal', 'state', 'local', 'international', 'multiple'];

const file = () => readInputs().inventory;
const seedFile = () => JSON.parse(readFileSync(join(REPO, SEED), 'utf8'));
/** The held entries, each from the source file the seed names. */
const heldSources = () => seedFile().held.map((path) => JSON.parse(readFileSync(join(REPO, path), 'utf8')));
const portalPacks = (inventory = file()) => inventory.entries.filter((entry) => entry.kind === 'pack' && entry.provenance?.from === 'portal-catalog');
/** The file's portal packs, not none, and one for each portal the seed records a read of. */
function packsToCheck() {
  const packs = portalPacks();
  assert.ok(packs.length > 0, 'a control: the packs to check');
  assert.deepEqual(packs.map((p) => p.filter.portal).sort(byCodePoint), Object.keys(seedFile().reads).sort(byCodePoint), 'the packs are the portals the seed records a read of');
  return packs;
}

test("A2-6: the version holds as many entries as its seed states, fewer than 274: the curated entries, the router's code list among them in its order; the held servers, as their source files state them; then the portal packs", () => {
  const inventory = file();
  const { entries } = inventory;
  assert.equal(String(entries.length), seedFile().entries);
  // The bound of criterion A2-6: a reader's consent cookie holds a setting for at most 274 sources.
  assert.ok(entries.length < 274);
  const held = heldSources();
  const packs = portalPacks(inventory);
  const curated = entries.filter((e) => !packs.includes(e) && !held.some((h) => h.id === e.id));
  const codeIds = router.CIVIC_MANIFEST.map((e) => e.id);
  assert.ok(codeIds.length > 0, "a control: the router's code list");
  assert.deepEqual(curated.map((e) => e.id).filter((id) => codeIds.includes(id)), codeIds, "each entry of the router's code list, in its order");
  assert.deepEqual(entries, [...curated, ...held, ...packsToCheck()]);
});

test("A2-2: check:inventory's rules pass on the file; every portal pack has a non-empty place.names, the country US, a level, provenance from portal-catalog, and a hash equal to packHash", () => {
  assert.deepEqual(inventoryProblems({ ...readInputs(), router }), []);
  const packs = packsToCheck();
  for (const pack of packs) {
    assert.ok(Array.isArray(pack.place.names) && pack.place.names.length > 0, `${pack.alias}: place.names`);
    assert.ok(pack.place.names.every((name) => typeof name === 'string' && name.trim() !== ''), `${pack.alias}: a blank name`);
    assert.equal(pack.place.country, 'US', pack.alias);
    assert.ok(LEVELS.includes(pack.place.level), `${pack.alias}: level ${pack.place.level}`);
    assert.equal(pack.provenance.from, 'portal-catalog', pack.alias);
    assert.equal(pack.hash, router.packHash(pack), pack.alias);
  }
});

test("the owner's place line and the research checks' freshness line: every portal pack's description names its country, a local pack's names hold its state, a place line writes New York and Washington as \"New York State\" and \"Washington State\", and its freshness states that a row fetched by its ID may be reused for five minutes", () => {
  const packs = packsToCheck();
  for (const pack of packs) {
    assert.match(pack.description, /\bUnited States\b/, `${pack.alias}: its country`);
    assert.equal(pack.freshness, `Live: queries reach ${pack.filter.portal} when they are made (a row fetched by its ID may be reused for up to five minutes); each dataset updates on its publisher's schedule.`);
    if (pack.place.level === 'local') assert.ok(pack.place.names.some((name) => STATES.US.includes(name)), `${pack.alias}: a local pack's state`);
    assert.doesNotMatch(pack.description, /Place: (?:New York|Washington), /, `${pack.alias}: a state whose name is also a city's`);
  }
  assert.ok(packs.some((p) => p.place.level === 'local'), 'a control: a local pack');
  assert.ok(packs.some((p) => p.description.endsWith(' Place: New York State, United States.')), 'a control: a pack in New York State');
  assert.ok(packs.some((p) => p.description.endsWith(' Place: Washington State, United States.')), 'a control: a pack in Washington State');
});

test("A2-3: the live check's log is committed byte-equal (sha256 46e81e54…), the seed names it, every pack's portal answered it with a count, the pack's generated.datasetCount, and the packs are the log's first by that count, less the domains the seed leaves out", () => {
  assert.ok(existsSync(join(REPO, LOG)), `${LOG} is committed`);
  const bytes = readFileSync(join(REPO, LOG));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), LOG_SHA256);
  assert.ok(existsSync(join(REPO, SEED)), `${SEED} is committed`);
  const seed = JSON.parse(readFileSync(join(REPO, SEED), 'utf8'));
  assert.deepEqual(seed.log, { path: LOG, sha256: LOG_SHA256 });
  const log = JSON.parse(bytes.toString('utf8'));
  const resultOf = new Map(log.results.map((r) => [r.domain, r]));
  const packs = packsToCheck();
  for (const pack of packs) {
    const result = resultOf.get(pack.filter.portal);
    assert.ok(result, `${pack.filter.portal} is in the log`);
    assert.equal(result.verdict, 'answered', pack.filter.portal);
    assert.ok(passes(result), pack.filter.portal);
    assert.equal(pack.generated.datasetCount, result.count, pack.filter.portal);
  }
  const refused = log.results.filter((r) => !passes(r)).map((r) => r.domain);
  assert.ok(refused.length > 0, 'a control: the log holds refused domains');
  assert.deepEqual(packs.filter((p) => refused.includes(p.filter.portal)), [], 'no refused domain has a pack');
  const left = excluded(seed, log.results.map((r) => r.domain));
  const ranked = log.results.filter((r) => passes(r) && !left.has(r.domain)).sort((a, b) => Number(b.count) - Number(a.count) || byCodePoint(a.domain, b.domain));
  assert.deepEqual(packs.map((p) => p.filter.portal), ranked.slice(0, packs.length).map((r) => r.domain), "the packs are the log's first, by count and then by domain");
});

test("A2-5: every portal pack carries provenance.read: who read it, when, and the curated members the read changed; each read is the seed's", (t) => {
  assert.ok(existsSync(join(REPO, SEED)), `${SEED} is committed`);
  const seed = JSON.parse(readFileSync(join(REPO, SEED), 'utf8'));
  const packs = packsToCheck();
  const counts = {};
  for (const pack of packs) {
    const reads = pack.provenance.read;
    assert.ok(Array.isArray(reads) && reads.length > 0, `${pack.alias}: provenance.read`);
    const asSeeded = seed.reads[pack.filter.portal];
    assert.equal(reads.length, asSeeded.length, pack.alias);
    reads.forEach((read, i) => {
      assert.deepEqual(Object.keys(read), ['by', 'readOn', 'changed'], pack.alias);
      assert.equal(read.by, asSeeded[i].by);
      assert.equal(read.readOn, asSeeded[i].readOn);
      assert.ok(read.changed.every((name) => READABLE.includes(name)), `${pack.alias}: ${read.changed}`);
      assert.deepEqual(read.changed, Object.keys(asSeeded[i].set).filter((name) => read.changed.includes(name)).sort(), `${pack.alias}: changed is what the read set`);
      for (const name of read.changed) counts[name] = (counts[name] ?? 0) + 1;
      t.diagnostic(`${pack.filter.portal}: read by ${read.by} on ${read.readOn}; changed ${read.changed.join(', ') || 'nothing'}`);
    });
  }
  t.diagnostic(`members changed, by count of packs: ${JSON.stringify(counts)}`);
});

/** The curated entries that state the category general: the servers that serve
 *  any subject (the owner's ruling, hub issue 371, comment 7889681143). */
const GENERAL_SERVERS = ['socrata', 'data-commons', 'boston-opencontext', 'ckan-server'];
/** The server entries written with general since, by its definition in
 *  schema.json (a source not limited to a few subjects), so no read sets it:
 *  the registry of open data portals across New York State (hub issue 409). */
const GENERAL_SINCE = ['ny-data-registry'];
/** The portals whose read of 2026-12-20 rests on partial evidence, by the same ruling. */
const PARTIAL_READS = ['data.austintexas.gov', 'data.fultoncountyga.gov', 'data.sandiegocounty.gov', 'data.sf.gov'];
const isGeneral = (categories) => categories.includes('general');
/** The last categories a list of the seed's reads sets, or undefined. */
const categoriesSet = (reads) => reads.map((r) => r.set.categories).filter((c) => c !== undefined).at(-1);

test('the category general (hub issue 371): the entries that hold it are the packs whose last categories read in the seed sets it, the four servers of the ruling and the servers written with it since, each alone; every pack holds the categories its reads set', () => {
  const { reads } = seedFile();
  const packs = packsToCheck();
  for (const pack of packs) assert.deepEqual(pack.categories, categoriesSet(reads[pack.filter.portal]), `${pack.alias}: the categories its reads set`);
  const general = file().entries.filter((e) => isGeneral(e.categories));
  const seeded = packs.filter((p) => isGeneral(categoriesSet(reads[p.filter.portal]) ?? []));
  assert.ok(seeded.length > 0, 'a control: the seed holds a read that sets general');
  assert.ok(seeded.length < packs.length, 'a control: a pack whose reads set other categories');
  assert.deepEqual(general.map((e) => e.sourceId), [...GENERAL_SERVERS, ...GENERAL_SINCE, ...seeded.map((p) => p.sourceId)]);
  for (const entry of general) assert.deepEqual(entry.categories, ['general'], entry.alias);
  for (const entry of general.filter((e) => GENERAL_SERVERS.includes(e.sourceId))) {
    const read = entry.provenance.read.filter((r) => r.changed.includes('categories')).at(-1);
    assert.match(read.by, /\b7889681143\b/, `${entry.alias}: its read names the ruling`);
  }
});

test("the categories guard over the seed (hub issue 371): the seed less its reads that set general, version 9's reads, is refused by the name of the first pack that has no other", () => {
  const given = generatorInputs(SEED);
  const without = Object.fromEntries(Object.entries(given.seed.reads).map(([domain, reads]) => [domain, reads.filter((r) => !isGeneral(r.set.categories ?? []))]));
  const first = portalPacks(given.inventory).map((p) => p.filter.portal).find((domain) => categoriesSet(without[domain]) === undefined);
  assert.ok(first, 'a control: a pack no other read gives categories');
  assert.throws(() => generateVersion({ ...given, seed: { ...given.seed, reads: without }, router }), new RegExp(`: ${first.replaceAll('.', '\\.')}: the template gives no categories, so a read must set categories, and none does$`));
});

test("a pack's version (ADR-0039; hub issue 371): a pack that one read changed after its first release is at 1.1, as the seed states, with hash equal to packHash; the reads on partial evidence say so, with the portal's own count", () => {
  const { addedOn, versions } = seedFile();
  const packs = packsToCheck();
  const later = (pack) => pack.provenance.read.filter((r) => r.readOn > addedOn && r.changed.length > 0);
  const once = packs.filter((p) => later(p).length === 1);
  assert.ok(once.length > 0, 'a control: a pack one later read changed');
  for (const pack of once) {
    assert.equal(pack.version, '1.1', pack.alias);
    assert.equal(versions[pack.filter.portal], '1.1', pack.alias);
    assert.equal(pack.hash, router.packHash(pack), pack.alias);
  }
  for (const pack of packs.filter((p) => later(p).length === 0)) assert.equal(pack.version, versions[pack.filter.portal] ?? '1.0', `${pack.alias}: no later change`);
  for (const pack of packs.filter((p) => isGeneral(p.categories))) assert.ok(once.includes(pack), `${pack.alias}: a pack holding general is one of them`);
  const partial = packs.filter((p) => p.provenance.read.some((r) => /\bpartial\b/.test(r.by)));
  assert.deepEqual(partial.map((p) => p.filter.portal).sort(byCodePoint), PARTIAL_READS);
  for (const pack of partial) {
    const read = pack.provenance.read.find((r) => /\bpartial\b/.test(r.by));
    assert.deepEqual(read.changed, ['categories'], pack.alias);
    assert.match(read.by, new RegExp(`\\b\\d+ of the portal's ${pack.generated.datasetCount} datasets\\b`), `${pack.alias}: how much was read`);
  }
});

test('A2-1: the file and its .sha256 are what the seed generates from the directory and the log; the command agrees (--check)', () => {
  assert.ok(existsSync(join(REPO, SEED)), `${SEED} is committed`);
  const first = generateVersion({ ...generatorInputs(SEED), router });
  const second = generateVersion({ ...generatorInputs(SEED), router });
  assert.equal(serialize(first.doc), serialize(second.doc), 'two rebuilds are byte-equal');
  assert.equal(serialize(first.doc), readFileSync(join(REPO, 'inventory/civic-inventory.json'), 'utf8'));
  assert.equal(`${first.sha256}\n`, readFileSync(join(REPO, 'inventory/civic-inventory.json.sha256'), 'utf8'));
  const check = spawnSync(process.execPath, [join(REPO, 'scripts/inventory-portal-packs.mjs'), '--seed', SEED, '--check'], { cwd: REPO, encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr);
  const seed = seedFile();
  assert.ok(check.stdout.includes(`the version ${seed.version} is what the seed generates (${seed.entries} entries, ${Object.keys(seed.reads).length} portal packs).`), check.stdout);
});

test("the seed's exclusion rules (F4 = A; flags 2 and 3 = A): each leaves out the domains it lists, each with a reason; one host per catalog keeps the host it names; none left out has a pack", () => {
  assert.ok(existsSync(join(REPO, SEED)), `${SEED} is committed`);
  const seed = JSON.parse(readFileSync(join(REPO, SEED), 'utf8'));
  const domains = candidates(JSON.parse(readFileSync(join(REPO, seed.directory.path), 'utf8')));
  assert.ok(Array.isArray(seed.exclude), 'the seed states its exclusion rules as a list');
  assert.deepEqual(seed.exclude.map((x) => x.name), ['not-public-production', 'one-host-per-catalog', 'platform-vendor-catalog']);
  const left = excluded(seed, domains);
  // Each rule's list against its own second source: the directory's domains its pattern finds, the hosts it
  // keeps in their place (below), and the vendor's one catalog (below).
  const labelled = domains.filter((domain) => new RegExp(seed.exclude[0].pattern, 'u').test(domain));
  assert.ok(labelled.length > 0, "a control: the directory holds a domain the first rule's pattern finds");
  assert.deepEqual(Object.keys(seed.exclude[0].domains).sort(byCodePoint), labelled.sort(byCodePoint));
  assert.deepEqual([...left.keys()].sort(byCodePoint), seed.exclude.flatMap((x) => Object.keys(x.domains)).sort(byCodePoint), 'the domains left out are the three lists, no domain in two');
  const reasons = { 'not-public-production': /^(demo|internal|pre-staging|not on Socrata): /, 'one-host-per-catalog': /^one catalog: /, 'platform-vendor-catalog': /^vendor catalog: / };
  for (const x of seed.exclude) for (const [domain, reason] of Object.entries(x.domains)) assert.match(reason, reasons[x.name], domain);
  const [, oneHost, vendor] = seed.exclude;
  assert.deepEqual(oneHost.keeps, { 'bloomington.data.socrata.com': 'data.bloomington.in.gov', 'chicago.socrata.com': 'data.cityofchicago.org', 'chronicdata.cdc.gov': 'data.cdc.gov' });
  assert.deepEqual(Object.keys(oneHost.domains).sort(byCodePoint), Object.keys(oneHost.keeps).sort(byCodePoint));
  assert.deepEqual(Object.keys(vendor.domains), ['opendata.socrata.com']);
  const portals = new Set(portalPacks().map((p) => p.filter.portal));
  assert.deepEqual([...left.keys()].filter((d) => portals.has(d)), []);
  for (const [dropped, kept] of Object.entries(oneHost.keeps)) {
    assert.ok(portals.has(kept), `${kept}, kept in place of ${dropped}, has a pack`);
    assert.match(oneHost.domains[dropped], new RegExp(`as ${kept.replaceAll('.', '\\.')} `), `${dropped}'s reason names ${kept}`);
  }
  assert.ok(portals.has('data.cityofnewyork.us'), 'a control: a pack the rules leave in');
  // F4 = A's pattern on its own: a demo, an internal and a pre-staging label each match, and so does the
  // ArcGIS host; words that merely contain them do not.
  const pattern = new RegExp(seed.exclude[0].pattern, 'u');
  for (const hit of ['x.demo.socrata.com', 'open-data-demo.example.gov', 'internal.example.gov', 'data.internal.example.gov', 'a.prestage.example.works', 'x.hub.arcgis.com']) assert.ok(pattern.test(hit), hit);
  for (const miss of ['data.democracy.example.gov', 'internalaffairs.example.gov', 'data.example.gov']) assert.ok(!pattern.test(miss), miss);
});

test("A2-7: City Record's dedicated server is in the file, held, as its source file states it; heldEntries names it; sourcesOffered reads it not-configured in every configuration A1 uses, NYC_RECORD_HOSTING set included; check:inventory prints its held line", () => {
  const inventory = file();
  const held = JSON.parse(readFileSync(join(REPO, HELD_PATH), 'utf8'));
  const inFile = inventory.entries.find((entry) => entry.id === HELD_ID);
  assert.ok(inFile, 'the file holds the held server');
  assert.deepEqual(inFile, held);
  assert.deepEqual(inFile.api, { platform: 'socrata', host: 'data.cityofnewyork.us', dataset: 'dg92-zbpx' });
  for (const member of ['id', 'sourceId', 'alias']) {
    assert.equal(inventory.entries.filter((entry) => entry[member] === held[member]).length, 1, `${member} is held by no other entry`);
  }
  const { toolsFiles } = readInputs();
  const manifest = router.manifestFromInventory(inventory, router.civicKinds({ toolsFiles }));
  const heldNames = router.heldEntries(manifest).map((h) => [h.id, h.sourceId, h.alias]);
  assert.deepEqual(heldNames, heldSources().map((h) => [h.id, h.sourceId, h.alias]), 'the entries the loader holds are those the seed names as held, and no other');
  assert.ok(heldNames.some(([id, sourceId, alias]) => id === HELD_ID && sourceId === 'nyc-record-server' && alias === 'nyc_record_server'));
  const loaded = router.createCivicRouter(manifest);
  const socrata = 'https://socrata-mcp.example.org';
  const every = { SOCRATA_MCP_URL: socrata, BOSTON_OPENCONTEXT_MCP_URL: 'https://boston-mcp.example.org/mcp', NYC_CHARTER_HOSTING: 'sandbox', NYC_CHECKBOOK_HOSTING: 'sandbox', NYS_LEGISLATION_HOSTING: 'sandbox' };
  const locked = (env, lockedPortal) => ({ ...router.readMcpEnv(env), lockedPortal });
  const configurations = {
    unset: router.readMcpEnv({}),
    'the Socrata address set': router.readMcpEnv({ SOCRATA_MCP_URL: socrata }),
    'every source': router.readMcpEnv(every),
    'locked to another portal': locked(every, 'data.cityofchicago.org'),
    "locked to City Record's portal, written loosely": locked(every, ' Data.CityOfNewYork.us '),
    'locked, the address unset': locked({}, 'data.cityofchicago.org'),
    'the CKAN server set': router.readMcpEnv({ CKAN_MCP_URL: 'https://ckan.example.org/mcp' }),
    'NYC_RECORD_HOSTING with Socrata': router.readMcpEnv({ SOCRATA_MCP_URL: socrata, NYC_RECORD_HOSTING: 'sandbox' }),
    'NYC_RECORD_HOSTING alone': router.readMcpEnv({ NYC_RECORD_HOSTING: 'sandbox' }),
    'NYC_RECORD_HOSTING with every source': router.readMcpEnv({ ...every, NYC_RECORD_HOSTING: 'sandbox' }),
  };
  for (const [name, configured] of Object.entries(configurations)) {
    for (const selection of [undefined, ['nyc-record-server'], ['nyc-record-server', 'socrata']]) {
      const row = loaded.sourcesOffered(configured, selection).find((r) => r.sourceId === 'nyc-record-server');
      assert.deepEqual(row, { sourceId: 'nyc-record-server', alias: 'nyc_record_server', reason: 'not-configured' }, `${name}, ${JSON.stringify(selection)}`);
    }
    assert.equal(loaded.isSourceOffered(configured, 'nyc-record-server'), false, name);
  }
  const lines = heldLines({ inventory, toolsFiles, router });
  assert.equal(lines.length, heldSources().length);
  assert.ok(lines.includes(HELD_LINE), lines.join('\n'));
  const run = spawnSync(process.execPath, [join(REPO, 'scripts', 'check-inventory.mjs')], { cwd: REPO, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stdout, `${lines.map((line) => `check-inventory: ${line}\n`).join('')}Inventory check passed.\n`);
});

// --- The log holders and the credit (hub issue 411) -----------------------------------

const PLATFORM_LINE = { statedBy: 'instance', role: 'sandbox-platform' };
const CITY_LINE = {
  statedBy: 'manifest',
  holder: 'City of New York',
  keeps: 'content',
  retention: "The statement gives no period, and does not name the City's 311 API or its open data site.",
  statementUrl: 'https://www.nyc.gov/main/nyc-gov-privacy-policy',
  readOn: '2026-12-28',
};
/** The logging lines the owner ruled for four entries, each list in the order
 *  the data flows. The one table here typed by hand: a later read of one of
 *  these pages edits it. */
const HOLDER_LINES = {
  'nyc-311': [
    PLATFORM_LINE,
    CITY_LINE,
    { statedBy: 'manifest', holder: 'BetaNYC', keeps: 'not-stated', statementUrl: 'https://www.beta.nyc/privacy-policy/', readOn: '2026-12-28' },
  ],
  'nyc-record-server': [PLATFORM_LINE, CITY_LINE],
  'nyc-council': [
    PLATFORM_LINE,
    { statedBy: 'manifest', holder: 'Granicus', keeps: 'not-stated', statementUrl: 'https://granicus.com/trust-center/privacy-policy/', readOn: '2026-12-28' },
    { statedBy: 'manifest', holder: 'New York City Council', keeps: 'not-stated', statementUrl: 'https://council.nyc.gov/privacy-statement/', readOn: '2026-12-28' },
  ],
  'ny-data-registry': [
    PLATFORM_LINE,
    {
      statedBy: 'manifest',
      holder: 'GitHub',
      keeps: 'metadata',
      retention: 'The statement gives no period for these logs, and does not name the two download hosts.',
      statementUrl: 'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement',
      readOn: '2026-12-29',
    },
  ],
};
/** Each hosting variant of the file, with its entry's sourceId. */
const variantsOf = (inventory) => inventory.entries.flatMap((entry) => (entry.hostings ?? []).map((variant) => ({ sourceId: entry.sourceId, variant })));
/** Each line that names a holder from its own statement, with its entry's sourceId. */
const statedLines = (inventory) => variantsOf(inventory).flatMap(({ sourceId, variant }) => variant.logging.filter((line) => line.statedBy === 'manifest').map((line) => ({ sourceId, line })));

test('hub issue 411: the logging of nyc-311, nyc-record-server, nyc-council and ny-data-registry is the ruled lines, in order', () => {
  const inventory = file();
  const found = Object.fromEntries(Object.keys(HOLDER_LINES).map((sourceId) => [sourceId, variantsOf(inventory).filter((v) => v.sourceId === sourceId).map((v) => v.variant.logging)]));
  assert.deepEqual(found, Object.fromEntries(Object.entries(HOLDER_LINES).map(([sourceId, lines]) => [sourceId, [lines]])));
});

test('hub issue 411: every npm-package hosting that sends to an outbound host names at least one holder from its own statement', () => {
  const unnamed = (inventory) =>
    variantsOf(inventory)
      .filter(({ variant }) => variant.kind === 'npm-package' && variant.outbound.length > 0 && !variant.logging.some((line) => line.statedBy === 'manifest'))
      .map(({ sourceId }) => sourceId);
  const inventory = file();
  assert.deepEqual(unnamed(inventory), [], 'the entries that send to a host and name no holder but the instance');
  const packages = variantsOf(inventory).filter(({ variant }) => variant.kind === 'npm-package');
  assert.ok(packages.some(({ variant }) => variant.outbound.length === 0 && !variant.logging.some((line) => line.statedBy === 'manifest')), 'a control: a package with no outbound host needs no holder');
  // Decoy: one entry's stated lines taken out.
  const copy = structuredClone(inventory);
  const variant = copy.entries.find((e) => e.sourceId === 'nyc-311').hostings[0];
  variant.logging = variant.logging.filter((line) => line.statedBy !== 'manifest');
  assert.deepEqual(unnamed(copy), ['nyc-311']);
});

test('hub issue 411: a holder named in more than one entry with one statementUrl has the same keeps and readOn in each, and every City of New York line is the same line', () => {
  /** The holders read two ways from one address, and how many are named twice. */
  const readings = (inventory) => {
    const byStatement = Map.groupBy(statedLines(inventory), ({ line }) => `${line.holder} ${line.statementUrl}`);
    const shared = [...byStatement].filter(([, lines]) => new Set(lines.map((l) => l.sourceId)).size > 1);
    return { shared: shared.map(([key]) => key), split: shared.filter(([, lines]) => new Set(lines.map(({ line }) => `${line.keeps} ${line.readOn}`)).size > 1).map(([key]) => key) };
  };
  const inventory = file();
  const city = statedLines(inventory).filter(({ line }) => line.holder === CITY_LINE.holder);
  assert.ok(city.length > 1, 'a control: more than one entry names the City of New York');
  for (const { sourceId, line } of city) assert.deepEqual(line, city[0].line, `${sourceId}: the City of New York's line is ${city[0].sourceId}'s`);
  const { shared, split } = readings(inventory);
  assert.ok(shared.length > 0, 'a control: a holder named in two entries from one statement');
  assert.deepEqual(split, []);
  // Decoys: one of the lines read another way, or on another day.
  for (const change of [{ keeps: 'not-stated' }, { readOn: '2026-10-19' }]) {
    const copy = structuredClone(inventory);
    Object.assign(statedLines(copy).filter(({ line }) => line.holder === CITY_LINE.holder).at(-1).line, change);
    assert.equal(readings(copy).split.length, 1, JSON.stringify(change));
  }
});

/** The portal directory's credit (CC BY 4.0), word for word. */
const CREDIT =
  'Portal names, owners, places and types come in part from dataportals-registry by Dateno (Common Data Index), https://github.com/datenoio/dataportals-registry, licensed CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. This project selected and changed the data.';

test("hub issue 411: the portal directory's credit ends the seed's note and the file's, and is in the README and in version 2026-12-29.1's changelog line", () => {
  assert.ok(seedFile().note.endsWith(` ${CREDIT}`), "the seed's note");
  assert.ok(file().note.endsWith(` ${CREDIT}`), "the file's note");
  const text = (path) => readFileSync(join(REPO, path), 'utf8');
  assert.ok(text('inventory/README.md').includes(CREDIT), 'inventory/README.md');
  const line = text('inventory/CHANGELOG.md').split('\n').filter((l) => l.startsWith('- `2026-12-29.1`: '));
  assert.equal(line.length, 1, "inventory/CHANGELOG.md: the version's one line");
  assert.ok(line[0].includes(CREDIT), "inventory/CHANGELOG.md: the version's line");
});
