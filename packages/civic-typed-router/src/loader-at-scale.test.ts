// The loader at scale (S6a A1, hub issue 346; router 0.13.0).
//
//   A1-1  A router built over an inventory that holds a portal-only Socrata
//         pack absent from the router's code reads that pack as it reads
//         City Record, in each of two configurations: with the Socrata
//         address set, offered, and keyed by the Socrata address
//         (`router.configuredSources`); with it unset, the pack's reason and
//         key equal City Record's.
//   A1-2  Under a one-portal lock that names another portal, the same pack
//         is `not-configured`, has no key, and is in no list: the directory,
//         `load_source`'s choices, the composed prompt, the lock text's other
//         sources, the search's hits and the offered tools; as City Record
//         is. Every Socrata pack the document holds keeps its offer under a
//         lock to its own portal and loses it under a lock to another.
//   A1-3  An inventory holding a server entry whose kind has no code for it
//         loads; the entry is held (`held`, `heldEntries`), is in no list the
//         model reads, and is `not-configured` in `sourcesOffered`. One case
//         per kind with code tables (socrata, mcp-remote, npm-package, ckan).
//         A pack over a held server is refused.
//   A1-4  For today's eight every output is what it was: the routers over the
//         code list and over the code list's entries as loaded give the same
//         outputs in the configurations A1-1 and A1-2 name, and
//         `router.configuredSources` is the free `configuredSources`, key for
//         key and in its order. (The goldens: `router-goldens.test.ts` and
//         `inventory.test.ts`'s A0.2, unchanged.)
//   A1-6  A loaded entry's `place` is its file entry's; the members a loaded
//         entry carries beyond the code list's are `place` and `api`, and no
//         other.
//
// The file is read here, by the test; the loader and the kinds read no file.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  CIVIC_MANIFEST,
  civicKinds,
  civicRouter,
  configuredSources,
  createCivicRouter,
  heldEntries,
  InventoryLoadError,
  manifestFromInventory,
  mcpToolSchemaSha256,
  packHash,
  readMcpEnv,
  type CivicManifest,
  type CivicRouter,
  type InventoryDocument,
  type InventoryPackEntry,
  type McpListedTool,
  type McpRegistryEnv,
} from './index.ts';
import { REPOSITORY_TOOLS_FILES } from './__fixtures__/repository-tools.mjs';

const SRC = dirname(fileURLToPath(import.meta.url));
const REPO = join(SRC, '..', '..', '..');
const readInventory = (): InventoryDocument => JSON.parse(readFileSync(join(REPO, 'inventory', 'civic-inventory.json'), 'utf8'));
const FILE = readInventory();
/** The civic kinds, given the repository's tools files. */
const KINDS = civicKinds({ toolsFiles: REPOSITORY_TOOLS_FILES });
const CAPTURE: { initialize: { serverInfo: { name: string; version: string } }; tools: McpListedTool[] } = JSON.parse(
  readFileSync(join(SRC, '__fixtures__', 'socrata-tools.json'), 'utf8'),
);

const entryIn = (doc: InventoryDocument, sourceId: string) => {
  const entry = doc.entries.find((e) => e.sourceId === sourceId);
  assert.ok(entry, `the inventory holds ${sourceId}`);
  return entry;
};
const SOCRATA_ID = entryIn(FILE, 'socrata').id;
/** The code list's entries of a loaded manifest, by `id`, in its order. */
const codeListOf = (manifest: CivicManifest): CivicManifest => CIVIC_MANIFEST.flatMap((code) => manifest.filter((entry) => entry.id === code.id));

const TODAY = '2026-12-08';
const SOCRATA_URL = 'https://socrata-mcp.example.org';
const CHICAGO = 'data.cityofchicago.org';
const RECORD = 'nyc-record';

// --- The portal-only pack the code does not know ---------------------------------------

const PORTAL = 'data.seattle.gov';
const PACK = 'seattle-portal';
const PACK_ALIAS = 'seattle_portal';
const PACK_NAME = 'Seattle portal (a test pack)';
const PACK_MENTION = 'the Seattle test pack';

const pin = (name: string): string => mcpToolSchemaSha256(CAPTURE.tools.find((t) => t.name === name)!);

/** A portal-only pack over the Socrata server, on a portal other than City
 *  Record's, as A2's generator would write one; its hash its packHash. */
function portalPack(): InventoryPackEntry {
  const entry: InventoryPackEntry = {
    kind: 'pack',
    id: `${PACK}@https://${PORTAL}`,
    alias: PACK_ALIAS,
    sourceId: PACK,
    displayName: PACK_NAME,
    base: SOCRATA_ID,
    basePins: [{ serverName: CAPTURE.initialize.serverInfo.name, serverVersion: CAPTURE.initialize.serverInfo.version, tools: { get_data: pin('get_data'), search: pin('search'), fetch: pin('fetch') } }],
    filter: { portal: PORTAL },
    api: { platform: 'socrata', host: PORTAL },
    author: 'a test',
    version: '1.0',
    place: { country: 'US', level: 'local', names: ['Seattle'], portalDomain: PORTAL },
    categories: ['government-operations'],
    description: 'Every dataset on one Socrata portal, read through the Socrata server: a test pack.',
    freshness: 'Live: every call queries the portal when it is made.',
    prompt: { lockMention: PACK_MENTION },
    provenance: { addedOn: TODAY, from: 'hand', by: 'src/loader-at-scale.test.ts', sourceUrl: 'src/loader-at-scale.test.ts' },
  };
  return { ...entry, hash: packHash(entry) };
}

/** The file, then `extra`. */
const fileWith = (...extra: unknown[]): InventoryDocument => {
  const file = readInventory();
  return { ...file, entries: [...file.entries, ...(extra as InventoryDocument['entries'])] };
};

const WITH_PACK = createCivicRouter(manifestFromInventory(fileWith(portalPack()), KINDS));

const SET = readMcpEnv({ SOCRATA_MCP_URL: SOCRATA_URL });
const UNSET = readMcpEnv({});
const EVERY_SOURCE = readMcpEnv({
  SOCRATA_MCP_URL: SOCRATA_URL,
  BOSTON_OPENCONTEXT_MCP_URL: 'https://boston-mcp.example.org/mcp',
  NYC_CHARTER_HOSTING: 'sandbox',
  NYC_CHECKBOOK_HOSTING: 'sandbox',
  NYS_LEGISLATION_HOSTING: 'sandbox',
});
const locked = (configured: McpRegistryEnv, lockedPortal: string): McpRegistryEnv => ({ ...configured, lockedPortal });

const reasonOf = (router: CivicRouter, configured: McpRegistryEnv, sourceId: string) => router.sourcesOffered(configured).find((s) => s.sourceId === sourceId)?.reason;
const keyOf = (router: CivicRouter, configured: McpRegistryEnv, sourceId: string) => {
  const sources = router.configuredSources(configured);
  return Object.hasOwn(sources, sourceId) ? { key: sources[sourceId] } : 'no key';
};

// --- A1-1 -------------------------------------------------------------------------------

test("A1-1: with the Socrata address set, a loaded portal-only pack the code does not know is offered and keyed by the Socrata address, as City Record is", () => {
  assert.equal(reasonOf(WITH_PACK, SET, PACK), 'configured');
  assert.deepEqual(keyOf(WITH_PACK, SET, PACK), { key: SOCRATA_URL }, "the pack's key is the Socrata address");
  assert.deepEqual(keyOf(WITH_PACK, SET, PACK), keyOf(WITH_PACK, SET, RECORD), "City Record's key");
  assert.equal(reasonOf(WITH_PACK, SET, PACK), reasonOf(WITH_PACK, SET, RECORD));
  // Listed where City Record is listed.
  assert.ok(WITH_PACK.offeredSkillSources(SET).includes(PACK) && WITH_PACK.offeredSkillSources(SET).includes(RECORD));
  const choices = (WITH_PACK.aliasedLoadSourceTool({ configured: SET }).function.parameters as { properties: { alias: { enum: string[] } } }).properties.alias.enum;
  assert.ok(choices.includes(PACK_ALIAS) && choices.includes('nyc_record'), "load_source's choices");
});

test("A1-1: with the Socrata address unset, the pack's reason and key equal City Record's: offered (a required base), and no key", () => {
  assert.equal(reasonOf(WITH_PACK, UNSET, PACK), reasonOf(WITH_PACK, UNSET, RECORD));
  assert.equal(reasonOf(WITH_PACK, UNSET, PACK), 'configured');
  assert.deepEqual(keyOf(WITH_PACK, UNSET, PACK), keyOf(WITH_PACK, UNSET, RECORD));
  assert.equal(keyOf(WITH_PACK, UNSET, PACK), 'no key');
});

// --- A1-2 -------------------------------------------------------------------------------

test('A1-2: under a lock to another portal, the pack is not-configured, has no key and is in no list, as City Record is', async () => {
  const configured = locked(EVERY_SOURCE, CHICAGO);
  for (const [sourceId, alias, name, mention] of [
    [PACK, PACK_ALIAS, PACK_NAME, PACK_MENTION],
    [RECORD, 'nyc_record', 'NYC City Record', 'City Record for New York City notices'],
  ] as const) {
    assert.equal(reasonOf(WITH_PACK, configured, sourceId), 'not-configured', `${sourceId}: sourcesOffered`);
    assert.equal(keyOf(WITH_PACK, configured, sourceId), 'no key', `${sourceId}: no key`);
    assert.equal(WITH_PACK.isSourceOffered(configured, sourceId), false, `${sourceId}: isSourceOffered`);
    assert.ok(!WITH_PACK.offeredSkillSources(configured).includes(sourceId), `${sourceId}: offeredSkillSources`);
    assert.ok(!WITH_PACK.harnessDefinition({ configured, chosenBy: 'model', components: [] }).sources.includes(sourceId), `${sourceId}: the harness definition's sources`);
    // The directory, load_source's choices, the composed prompt.
    const directory = WITH_PACK.directoryPrompt({ configured, today: TODAY });
    assert.ok(!directory.includes(`\`${alias}\``) && !directory.includes(name), `${sourceId}: the directory`);
    const choices = (WITH_PACK.aliasedLoadSourceTool({ configured }).function.parameters as { properties: { alias: { enum: string[] } } }).properties.alias.enum;
    assert.ok(!choices.includes(alias), `${sourceId}: load_source's choices`);
    const input = { configured, today: TODAY, portal: CHICAGO, publicationHost: null, fetchPrompt: async () => 'Socrata guidance.', fetchInstructions: async () => null };
    for (const prompt of [await WITH_PACK.buildSystemPrompt(input), await WITH_PACK.aliasedBuildSystemPrompt(input), await WITH_PACK.aliasedInLoopSystemPrompt({ ...input, loaded: [sourceId, 'socrata'] })]) {
      assert.ok(!prompt.includes(name) && !prompt.includes(`${alias}__`), `${sourceId}: the composed prompt`);
    }
    // The lock text's other sources, through the configuration and as the argument alone.
    for (const text of [WITH_PACK.portalLockGuidance(CHICAGO, configured), WITH_PACK.aliasedPortalLockGuidance(CHICAGO, EVERY_SOURCE)]) {
      assert.ok(!text.includes(mention), `${sourceId}: the lock text`);
      assert.ok(text.includes('Data Commons'), 'the lock text names the other sources');
    }
    // The search's hits, with no space and with one.
    for (const space of [undefined, WITH_PACK.manifest.map((e) => e.sourceId), [sourceId]]) {
      const hits = WITH_PACK.searchSources({ configured, query: `${name} portal datasets notices`, ...(space ? { space } : {}) }).map((h) => h.sourceId);
      assert.ok(!hits.includes(sourceId), `${sourceId}: the search${space ? ' over a space' : ''}`);
    }
    // The offered tools, aliased and bare.
    const aliased = WITH_PACK.aliasedOfferedMcpTools(WITH_PACK.aliasedMcpToolsFor(CHICAGO), configured).map((t) => t.function.name);
    assert.ok(!aliased.some((n) => n.startsWith(`${alias}__`)), `${sourceId}: aliasedOfferedMcpTools`);
    const own = new Set<unknown>(WITH_PACK.manifest.find((e) => e.sourceId === sourceId)!.tools);
    assert.ok(!WITH_PACK.offeredMcpTools(WITH_PACK.mcpToolsFor(CHICAGO), configured).some((t) => own.has(t)), `${sourceId}: offeredMcpTools`);
  }
  // The decoy: unlocked, both are offered, found and keyed.
  for (const sourceId of [PACK, RECORD]) {
    assert.equal(reasonOf(WITH_PACK, EVERY_SOURCE, sourceId), 'configured');
    assert.deepEqual(keyOf(WITH_PACK, EVERY_SOURCE, sourceId), { key: SOCRATA_URL });
  }
  assert.ok(WITH_PACK.searchSources({ configured: EVERY_SOURCE, query: PACK_NAME }).some((h) => h.sourceId === PACK), 'unlocked, the pack is a hit');
});

test("A1-2: pack-lock.test.ts's loop over a file holding the pack: every Socrata pack keeps its offer under a lock to its own portal (written loosely too) and loses it under a lock to another", () => {
  const doc = fileWith(portalPack());
  const packs = doc.entries.filter((e) => e.kind === 'pack' && e.base === SOCRATA_ID) as InventoryPackEntry[];
  assert.ok(packs.some((p) => p.sourceId === PACK) && packs.some((p) => p.sourceId === RECORD));
  for (const pack of packs) {
    const portal = pack.filter.portal!;
    const another = portal === CHICAGO ? 'data.cityofnewyork.us' : CHICAGO;
    assert.equal(reasonOf(WITH_PACK, locked(EVERY_SOURCE, portal), pack.sourceId), 'configured', `${pack.sourceId}: its own portal`);
    assert.equal(reasonOf(WITH_PACK, locked(EVERY_SOURCE, ` ${portal.toUpperCase()} `), pack.sourceId), 'configured', `${pack.sourceId}: its own portal, written loosely`);
    assert.equal(reasonOf(WITH_PACK, locked(EVERY_SOURCE, another), pack.sourceId), 'not-configured', `${pack.sourceId}: another portal`);
  }
});

// --- A1-3 -------------------------------------------------------------------------------

/** A server entry of `serverType` whose kind has no code for its `sourceId`:
 *  a copy of the file's entry of that kind under new names. */
function unknownServer(serverType: string, from: string): Record<string, unknown> {
  const entry = structuredClone(entryIn(FILE, from)) as unknown as Record<string, unknown>;
  assert.equal(entry.serverType, serverType);
  return { ...entry, id: `held-${serverType}@https://example.org/held`, alias: `held_${serverType.replace('-', '_')}`, sourceId: `held-${serverType}`, displayName: `Held ${serverType} server` };
}
/** Each kind with code tables: its `serverType`, the file entry copied, and
 *  the sources it has code for. */
const HELD_CASES: [string, string, string][] = [
  ['socrata', 'socrata', 'socrata'],
  ['mcp-remote', 'data-commons', 'data-commons, boston-opencontext'],
  ['npm-package', 'nyc-checkbook', 'nyc-charter, nyc-checkbook, nys-legislation'],
  ['ckan', 'ckan-server', 'ckan-server'],
];

/** Every list the model reads, and every list a record states as offered,
 *  for `configured`, as text. */
async function modelLists(router: CivicRouter, configured: McpRegistryEnv, query: string): Promise<Record<string, string>> {
  const input = { configured, today: TODAY, portal: undefined, publicationHost: null, fetchPrompt: async () => 'Socrata guidance.', fetchInstructions: async (id: string) => `Instructions of ${id}.` };
  const all = router.manifest.map((e) => e.sourceId);
  return {
    buildSystemPrompt: await router.buildSystemPrompt(input),
    aliasedBuildSystemPrompt: await router.aliasedBuildSystemPrompt(input),
    directoryPrompt: router.directoryPrompt(input),
    aliasedLoadSourceTool: JSON.stringify(router.aliasedLoadSourceTool({ configured })),
    aliasedInLoopSystemPrompt: await router.aliasedInLoopSystemPrompt({ ...input, loaded: all }),
    portalLockGuidance: router.portalLockGuidance(CHICAGO, configured),
    aliasedPortalLockGuidance: router.aliasedPortalLockGuidance(CHICAGO, configured),
    searchSources: JSON.stringify(router.searchSources({ configured, query, top: 50 })),
    searchSourcesSpaced: JSON.stringify(router.searchSources({ configured, query, top: 50, space: all })),
    mcpTools: JSON.stringify(router.mcpTools),
    aliasedMcpTools: JSON.stringify(router.aliasedMcpTools),
    offeredMcpTools: JSON.stringify(router.offeredMcpTools(router.mcpToolsFor(undefined), configured)),
    aliasedOfferedMcpTools: JSON.stringify(router.aliasedOfferedMcpTools(router.aliasedMcpToolsFor(undefined), configured)),
    withheldToolNames: JSON.stringify(router.withheldToolNames(configured)),
    offeredSkillSources: JSON.stringify(router.offeredSkillSources(configured)),
    harnessDefinition: JSON.stringify(router.harnessDefinition({ configured, chosenBy: 'model', components: [] })),
  };
}

for (const [serverType, from, knows] of HELD_CASES) {
  test(`A1-3 (${serverType}): a server entry its kind has no code for loads, held: not-configured in sourcesOffered, in no list, listed by heldEntries`, async () => {
    const held = unknownServer(serverType, from);
    let manifest: CivicManifest = [];
    assert.doesNotThrow(() => {
      manifest = manifestFromInventory(fileWith(held), KINDS);
    }, 'the inventory loads');
    const entry = manifest.find((e) => e.sourceId === held.sourceId)!;
    assert.deepEqual(entry.held, { field: 'sourceId', reason: `the ${serverType} kind has no code for "${held.sourceId}" (it knows ${knows})` });
    assert.deepEqual([entry.toolNames, entry.tools], [[], []], 'no tools');
    // The file may hold entries of its own (inventory version 7 holds City Record's dedicated server): the held
    // entries are the file's, then the test's.
    const fileHeld = heldEntries(manifestFromInventory(FILE, KINDS));
    assert.deepEqual(heldEntries(manifest), [...fileHeld, { id: held.id, sourceId: held.sourceId, alias: held.alias, field: 'sourceId', reason: entry.held!.reason }]);
    assert.deepEqual(heldEntries(manifest.filter((e) => e !== entry)), fileHeld, "without the test's entry, the file's own");

    const router = createCivicRouter(manifest);
    const without = createCivicRouter(manifest.filter((e) => e !== entry));
    for (const configured of [UNSET, SET, EVERY_SOURCE, readMcpEnv({ CKAN_MCP_URL: 'https://ckan.example.org/mcp', SOCRATA_MCP_URL: SOCRATA_URL })]) {
      // Recorded as not-configured, whatever the selection.
      for (const selection of [undefined, [held.sourceId as string], [held.sourceId as string, 'socrata']]) {
        const rows = router.sourcesOffered(configured, selection);
        assert.deepEqual(rows.find((r) => r.sourceId === held.sourceId), { sourceId: held.sourceId, alias: held.alias, reason: 'not-configured' });
        assert.deepEqual(rows.filter((r) => r.sourceId !== held.sourceId), without.sourcesOffered(configured, selection), 'the other rows are unchanged');
      }
      assert.equal(router.isSourceOffered(configured, held.sourceId as string), false);
      // In no list the model reads: every one is the router's without it, byte for byte.
      for (const query of [held.displayName as string, `${held.displayName as string} ${entryIn(FILE, from).description}`]) {
        assert.deepEqual(await modelLists(router, configured, query), await modelLists(without, configured, query));
      }
    }
  });
}

test('A1-3: a held entry is not offered where the configuration has an address for its sourceId', () => {
  // The CKAN server filed under a known serverType that has no code for it: its sourceId keeps a configured address.
  const entries = FILE.entries.map((e) => (e.sourceId === 'ckan-server' ? { ...e, serverType: 'mcp-remote' } : e)) as InventoryDocument['entries'];
  const router = createCivicRouter(manifestFromInventory({ ...FILE, entries }, KINDS));
  assert.ok(heldEntries(router.manifest).some((e) => e.sourceId === 'ckan-server'), 'the entry is held');
  const configured = readMcpEnv({ CKAN_MCP_URL: 'https://ckan.example.org/mcp' });
  assert.equal(router.configuredSources(configured)['ckan-server'], 'https://ckan.example.org/mcp', 'its address is configured');
  assert.equal(router.isSourceOffered(configured, 'ckan-server'), false);
  for (const selection of [undefined, ['ckan-server']]) {
    assert.equal(router.sourcesOffered(configured, selection).find((r) => r.sourceId === 'ckan-server')?.reason, 'not-configured');
  }
});

test('A1-3: a pack over a held server is refused, naming the pack and its base; a serverType with no kind still throws', () => {
  const held = unknownServer('socrata', 'socrata');
  const pack = { ...portalPack(), base: held.id as string };
  const over = { ...pack, hash: packHash(pack) };
  assert.throws(
    () => manifestFromInventory(fileWith(held, over), KINDS),
    (error: unknown) => error instanceof InventoryLoadError && error.alias === PACK_ALIAS && error.field === 'base' && /is held \(the socrata kind has no code for "held-socrata"/.test(error.message),
  );
  assert.throws(
    () => manifestFromInventory(fileWith({ ...held, serverType: 'socrataa' }), KINDS),
    (error: unknown) => error instanceof InventoryLoadError && error.field === 'serverType' && /no kind for "socrataa"/.test(error.message),
  );
});

// --- A1-4 -------------------------------------------------------------------------------

const LOADED_EIGHT = createCivicRouter(codeListOf(manifestFromInventory(FILE, KINDS)));

/** The configurations A1-1 and A1-2 name, and the lock's decoys. */
const CONFIGURATIONS: [string, McpRegistryEnv][] = [
  ['unset', UNSET],
  ['the Socrata address set', SET],
  ['every source', EVERY_SOURCE],
  ['locked to another portal', locked(EVERY_SOURCE, CHICAGO)],
  ["locked to City Record's portal, written loosely", locked(EVERY_SOURCE, ' Data.CityOfNewYork.us ')],
  ['locked, the address unset', locked(UNSET, CHICAGO)],
  ['the CKAN server set', readMcpEnv({ CKAN_MCP_URL: 'https://ckan.example.org/mcp' })],
];

test("A1-4: for today's eight, router.configuredSources is the free configuredSources, key for key and in its order, over the code list and as loaded", () => {
  for (const [name, configured] of CONFIGURATIONS) {
    const free = JSON.stringify(Object.entries(configuredSources(configured)));
    assert.equal(JSON.stringify(Object.entries(civicRouter.configuredSources(configured))), free, `civicRouter, ${name}`);
    assert.equal(JSON.stringify(Object.entries(LOADED_EIGHT.configuredSources(configured))), free, `the eight as loaded, ${name}`);
  }
});

test("A1-4: for today's eight, every output of the router over the code list's entries as loaded is civicRouter's, in each configuration", async () => {
  for (const [name, configured] of CONFIGURATIONS) {
    for (const query of ['City Record procurement notices', 'CKAN open data portals Boston', 'statistics population']) {
      assert.deepEqual(await modelLists(LOADED_EIGHT, configured, query), await modelLists(civicRouter, configured, query), `${name}: ${query}`);
    }
    assert.deepEqual(LOADED_EIGHT.sourcesOffered(configured), civicRouter.sourcesOffered(configured), `${name}: sourcesOffered`);
    assert.deepEqual(heldEntries(LOADED_EIGHT.manifest), []);
  }
});

// --- A1-6 -------------------------------------------------------------------------------

test("A1-6: a loaded server entry and a loaded pack each carry their file entry's place, deep-equal", () => {
  const loaded = manifestFromInventory(fileWith(portalPack()), KINDS);
  for (const sourceId of ['socrata', 'boston-opencontext', RECORD, PACK]) {
    const entry = loaded.find((e) => e.sourceId === sourceId)!;
    assert.deepEqual(entry.place, sourceId === PACK ? portalPack().place : entryIn(FILE, sourceId).place, `${sourceId}: place`);
    assert.deepEqual(entry.api, sourceId === PACK ? portalPack().api : entryIn(FILE, sourceId).api, `${sourceId}: api`);
  }
  // Every loaded entry states its place.
  for (const entry of loaded) assert.ok(entry.place !== undefined, `${entry.sourceId}: a place`);
});

test("A1-6: the members a loaded entry carries beyond the code list's entry with its id are place and api, and no other; the code list's carry neither", () => {
  const loaded = codeListOf(manifestFromInventory(FILE, KINDS));
  assert.equal(loaded.length, CIVIC_MANIFEST.length);
  for (const [i, entry] of loaded.entries()) {
    const code = CIVIC_MANIFEST[i]!;
    const extra = Object.keys(entry).filter((key) => !Object.hasOwn(code, key)).sort();
    const missing = Object.keys(code).filter((key) => !Object.hasOwn(entry, key)).sort();
    assert.deepEqual(extra, ['api', 'place'], `${entry.sourceId}: the members added`);
    assert.deepEqual(missing, [], `${entry.sourceId}: no member of the code list's entry is missing`);
    assert.equal(Object.hasOwn(code, 'place') || Object.hasOwn(code, 'api'), false, `${code.sourceId}: the code list's entry is unchanged`);
  }
});
