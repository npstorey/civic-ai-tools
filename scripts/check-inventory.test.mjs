// Self-test for check-inventory.mjs (hub #309, S2-A P0, A0.1): the check
// passes on the repository's inventory, and each decoy fails by name.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { heldLines, inventoryProblems, nonStrings, PATHS, readInputs, readToolsFiles, REPO } from './check-inventory.mjs';
import { HUNDRED, hundredInventory } from '../packages/civic-typed-router/src/__fixtures__/hundred-inventory.mjs';
import { EXAMPLE_TOOLS_PATH, exampleEntry, exampleToolsFile } from '../packages/civic-typed-router/src/__fixtures__/example-source.mjs';
// The inventory's two tools (S6a A2, hub issue 346), and the tests over the
// version they write: they run with this self-test, `check:inventory:self-test`,
// the gate CI runs for the inventory.
import './inventory-live-check.test.mjs';
import './inventory-portal-packs.test.mjs';
import './inventory-version.test.mjs';

const router = await import('@typedstandards/civic-typed-router');
const inputs = () => ({ ...readInputs(), router });
const problemsWith = (change) => {
  const given = inputs();
  change(given);
  return inventoryProblems(given);
};

test('the repository inventory passes', () => {
  assert.deepEqual(inventoryProblems(inputs()), []);
});

test('the command prints a line for each entry the loader holds, then its sentence, and exits 0', () => {
  const run = spawnSync(process.execPath, [join(REPO, 'scripts', 'check-inventory.mjs')], { cwd: REPO, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const held = heldLines(inputs());
  assert.ok(held.length > 0, 'a control: version 7 holds an entry the loader holds');
  assert.equal(run.stdout, `${held.map((line) => `check-inventory: ${line}\n`).join('')}Inventory check passed.\n`);
});

test('the walk finds a number, a boolean and a null', () => {
  assert.deepEqual(nonStrings({ a: ['x', { b: 7 }], c: true, d: null }), ['$.a[1].b = 7', '$.c = true', '$.d = null']);
});

test('decoy: a copy with one number value fails by name', () => {
  const problems = problemsWith((given) => {
    given.inventory.entries[0].configuration.requirement = 7;
  });
  assert.ok(problems.includes('value: $.entries[0].configuration.requirement = 7 is not a string, an array or an object'), problems.join('\n'));
  assert.ok(problems.some((p) => p.startsWith('sha256: the file has no canonical form')), 'canonicalJson refuses it too');
});

test("decoy: a copy whose .sha256 is the bytes' SHA-256 fails by name", () => {
  const bytes = readFileSync(join(REPO, PATHS.inventory));
  const bytesHash = createHash('sha256').update(bytes).digest('hex');
  const problems = problemsWith((given) => {
    given.sha256Text = `${bytesHash}\n`;
  });
  assert.equal(problems.length, 1, problems.join('\n'));
  assert.match(problems[0], new RegExp(`^sha256: inventory/civic-inventory\\.json\\.sha256 states ${bytesHash}; the canonicalJson SHA-256 of the parsed file is [0-9a-f]{64}$`));
});

test('decoy: a copy missing its changelog line fails by name', () => {
  const problems = problemsWith((given) => {
    given.changelog = given.changelog
      .split('\n')
      .filter((line) => !line.startsWith(`- \`${given.inventory.version}\``))
      .join('\n');
  });
  assert.deepEqual(problems, [`changelog: inventory/CHANGELOG.md has no line for ${inputs().inventory.version} ("- \`${inputs().inventory.version}\`: ...")`]);
});

test('decoy: a version not YYYY-MM-DD.N, a schema violation and an entry whose tools hash differs each fail by name', () => {
  const version = problemsWith((given) => {
    given.inventory.version = '2026-11-06';
  });
  assert.ok(version.some((p) => p === 'version: "2026-11-06" is not YYYY-MM-DD.N'), version.join('\n'));
  const schema = problemsWith((given) => {
    delete given.inventory.entries[2].hostings;
  });
  assert.ok(schema.some((p) => p.startsWith('schema: ')), schema.join('\n'));
  const tools = problemsWith((given) => {
    given.inventory.entries[4].toolsRef.sha256 = '0'.repeat(64);
  });
  assert.ok(tools.some((p) => p.startsWith('load: manifestFromInventory: nyc_checkbook: toolsRef.sha256: ')), tools.join('\n'));
});


// S2-B (hub #309): the version form tightened to the harness's (F3), and a
// pack's hash (G0-B6).

test("decoy (F3): a version whose counter has a leading zero fails by name", () => {
  const problems = problemsWith((given) => {
    given.inventory.version = '2026-11-06.01';
    given.changelog = `${given.changelog}- \`2026-11-06.01\`: a decoy.\n`;
  });
  assert.ok(problems.includes('version: "2026-11-06.01": the counter "01" has a leading zero'), problems.join('\n'));
  assert.ok(problems.some((p) => p.startsWith('schema: .version ')), `the schema refuses it too: ${problems.join('\n')}`);
});

test('decoy (F3): a version whose date is not a calendar date fails by name', () => {
  const problems = problemsWith((given) => {
    given.inventory.version = '2026-13-01.1';
    given.changelog = `${given.changelog}- \`2026-13-01.1\`: a decoy.\n`;
  });
  assert.ok(problems.includes('version: "2026-13-01.1": 2026-13-01 is not a calendar date'), problems.join('\n'));
  // The calendar, not the digits' shape: a leap day passes and a day after a month's end fails.
  const leap = problemsWith((given) => {
    given.inventory.version = '2028-02-29.1';
  });
  assert.ok(!leap.some((p) => p.includes('is not a calendar date')), leap.join('\n'));
  const april = problemsWith((given) => {
    given.inventory.version = '2026-04-31.1';
  });
  assert.ok(april.includes('version: "2026-04-31.1": 2026-04-31 is not a calendar date'), april.join('\n'));
});

/** The repository inventory's packs, by position. */
const packIndexes = () => inputs().inventory.entries.flatMap((entry, i) => (entry.kind === 'pack' ? [i] : []));

test('the repository inventory holds packs, and each stated hash is the canonicalJson SHA-256 of the entry less hash, provenance, toolsRef and generated', () => {
  const { inventory } = inputs();
  const indexes = packIndexes();
  assert.ok(indexes.length > 0, 'a pack to check');
  for (const i of indexes) {
    const { hash, provenance, toolsRef, generated, ...covered } = inventory.entries[i];
    assert.ok(provenance !== undefined, 'the provenance, which the hash leaves out, is present');
    // A hand-written pack names its tools; a portal pack (version 7) carries its generated columns instead.
    assert.ok(provenance.from === 'portal-catalog' ? generated !== undefined && toolsRef === undefined : toolsRef !== undefined, `${inventory.entries[i].alias}: toolsRef or generated`);
    assert.equal(hash, router.sha256Hex(router.canonicalJson(covered)));
    assert.equal(hash, router.packHash(inventory.entries[i]));
  }
});

test("decoy (G0-B6): a pack with no hash fails schema.json's required", () => {
  const i = packIndexes()[0];
  const problems = problemsWith((given) => {
    delete given.inventory.entries[i].hash;
  });
  assert.ok(problems.some((p) => p === `schema: .entries[${i}] should have required property 'hash'`), problems.join('\n'));
  assert.ok(problems.includes('hash: nyc_record: a pack states its hash, and this one has none'), problems.join('\n'));
});

test("decoy (G0-B6): a pack whose hash is not the canonical hash of the entry less hash, provenance and toolsRef fails by name", () => {
  const i = packIndexes()[0];
  // The filter moved by one character, the stated hash left as it was.
  const problems = problemsWith((given) => {
    given.inventory.entries[i].filter.dataset_id = 'dg92-zbpy';
  });
  assert.ok(
    problems.some((p) => /^hash: nyc_record: states [0-9a-f]{64}; the canonicalJson SHA-256 of the entry less hash, provenance and toolsRef is [0-9a-f]{64}$/.test(p)),
    problems.join('\n'),
  );
  assert.ok(problems.some((p) => p.startsWith('load: manifestFromInventory: nyc_record: hash: ')), `the loader refuses it too: ${problems.join('\n')}`);
  // The provenance and the tools' reference are outside the hash: editing either moves no pack hash.
  const provenance = problemsWith((given) => {
    given.inventory.entries[i].provenance.by = `${given.inventory.entries[i].provenance.by} (edited)`;
  });
  assert.ok(!provenance.some((p) => p.startsWith('hash: ')), provenance.join('\n'));
});


// S2-C (hub #317): schema 3, inventory version 3 and the route-identity
// conventions (A1.1). Each decoy asserts the rule that fails by its name.

const SOCRATA_ID = 'socrata-mcp-server@https://github.com/npstorey/socrata-mcp-server';
/** The design's §2.5 table, as version 3 states it. */
const API = {
  socrata: { platform: 'socrata' },
  'data-commons': { platform: 'data-commons', host: 'api.datacommons.org' },
  'boston-opencontext': { platform: 'ckan', host: 'data.boston.gov' },
  'nyc-charter': { platform: 'bundled-data' },
  'nyc-checkbook': { platform: 'custom-api', host: 'www.checkbooknyc.com' },
  'nyc-record': { platform: 'socrata', host: 'data.cityofnewyork.us', dataset: 'dg92-zbpx' },
  'nys-legislation': { platform: 'custom-api', host: 'legislation.nysenate.gov' },
  // Since version 4 (CKAN-1 P2, hub issue 314); version 5 retires version 4's Boston pack over it.
  'ckan-server': { platform: 'ckan' },
};
const CAPTURE = JSON.parse(readFileSync(join(REPO, 'packages/civic-typed-router/src/__fixtures__/socrata-tools.json'), 'utf8'));
const captured = (name) => CAPTURE.tools.find((t) => t.name === name);

/** The pack's position, and the pack changed by `change` with its hash restated. */
const PACK = () => packIndexes()[0];
const withPack = (given, change) => {
  const pack = given.inventory.entries[PACK()];
  change(pack, given.inventory);
  pack.hash = router.packHash(pack);
};

test("A1.1: the repository inventory holds each entry of the router's code list (civic-inventory/4 since version 6), each with its api; the pack over the Socrata entry by id, pinned, derived from the dedicated server, with the owed names", () => {
  const { inventory } = inputs();
  assert.equal(inventory.schema, 'civic-inventory/4');
  assert.deepEqual(Object.keys(API), router.CIVIC_MANIFEST.map((e) => e.sourceId), "the table states an api for each entry of the router's code list");
  const listed = inventory.entries.filter((e) => Object.hasOwn(API, e.sourceId));
  assert.deepEqual(listed.map((e) => [e.sourceId, e.api]), Object.entries(API));
  const pack = inventory.entries[PACK()];
  assert.equal(inventory.entries[0].id, SOCRATA_ID);
  assert.equal(pack.base, SOCRATA_ID);
  assert.deepEqual(pack.basePins, [
    {
      serverName: CAPTURE.initialize.serverInfo.name,
      serverVersion: CAPTURE.initialize.serverInfo.version,
      tools: { get_data: router.mcpToolSchemaSha256(captured('get_data')), fetch: router.mcpToolSchemaSha256(captured('fetch')) },
    },
  ]);
  assert.equal(pack.version, '1.2');
  assert.equal(pack.displayName, 'NYC City Record');
  assert.equal(pack.prompt.lockMention, 'City Record for New York City notices');
  assert.deepEqual(pack.derivedFrom, [
    {
      id: '@betanyc/nyc-record-mcp@https://github.com/BetaNYC/nyc-record-mcp',
      version: '1.1.0',
      commit: '6c52a5353381592713678caa109870d1e912c858',
      file: 'dist/city-record.js',
      fileSha256: '622edb9fb6263b9a3ad40a20415f4b409d652c2531bf4dbbf7cfac619e2b0512',
      sourceUrl: 'https://www.npmjs.com/package/@betanyc/nyc-record-mcp/v/1.1.0',
    },
  ]);
  for (const entry of inventory.entries) {
    for (const member of ['file', 'commit', 'fileSha256']) assert.equal(Object.hasOwn(entry.provenance, member), false, `${entry.sourceId}: provenance.${member}`);
  }
});

test("decoy (A1.1): a pack whose base is the Socrata entry's sourceId fails the load by name", () => {
  const problems = problemsWith((given) => withPack(given, (pack) => (pack.base = 'socrata')));
  assert.ok(problems.some((p) => p.startsWith('load: manifestFromInventory: nyc_record: base: "socrata" is a sourceId; ')), problems.join('\n'));
});

test('decoy (A1.1): a duplicate id, a duplicate sourceId and a duplicate alias each fail the uniqueness rule by name', () => {
  const id = problemsWith((given) => (given.inventory.entries[4].id = given.inventory.entries[3].id));
  assert.ok(id.includes(`unique: id "${inputs().inventory.entries[3].id}" is stated by entries[3] (nyc_charter) and entries[4] (nyc_checkbook)`), id.join('\n'));
  const sourceId = problemsWith((given) => (given.inventory.entries[2].sourceId = 'data-commons'));
  assert.ok(sourceId.includes('unique: sourceId "data-commons" is stated by entries[1] (data_commons) and entries[2] (boston_opencontext)'), sourceId.join('\n'));
  const alias = problemsWith((given) => (given.inventory.entries[6].alias = 'nyc_checkbook'));
  assert.ok(alias.includes('unique: alias "nyc_checkbook" is stated by entries[4] (nyc_checkbook) and entries[6] (nyc_checkbook)'), alias.join('\n'));
});

test('decoy (A1.1): a pack with no basePins fails the schema and the load by name', () => {
  const problems = problemsWith((given) => withPack(given, (pack) => delete pack.basePins));
  assert.ok(problems.includes(`schema: .entries[${PACK()}] should have required property 'basePins'`), problems.join('\n'));
  assert.ok(problems.some((p) => p.startsWith('load: manifestFromInventory: nyc_record: basePins: is missing')), problems.join('\n'));
});

test("decoy (A1.1): a pack whose api.host differs from its filter.portal fails the load by name", () => {
  const problems = problemsWith((given) => withPack(given, (pack) => (pack.api = { ...pack.api, host: 'data.cityofchicago.org' })));
  assert.ok(problems.some((p) => p.startsWith('load: manifestFromInventory: nyc_record: api.host: is "data.cityofchicago.org"; ')), problems.join('\n'));
});

test('decoy (A1.1): a server entry with no tools that no pack names fails the empty-tools rule by name; one a pack names passes it', () => {
  const unnamed = problemsWith((given) => (given.inventory.entries[1].toolsRef.toolNames = []));
  assert.ok(unnamed.includes('tools: data_commons: toolsRef.toolNames is empty, and no pack names this entry as its base'), unnamed.join('\n'));
  assert.ok(!unnamed.some((p) => p.startsWith('schema: ')), `the schema admits it: ${unnamed.join('\n')}`);
  // The Socrata entry, the pack's base, may list none (CKAN-1's case); its kind's schemas then fail the load, not this rule.
  const named = problemsWith((given) => (given.inventory.entries[0].toolsRef.toolNames = []));
  assert.ok(!named.some((p) => p.startsWith('tools: ')), named.join('\n'));
});

test('decoy (A1.1): a version-2 file fails the schema by name', () => {
  const problems = problemsWith((given) => {
    const v2 = given.inventory;
    v2.schema = 'civic-inventory/2';
    for (const entry of v2.entries) delete entry.api;
    const pack = v2.entries[PACK()];
    pack.base = 'socrata';
    delete pack.basePins;
    const from = pack.derivedFrom?.[0] ?? pack.provenance;
    delete pack.derivedFrom;
    Object.assign(pack.provenance, { file: from.file, commit: from.commit, fileSha256: from.fileSha256 });
    pack.hash = router.packHash(pack);
  });
  for (const expected of [
    '/schema should be equal to constant',
    `/entries[0] should have required property 'api'`,
    `/entries[${PACK()}] should have required property 'basePins'`,
    `/entries[${PACK()}].provenance should NOT have additional properties`,
  ]) {
    assert.ok(problems.some((p) => p.startsWith('schema: ') && p.replace('schema: .', '/').startsWith(expected)), `${expected}:\n${problems.join('\n')}`);
  }
});


// CKAN-1 P2 (hub issue 314) added the hosted CKAN server and a Boston pack over
// it in version 4; CKAN-2 P2 (hub issue 329) retires the pack in version 5, and
// the server offers seven of its own tools. Each decoy fails by its rule's name.

const CKAN_SERVER_ID = '@aborruso/ckan-mcp-server@https://github.com/npstorey/ckan-mcp-server';
const SEVEN = [
  'ckan_package_search',
  'ckan_find_relevant_datasets',
  'ckan_package_show',
  'ckan_list_resources',
  'ckan_datastore_search',
  'ckan_datastore_search_sql',
  'ckan_status_show',
];
/** The CKAN server's position in the file. */
const CKAN_SERVER = () => inputs().inventory.entries.findIndex((entry) => entry.sourceId === 'ckan-server');
const ckanLoad = (problems, rest) => problems.some((p) => p.startsWith(`load: manifestFromInventory: ${rest}`));

test("A8: version 5 holds the CKAN server last of the eight (version 7 too), offering the seven (its capture named, the hash of the router's schemas), its guidance embedded, and no Boston pack", () => {
  const { inventory } = inputs();
  assert.match(inventory.version, /^\d{4}-\d{2}-\d{2}\.[1-9]\d*$/);
  const server = inventory.entries.filter((e) => Object.hasOwn(API, e.sourceId)).at(-1);
  assert.deepEqual([server.kind, server.sourceId, server.serverType, server.alias], ['server', 'ckan-server', 'ckan', 'ckan']);
  assert.equal(server.id, CKAN_SERVER_ID);
  assert.deepEqual(server.toolsRef, {
    toolNames: SEVEN,
    sha256: router.toolsSha256(router.CKAN_SERVER_ENTRY.tools),
    fixture: 'packages/civic-typed-router/src/__fixtures__/ckan-tools.json',
  });
  assert.deepEqual(server.guidanceRef, { kind: 'embedded' });
  assert.equal(inventory.entries.some((entry) => entry.sourceId === 'boston-ckan' || entry.alias === 'boston'), false, 'the pack is retired, and boston unassigned');
  assert.equal(router.retiredPack('boston-ckan@https://data.boston.gov')?.base, 'ckan-server', 'a record naming the pack reads through the router');
});

test("decoy (version 5): version 4's Boston pack, put back over the CKAN server, fails the load by name: the ckan kind takes no pack", () => {
  const problems = problemsWith((given) => {
    const pack = {
      kind: 'pack',
      id: 'boston-ckan@https://data.boston.gov',
      alias: 'boston',
      sourceId: 'boston-ckan',
      displayName: 'Analyze Boston',
      description: 'A pack over the hosted CKAN server.',
      freshness: 'Live.',
      base: CKAN_SERVER_ID,
      basePins: [{ serverName: 'ckan-mcp-server', serverVersion: '0.4.139', tools: Object.fromEntries(SEVEN.slice(0, 6).map((name) => [name, 'a'.repeat(64)])) }],
      filter: { server_url: 'https://data.boston.gov' },
      api: { platform: 'ckan', host: 'data.boston.gov' },
      version: '1.0',
      place: { country: 'US', level: 'local', names: ['Boston'] },
      categories: ['311-service-requests'],
      author: 'A curator',
      publisher: 'A curator',
      provenance: { addedOn: '2026-11-13', from: 'hand', by: 'a decoy', sourceUrl: 'https://data.boston.gov' },
    };
    pack.hash = router.packHash(pack);
    given.inventory.entries.push(pack);
  });
  assert.ok(ckanLoad(problems, 'boston: base: the kind of '), problems.join('\n'));
  assert.ok(problems.some((p) => p.endsWith('(ckan) takes no pack')), problems.join('\n'));
});

test("decoy (version 5): the CKAN server entry stating version 4's guidanceRef none fails the load by name", () => {
  const problems = problemsWith((given) => (given.inventory.entries[CKAN_SERVER()].guidanceRef = { kind: 'none' }));
  assert.ok(ckanLoad(problems, 'ckan: guidanceRef.kind: is "none"; this source\'s guidance is embedded'), problems.join('\n'));
});

test("decoy (version 5): the CKAN server entry naming six of the seven fails the load by name", () => {
  const problems = problemsWith((given) => (given.inventory.entries[CKAN_SERVER()].toolsRef.toolNames = SEVEN.slice(0, 6)));
  assert.ok(ckanLoad(problems, 'ckan: toolsRef.toolNames: '), problems.join('\n'));
});

test('decoy (version 5): the CKAN server entry with no tools, and no pack naming it, fails the empty-tools rule (rule 8) by name', () => {
  const problems = problemsWith((given) => (given.inventory.entries[CKAN_SERVER()].toolsRef.toolNames = []));
  assert.ok(problems.includes('tools: ckan: toolsRef.toolNames is empty, and no pack names this entry as its base'), problems.join('\n'));
});


// S6a A1 (hub issue 346): schema 4, inventory version 6, and a hundred-entry
// version. Each decoy fails by its rule's name.

/** The curated members each later version's reads changed, read by read, by
 *  the entry's sourceId: version 8's two (S6a's curated revision), version
 *  9's one (the Data Commons server's v2 tools, hub issue 255), version 10's
 *  four (the category general, hub issue 371), version 11's one (the Data
 *  Commons server's description, hub issue 379), version 12's one (the
 *  Socrata server's description, hub issue 409), version 14's two (NYC
 *  Checkbook's pin and guidance, hub issue 419, and the Data Commons server's
 *  description, hub issue 418) and version 15's three (NYC Charter's pin, NYS
 *  Open Legislation's pin, guidance and words, and those two's and NYC
 *  Checkbook's MCP Registry names, hub issue 420), the eight's only reads. */
const LATER_READS = {
  socrata: [['freshness'], ['categories'], ['description']],
  'nyc-record': [['freshness', 'freshnessSource']],
  'data-commons': [['toolsRef'], ['categories'], ['description'], ['description']],
  'boston-opencontext': [['categories']],
  'ckan-server': [['categories']],
  'nyc-charter': [['freshness', 'freshnessSource', 'hostings', 'registry', 'toolsRef']],
  'nyc-checkbook': [['freshnessSource', 'guidanceRef', 'hostings', 'toolsRef'], ['registry']],
  'nys-legislation': [['description', 'freshness', 'freshnessSource', 'guidanceRef', 'hostings', 'registry', 'toolsRef']],
};

test("S6a A1: version 6 is schema 4: its eight entries carry no generated column, and no read but version 8's two, version 9's one, version 10's four, version 11's one, version 12's one, version 14's two and version 15's three; a version-5 file (schema 3) fails the schema by name", () => {
  const { inventory } = inputs();
  assert.equal(inventory.schema, 'civic-inventory/4');
  assert.equal(inputs().schema.$id, 'civic-inventory/4');
  for (const entry of inventory.entries.filter((e) => Object.hasOwn(API, e.sourceId))) {
    assert.equal(Object.hasOwn(entry, 'generated'), false, `${entry.sourceId}: no generated column`);
    if (Object.hasOwn(LATER_READS, entry.sourceId)) {
      assert.deepEqual(entry.provenance.read.map((r) => r.changed), LATER_READS[entry.sourceId], `${entry.sourceId}: its later reads`);
    } else {
      assert.equal(Object.hasOwn(entry.provenance, 'read'), false, `${entry.sourceId}: no read`);
    }
  }
  const v5 = problemsWith((given) => (given.inventory.schema = 'civic-inventory/3'));
  assert.ok(v5.some((p) => p.startsWith('schema: .schema should be equal to constant')), v5.join('\n'));
});

test("S6a A1: schema 4 admits an entry's generated columns and a read, and the pack's hash leaves the generated columns out", () => {
  const generated = { refreshedOn: '2026-12-08', from: 'portal-catalog', sourceUrl: 'https://data.cityofnewyork.us/api/catalog/v1', datasetCount: '2900', status: 'active' };
  const read = [{ by: 'a curator', readOn: '2026-12-08', changed: ['displayName', 'place.names'] }];
  const problems = problemsWith((given) => {
    const pack = given.inventory.entries[PACK()];
    pack.generated = generated;
    pack.provenance.read = read;
    given.inventory.entries[0].generated = { refreshedOn: '2026-12-08', from: 'registry', sourceUrl: 'https://registry.example.org', latestVersion: '0.9.3', remotes: ['https://mcp.example.org/mcp'] };
    given.sha256Text = `${router.sha256Hex(router.canonicalJson(given.inventory))}\n`;
  });
  assert.deepEqual(problems, [], 'the stated hash still holds: generated is outside it');
  const pack = structuredClone(inputs().inventory.entries[PACK()]);
  const before = router.packHash(pack);
  pack.generated = generated;
  assert.equal(router.packHash(pack), before);
  // A generated column outside its form fails the schema by name.
  const count = problemsWith((given) => (given.inventory.entries[PACK()].generated = { ...generated, datasetCount: '02900' }));
  assert.ok(count.some((p) => p.startsWith(`schema: .entries[${PACK()}].generated.datasetCount should match pattern`)), count.join('\n'));
  const extra = problemsWith((given) => (given.inventory.entries[PACK()].generated = { ...generated, description: 'a curated line' }));
  assert.ok(extra.some((p) => p.startsWith(`schema: .entries[${PACK()}].generated should NOT have additional properties`)), extra.join('\n'));
});

test('the category general (hub issue 371): the schema admits it alone, on a server entry and on a pack, and refuses it beside another value by name', () => {
  const schemaProblems = (i, categories) => problemsWith((given) => (given.inventory.entries[i].categories = categories)).filter((p) => p.startsWith('schema: '));
  for (const i of [1, PACK()]) {
    assert.deepEqual(schemaProblems(i, ['education', 'health']), [], 'a control: two other values');
    assert.deepEqual(schemaProblems(i, ['general']), []);
    for (const both of [['general', 'health'], ['health', 'general'], ['education', 'general', 'health']]) {
      const problems = schemaProblems(i, both);
      assert.ok(problems.includes(`schema: .entries[${i}].categories should NOT have more than 1 items`), `${both}: ${problems.join('\n')}`);
      assert.ok(!problems.some((p) => p.includes('should be equal to one of the allowed values')), `${both}: each value is in the vocabulary: ${problems.join('\n')}`);
    }
  }
});

test('decoy (rule 9): a read that names a generated column, the provenance or the hash fails by name; one naming curated columns passes', () => {
  for (const name of ['generated', 'generated.datasetCount', 'provenance.by', 'hash']) {
    const problems = problemsWith((given) => (given.inventory.entries[PACK()].provenance.read = [{ by: 'a curator', readOn: '2026-12-08', changed: ['description', name] }]));
    assert.ok(problems.includes(`read: nyc_record: provenance.read[0].changed names ${JSON.stringify(name)}, which is not a curated column`), `${name}: ${problems.join('\n')}`);
  }
  const curated = problemsWith((given) => (given.inventory.entries[PACK()].provenance.read = [{ by: 'a curator', readOn: '2026-12-08', changed: ['description', 'place.names'] }, { by: 'the owner', readOn: '2026-12-09', changed: [] }]));
  assert.ok(!curated.some((p) => p.startsWith('read: ')), curated.join('\n'));
  const missing = problemsWith((given) => (given.inventory.entries[PACK()].provenance.read = [{ by: 'a curator', readOn: '2026-12-08' }]));
  assert.ok(missing.some((p) => p.startsWith(`schema: .entries[${PACK()}].provenance.read[0] should have required property 'changed'`)), missing.join('\n'));
});

test("S6a A1-3: a server entry its kind has no code for passes the check, held; heldLines names it after the repository inventory's own (version 7: City Record's dedicated server)", () => {
  const own = heldLines(inputs());
  assert.deepEqual(own.map((line) => line.split(':')[1].trim()), seededHeld().map((e) => `${e.alias} (${e.sourceId})`));
  const given = inputs();
  const held = { ...structuredClone(given.inventory.entries[1]), id: 'held-remote@https://example.org/mcp', alias: 'held_remote', sourceId: 'held-remote' };
  given.inventory.entries.push(held);
  given.sha256Text = `${router.sha256Hex(router.canonicalJson(given.inventory))}\n`;
  assert.deepEqual(inventoryProblems(given), []);
  assert.deepEqual(heldLines(given), [...own, 'held: held_remote (held-remote): sourceId: the mcp-remote kind has no code for "held-remote" (it knows data-commons, boston-opencontext); the router offers it nowhere']);
});

test("S6a A1-7: a hundred-entry version (the eight, then portal-only Socrata packs) passes every rule: the schema, strings only, its hash, its version and changelog line, the packs' hashes, the load, uniqueness and the empty-tools rule", () => {
  const given = inputs();
  const doc = hundredInventory({
    file: given.inventory,
    codeIds: router.CIVIC_MANIFEST.map((e) => e.id),
    router,
    capture: CAPTURE,
  });
  assert.equal(doc.entries.length, HUNDRED);
  const problems = inventoryProblems({
    ...given,
    inventory: doc,
    sha256Text: `${router.sha256Hex(router.canonicalJson(doc))}\n`,
    changelog: `${given.changelog}- \`${doc.version}\`: a hundred-entry test version.\n`,
    toolsFiles: {}, // the eight are code and the packs name none
  });
  assert.deepEqual(problems, []);
  assert.deepEqual(heldLines({ ...given, inventory: doc, toolsFiles: {} }), []);
});


// S6a A2 (hub issue 346): A2-4, no entry a reader signs in to. The schema
// names the kind (civic-inventory/4's authentication.kind enum), so the
// refusal is the check's own rule.

test("decoy (A2-4): an entry stating authentication.kind reader-sign-in fails by name; the schema admits the kind, so the rule is the check's; the repository inventory states none", () => {
  const problems = problemsWith((given) => (given.inventory.entries[1].authentication = { kind: 'reader-sign-in' }));
  assert.ok(
    problems.includes('authentication: data_commons: states authentication.kind "reader-sign-in"; the inventory holds no entry that asks a reader to sign in (hub issue 346, A2-4)'),
    problems.join('\n'),
  );
  assert.ok(!problems.some((p) => p.startsWith('schema: ')), `the schema admits it: ${problems.join('\n')}`);
  const kinds = inputs().inventory.entries.map((entry) => entry.authentication?.kind ?? 'unstated');
  assert.ok(kinds.includes('instance-key'), `a control: the file states a kind (${kinds.join(', ')})`);
  assert.ok(!kinds.includes('reader-sign-in'), kinds.join(', '));
});


// S6a A2 (hub issue 346): City Record's dedicated server, written in schema 4
// as a held entry (inventory/sources/nyc-record-server.json), tested here in a
// copy of the repository file; A2b's version carries it.

const HELD_PATH = 'inventory/sources/nyc-record-server.json';
const HELD = () => JSON.parse(readFileSync(join(REPO, HELD_PATH), 'utf8'));
/** Every held entry, from the source files the inventory's seed names; City Record's is one. */
function seededHeld() {
  const seed = JSON.parse(readFileSync(join(REPO, 'inventory/sources/version-seed.json'), 'utf8'));
  assert.ok(seed.held.includes(HELD_PATH), "a control: the seed names City Record's dedicated server");
  return seed.held.map((path) => JSON.parse(readFileSync(join(REPO, path), 'utf8')));
}
/** The repository inputs holding the held server: the file as it is when it
 *  holds it (A2b's version), else the file with it after the entries, the
 *  hash restated. */
const withHeld = () => {
  const given = inputs();
  const held = HELD();
  const found = given.inventory.entries.find((entry) => entry.id === held.id);
  if (found) {
    assert.deepEqual(found, held, 'the file holds the held server as its file states it');
    return given;
  }
  given.inventory.entries.push(held);
  given.sha256Text = `${router.sha256Hex(router.canonicalJson(given.inventory))}\n`;
  return given;
};
const HELD_LINE = 'held: nyc_record_server (nyc-record-server): sourceId: the npm-package kind has no code for "nyc-record-server" (it knows nyc-charter, nyc-checkbook, nys-legislation); the router offers it nowhere';

test("S6a A2: City Record's dedicated server keeps version 1's id, which the pack's derivedFrom names, takes sourceId nyc-record-server and alias nyc_record_server, and states an api", () => {
  const held = HELD();
  const pack = inputs().inventory.entries.find((entry) => entry.sourceId === 'nyc-record');
  assert.equal(held.kind, 'server');
  assert.equal(held.id, '@betanyc/nyc-record-mcp@https://github.com/BetaNYC/nyc-record-mcp');
  assert.equal(held.id, pack.derivedFrom[0].id);
  assert.deepEqual([held.sourceId, held.alias, held.serverType], ['nyc-record-server', 'nyc_record_server', 'npm-package']);
  assert.deepEqual(held.api, { platform: 'socrata', host: 'data.cityofnewyork.us', dataset: 'dg92-zbpx' });
  assert.deepEqual(held.configuration, { addressVariable: 'NYC_RECORD_HOSTING', requirement: 'optional' });
  assert.equal(held.consentDefault, 'on');
  assert.deepEqual(held.guidanceRef, { kind: 'none' });
  assert.equal(held.toolsRef.toolNames.length, 7);
  assert.equal(held.toolsRef.sha256, '29d8a4a27d67db62324b36a36bb8325a92c68c63fd2236ed5aff11494efae147');
  assert.equal(held.toolsRef.fixture, 'packages/civic-typed-router/src/__fixtures__/nyc-record-tools.json');
  assert.ok(readFileSync(join(REPO, held.toolsRef.fixture), 'utf8').length > 0, 'the capture is still in the router fixtures');
  for (const member of ['id', 'sourceId', 'alias']) {
    const others = withHeld().inventory.entries.filter((entry) => entry.id !== held.id);
    assert.ok(!others.some((entry) => entry[member] === held[member]), `${member} is held by no other entry`);
  }
});

test("S6a A2: in a copy of the file, the held server passes every rule, schema 4 included, and the check prints its held line", () => {
  const given = withHeld();
  assert.deepEqual(inventoryProblems(given), []);
  const lines = heldLines(given);
  assert.ok(lines.includes(HELD_LINE), lines.join('\n'));
  assert.equal(lines.length, seededHeld().length, 'no line but those of the held entries the seed names');
  const manifest = router.manifestFromInventory(given.inventory, router.civicKinds({ toolsFiles: given.toolsFiles }));
  assert.deepEqual(router.heldEntries(manifest).map((h) => h.sourceId), seededHeld().map((e) => e.sourceId));
});

test('S6a A2: the held server is not-configured in sourcesOffered in every configuration A1 uses, NYC_RECORD_HOSTING set included, and isSourceOffered is false', () => {
  const given = withHeld();
  const loaded = router.createCivicRouter(router.manifestFromInventory(given.inventory, router.civicKinds({ toolsFiles: given.toolsFiles })));
  const configurations = {
    unset: {},
    socrata: { SOCRATA_MCP_URL: 'https://socrata-mcp.example.org' },
    'every source': {
      SOCRATA_MCP_URL: 'https://socrata-mcp.example.org',
      BOSTON_OPENCONTEXT_MCP_URL: 'https://boston-mcp.example.org/mcp',
      NYC_CHARTER_HOSTING: 'sandbox',
      NYC_CHECKBOOK_HOSTING: 'sandbox',
      NYS_LEGISLATION_HOSTING: 'sandbox',
    },
    ckan: { CKAN_MCP_URL: 'https://ckan.example.org/mcp', SOCRATA_MCP_URL: 'https://socrata-mcp.example.org' },
    'NYC_RECORD_HOSTING set': { SOCRATA_MCP_URL: 'https://socrata-mcp.example.org', NYC_RECORD_HOSTING: 'sandbox' },
    'NYC_RECORD_HOSTING alone': { NYC_RECORD_HOSTING: 'sandbox' },
  };
  for (const [name, env] of Object.entries(configurations)) {
    const configured = router.readMcpEnv(env);
    for (const selection of [undefined, ['nyc-record-server'], ['nyc-record-server', 'socrata']]) {
      const row = loaded.sourcesOffered(configured, selection).find((r) => r.sourceId === 'nyc-record-server');
      assert.deepEqual(row, { sourceId: 'nyc-record-server', alias: 'nyc_record_server', reason: 'not-configured' }, `${name}, ${JSON.stringify(selection)}`);
    }
    assert.equal(loaded.isSourceOffered(configured, 'nyc-record-server'), false, name);
  }
});


// Tools as data (router 0.14.0; hub issue 379): an entry names its tools file
// (`toolsRef.file`), the file lies in `inventory/tools/`, and a hosted
// source's switch has the one form. The source is invented; no released
// version holds it.

/** The repository's inputs with the invented source and its tools file added,
 *  then changed by `change`, the hash restated. */
const withDataSource = (change = () => {}) =>
  problemsWith((given) => {
    given.inventory.entries.push(exampleEntry(router));
    given.toolsFiles[EXAMPLE_TOOLS_PATH] = exampleToolsFile();
    change(given, given.inventory.entries.at(-1));
    given.sha256Text = `${router.sha256Hex(router.canonicalJson(given.inventory))}\n`;
  });

test('tools as data: a source whose tools file is there and matches passes, held by nothing, numbers and booleans in its schemas included', () => {
  assert.deepEqual(withDataSource(), []);
  const given = inputs();
  given.inventory.entries.push(exampleEntry(router));
  given.toolsFiles[EXAMPLE_TOOLS_PATH] = exampleToolsFile();
  assert.deepEqual(heldLines(given), heldLines(inputs()), 'the added source is not held');
});

test('decoy: a tools file an entry names and the directory lacks fails by name', () => {
  const problems = withDataSource((given) => delete given.toolsFiles[EXAMPLE_TOOLS_PATH]);
  assert.ok(problems.includes('tools-file: example_widgets: names inventory/tools/example-widgets.json, which is not there'), problems.join('\n'));
  assert.ok(problems.some((p) => p.startsWith('load: manifestFromInventory: example_widgets: toolsRef.file: ')), 'the loader refuses it too');
});

test('decoy: a file in the directory that no entry names fails by name', () => {
  for (const path of ['tools/other.json', 'tools/README.md']) {
    const problems = withDataSource((given) => (given.toolsFiles[path] = undefined));
    assert.deepEqual(problems, [`tools-file: inventory/${path}: no entry names this file (toolsRef.file)`]);
  }
});

test('decoy: a tools file that differs from its entry fails the load by name', () => {
  const version = withDataSource((given) => (given.toolsFiles[EXAMPLE_TOOLS_PATH].version = '1.2.4'));
  assert.deepEqual(version, [`load: manifestFromInventory: example_widgets: toolsRef.file: tools/example-widgets.json: version is "1.2.4"; the entry's hosting pins "1.2.3"`]);
  const text = withDataSource((given) => (given.toolsFiles[EXAMPLE_TOOLS_PATH].tools[1].description = 'Another text.'));
  assert.equal(text.length, 1, text.join('\n'));
  assert.ok(text[0].startsWith('load: manifestFromInventory: example_widgets: toolsRef.sha256: '), text[0]);
});

test("decoy: a hosted source's switch of another form, or of another entry, fails by name, on a held entry too", () => {
  const other = withDataSource((given, entry) => (entry.configuration.addressVariable = 'EXAMPLE_WIDGETS_URL'));
  assert.ok(other.includes('switch: example_widgets: configuration.addressVariable "EXAMPLE_WIDGETS_URL" is not upper-case words joined by single underscores ending in _HOSTING'), other.join('\n'));
  const held = problemsWith((given) => (given.inventory.entries.find((e) => e.sourceId === 'nyc-record-server').configuration.addressVariable = 'PATH'));
  assert.ok(held.some((p) => p.startsWith('switch: nyc_record_server: configuration.addressVariable "PATH" ')), held.join('\n'));
  const shared = withDataSource((given, entry) => (entry.configuration.addressVariable = 'NYC_CHARTER_HOSTING'));
  assert.deepEqual(shared, ['switch: NYC_CHARTER_HOSTING is stated by nyc_charter and example_widgets; a switch turns on one source']);
});

test('decoy: a toolsRef.file of another form fails the schema by name', () => {
  for (const file of ['tools/Example.json', '../tools/example-widgets.json', 'tools/a/b.json', 'https://example.org/tools.json']) {
    const problems = withDataSource((given, entry) => (entry.toolsRef.file = file));
    assert.ok(problems.some((p) => p.startsWith('schema: ') && p.includes('.toolsRef.file should match pattern')), `${file}: ${problems.join('\n')}`);
  }
});

test("the repository's tools files are read from inventory/tools, each under the path an entry names it by", () => {
  const { inventory, toolsFiles } = inputs();
  assert.deepEqual(Object.keys(toolsFiles).sort(), inventory.entries.flatMap((entry) => entry.toolsRef?.file ?? []).sort());
  const root = mkdtempSync(join(tmpdir(), 'inventory-'));
  try {
    assert.deepEqual(readToolsFiles(root), {}, 'no directory: no file');
    mkdirSync(join(root, 'inventory/tools'), { recursive: true });
    writeFileSync(join(root, 'inventory/tools/a.json'), '{"schema":"civic-tools/1"}');
    writeFileSync(join(root, 'inventory/tools/notes.txt'), 'x');
    assert.deepEqual(readToolsFiles(root), { 'tools/a.json': { schema: 'civic-tools/1' }, 'tools/notes.txt': undefined });
    writeFileSync(join(root, 'inventory/tools/b.json'), '{');
    assert.throws(() => readToolsFiles(root), /inventory\/tools\/b\.json is not JSON/);
  } finally {
    rmSync(root, { recursive: true });
  }
});
