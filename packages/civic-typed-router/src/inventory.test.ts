// The inventory as data (hub #309, S2-A P0): the hub's
// `inventory/civic-inventory.json` (`civic-inventory/3` since version 3) is
// the source of truth for the seven sources, and `CIVIC_MANIFEST` stays code,
// held equal to it here (G0-5 A). Since version 2 (S2-B, router 0.8.0) City
// Record is a pack over the Socrata server, mirrored in
// `src/civic/nyc-record.ts`.
//
//   A0.2  `createCivicRouter(manifestFromInventory(file, KINDS))`
//         reproduces every golden of `router-goldens.test.ts` and the in-loop
//         fixture byte for byte, and gives the same harness definitions as
//         `civicRouter`. Decoy: the file with one description changed by one
//         character fails, naming the entry and the field.
//   A0.3  The mirror: each loaded entry's data fields deep-equal
//         `CIVIC_MANIFEST`'s, its tools hash to its `toolsRef.sha256`, the
//         order is the file's, and `CIVIC_INVENTORY` names the file and its
//         hash. Decoy: two entries swapped fail on order.
//   A0.5  The pack kind: a pack over `socrata` with a portal and a dataset in
//         its filter, its tools, the `search` rule, its dispatch, its
//         hostings and consent default; and the refusals.
//   S2-B  B2: the mirror holds over City Record's pack, `pack: { version,
//         hash }` included; decoy: the pack's filter moved by one character
//         fails on nyc-record's tools. B9: the loader sets `pack` on a pack
//         and on nothing else. F-E: the loader refuses a pack whose stated
//         hash is not its `packHash`, naming its alias.
//   S2-C  (hub #317, router 0.9.0) A1.5: the pack names its base by the
//         Socrata entry's `id`, and the loaded entry's `base` is still
//         `socrata`; `pack` carries `basePins`; the loader refuses a second
//         `id`, a `base` naming no server's `id`, and a pack with no pins or
//         with pins that leave out a tool it calls. The Socrata kind holds a
//         pack's `api` to its filter. A1.3: `basePins[0]` is the capture's.
//         A1.6: `routesByApi` over the file.
//   S6a   (hub issue 346, router 0.13.0) A1-7: the code list mirrors the file
//         by `id`, not by length. Each entry of `CIVIC_MANIFEST` is held to
//         the loaded entry with the same `id`, in the file's order; an entry
//         the code list does not hold is not compared here; every read of
//         the file names its entry by `sourceId` or `id`, never by position;
//         and `CIVIC_INVENTORY` names the version the code list was last held
//         to, which the file may have moved past. The goldens hold over the
//         code list's entries as loaded.
//
// The file is read here, by the test; the loader and the kinds read no file.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  canonicalJson,
  civicPreambleEntry,
  CIVIC_INVENTORY,
  CIVIC_KINDS,
  CKAN_SERVER_ENTRY,
  CIVIC_MANIFEST,
  DATA_COMMONS_ENTRY,
  dataCommonsSkill,
  civicKinds,
  civicRouter,
  createCivicRouter,
  InventoryLoadError,
  configuredAddresses,
  configuredSources,
  manifestFromInventory,
  NYC_RECORD_ENTRY,
  packHash,
  readMcpEnv,
  sha256Hex,
  ToolNameError,
  toolsSha256,
  type CivicManifest,
  type CivicManifestEntry,
  type CivicRouter,
  type InventoryDocument,
  type InventoryPackEntry,
  type McpListedTool,
  type McpRegistryEnv,
  mcpToolSchemaSha256,
  routesByApi,
} from './index.ts';
import { REPOSITORY_TOOLS_FILES } from './__fixtures__/repository-tools.mjs';
import { HUNDRED, hundredInventory } from './__fixtures__/hundred-inventory.mjs';
import { censusAvailableNow } from './__fixtures__/census-available-words.mjs';
import { censusWordsNow } from './__fixtures__/census-words.mjs';
import { socrataWordsNow } from './__fixtures__/socrata-words.mjs';
import { STATE_TOOLS_LEFT_OUT } from './__fixtures__/state-charter-words.mjs';
import { dataCommonsV2Names, dataCommonsV2Prompt, dataCommonsV2Tools, OLD_TOOLS_SHA256 } from './__fixtures__/data-commons-v2-delta.mjs';

const SRC = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(SRC, '__fixtures__');
const REPO = join(SRC, '..', '..', '..');
const INVENTORY_PATH = join(REPO, 'inventory', 'civic-inventory.json');

const readInventory = (): InventoryDocument => JSON.parse(readFileSync(INVENTORY_PATH, 'utf8'));
const FILE = readInventory();
/** The civic kinds, given the repository's tools files. */
const KINDS = civicKinds({ toolsFiles: REPOSITORY_TOOLS_FILES });

/** The code list's `id`s, in its order. */
const CODE_IDS: readonly string[] = CIVIC_MANIFEST.map((entry) => entry.id);
/** The entry of `doc` with `sourceId`, by name (a copy's, to change it). */
const entryIn = (doc: InventoryDocument, sourceId: string): InventoryDocument['entries'][number] => {
  const entry = doc.entries.find((e) => e.sourceId === sourceId);
  assert.ok(entry, `the inventory holds ${sourceId}`);
  return entry;
};
/** The entries of `doc` the code list holds, by `id`, in the file's order. */
const codeEntries = (doc: InventoryDocument): InventoryDocument['entries'] => doc.entries.filter((e) => CODE_IDS.includes(e.id));
/** The code list's entries of a loaded manifest: for each entry of
 *  `CIVIC_MANIFEST`, the loaded entry with the same `id`, in the code list's
 *  order (S6a A1-7). An entry the manifest lacks is left out. */
const codeListOf = (manifest: CivicManifest): CivicManifest =>
  CIVIC_MANIFEST.flatMap((code) => manifest.filter((entry) => entry.id === code.id));

/** The whole file, loaded. */
const ALL_LOADED: CivicManifest = manifestFromInventory(FILE, KINDS);
/** The code list's entries, as loaded from the file. */
const LOADED: CivicManifest = codeListOf(ALL_LOADED);
const LOADED_ROUTER = createCivicRouter(LOADED);
/** The Socrata server entry's full id: how a pack names it as its base. */
const SOCRATA_ID = entryIn(FILE, 'socrata').id;
/** City Record's pack as the file states it. */
const FILE_PACK = (): InventoryPackEntry => entryIn(FILE, 'nyc-record') as InventoryPackEntry;

// --- A0.3: the mirror ------------------------------------------------------------------

/** The data fields A0.3 holds equal, in the criterion's order. */
const DATA_FIELDS = [
  'id',
  'alias',
  'sourceId',
  'displayName',
  'description',
  'freshness',
  'freshnessSource',
  'configuration',
  'hostings',
  'consentDefault',
  'publisher',
  'toolNames',
  'base',
  'pack',
] as const;

/** Every way `manifest` differs from `CIVIC_MANIFEST` in the mirror's terms,
 *  as `<sourceId>.<field>` (or the order), in the code list's order. Each
 *  entry of the code list is held to the manifest's entry with the same
 *  `id` (S6a A1-7); the manifest's other entries are not compared, and its
 *  entries of the code list must stand in the code list's order. */
function mirrorDifferences(manifest: CivicManifest): string[] {
  const out: string[] = [];
  const order = manifest.filter((entry) => CODE_IDS.includes(entry.id)).map((entry) => entry.sourceId);
  const expectedOrder = CIVIC_MANIFEST.map((entry) => entry.sourceId);
  if (JSON.stringify(order) !== JSON.stringify(expectedOrder)) out.push(`order: ${order.join(', ')} is not ${expectedOrder.join(', ')}`);
  for (const code of CIVIC_MANIFEST) {
    const entry = manifest.find((e) => e.id === code.id);
    if (!entry) {
      out.push(`${code.sourceId}: no entry of the manifest has its id`);
      continue;
    }
    for (const field of DATA_FIELDS) {
      try {
        assert.deepStrictEqual(entry[field], code[field]);
      } catch {
        out.push(`${entry.sourceId}.${field}`);
      }
    }
    for (const part of ['citation', 'lockMention', 'preambleEntry'] as const) {
      if (entry.prompt?.[part] !== code.prompt?.[part]) out.push(`${entry.sourceId}.prompt.${part}`);
    }
    if (entry.base === undefined) {
      // A server's code is the kind's: the same objects.
      for (const part of ['tools', 'toolsFor', 'portalLock'] as const) {
        if (entry[part] !== code[part]) out.push(`${entry.sourceId}.${part}`);
      }
    } else {
      // A pack's code is built per load: the same schemas, in both views.
      if (JSON.stringify(entry.tools) !== JSON.stringify(code.tools)) out.push(`${entry.sourceId}.tools`);
      if (JSON.stringify(entry.toolsFor?.(civicRouter.aliasedView)) !== JSON.stringify(code.toolsFor?.(civicRouter.aliasedView))) out.push(`${entry.sourceId}.toolsFor`);
      if (entry.portalLock !== code.portalLock) out.push(`${entry.sourceId}.portalLock`);
    }
  }
  return out;
}

/** Each pack's guidance text, by source id. */
async function packGuidance(manifest: CivicManifest): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const entry of manifest) {
    if (entry.base !== undefined) out[entry.sourceId] = await entry.guidance.fetchText({ publicationHost: null, fetchPrompt: async () => '', fetchInstructions: async () => null });
  }
  return out;
}

test('A0.3, A1-7: each entry of CIVIC_MANIFEST is the loaded entry with the same id, field for field, and the file holds them in its order', () => {
  // The code list is the fallback for a consumer that passes no inventory;
  // the file may hold more. Each is found by its id. Which sources the code
  // list holds is stated once, by name, in civic-manifest.test.ts.
  assert.ok(CIVIC_MANIFEST.length > 0, 'a control: the code list holds entries');
  assert.equal(LOADED.length, CIVIC_MANIFEST.length, 'the file holds an entry with each id of the code list');
  assert.deepEqual(mirrorDifferences(ALL_LOADED), []);
  // The file's entries of the code list stand in its order.
  assert.deepEqual(
    codeEntries(FILE).map((e) => e.sourceId),
    CIVIC_MANIFEST.map((e) => e.sourceId),
  );
  // Every entry of the code list is a server but City Record, a pack over the
  // Socrata server, named by its base's id (version 4's Boston pack over the
  // hosted CKAN server is retired in version 5).
  assert.equal(SOCRATA_ID, 'socrata-mcp-server@https://github.com/npstorey/socrata-mcp-server');
  assert.deepEqual(
    codeEntries(FILE).filter((e) => e.kind !== 'server').map((e) => `${e.sourceId} ${e.kind} over ${(e as InventoryPackEntry).base}`),
    [`nyc-record pack over ${SOCRATA_ID}`],
  );
  // The loaded pack's base is the base's sourceId, the dispatch map's key.
  assert.equal(LOADED.find((e) => e.sourceId === 'nyc-record')!.base, 'socrata');
});

test("B2: the pack's guidance, as the loader builds it, is the mirror's text", async () => {
  assert.deepEqual(await packGuidance(LOADED), await packGuidance(CIVIC_MANIFEST));
  assert.deepEqual(Object.keys(await packGuidance(CIVIC_MANIFEST)), ['nyc-record']);
});

test('B9, A1.5: the loader sets pack ({ version, hash, basePins }) on a pack from the file, equal to the mirror, and on no server entry', () => {
  // The loader keeps the file's order, so ALL_LOADED[i] is FILE.entries[i]'s.
  for (const [i, item] of FILE.entries.entries()) {
    const entry = ALL_LOADED[i]!;
    assert.equal(entry.id, item.id);
    const mirror = CIVIC_MANIFEST.find((e) => e.id === item.id);
    if (item.kind === 'pack') {
      assert.deepEqual(entry.pack, { version: item.version, hash: item.hash, basePins: item.basePins }, `${entry.sourceId}: pack is the file's version, hash and pins`);
      if (mirror) assert.deepEqual(mirror.pack, entry.pack, `${entry.sourceId}: the mirror carries the same`);
      assert.equal(entry.pack!.hash, packHash(item), `${entry.sourceId}: the hash is the pack's packHash`);
    } else {
      assert.equal(Object.hasOwn(entry, 'pack'), false, `${entry.sourceId}: a server entry carries no pack`);
      if (mirror) assert.equal(Object.hasOwn(mirror, 'pack'), false, `${entry.sourceId}: nor does its mirror`);
    }
  }
  const pack = FILE_PACK();
  assert.deepEqual(NYC_RECORD_ENTRY.pack, { version: '1.2', hash: pack.hash, basePins: pack.basePins });
  assert.equal(NYC_RECORD_ENTRY.pack!.basePins.length, 1);
});

test("B2 decoy: the file with the pack's filter (and its api) moved by one character fails on nyc-record's tools", () => {
  const moved = (keepToolsRef: boolean): InventoryDocument => {
    const copy = readInventory();
    const pack = entryIn(copy, 'nyc-record') as unknown as Record<string, unknown> & { filter: Record<string, string>; api: Record<string, string> };
    pack.filter.dataset_id = 'dg92-zbpy';
    pack.api.dataset = 'dg92-zbpy';
    if (!keepToolsRef) delete pack.toolsRef;
    // The hash restated, so the loader's hash check passes and the tools are compared.
    pack.hash = packHash(pack as unknown as InventoryPackEntry);
    return copy;
  };
  // With its toolsRef, the loader refuses the tools by name.
  assert.throws(
    () => manifestFromInventory(moved(true), KINDS),
    (error: unknown) => error instanceof InventoryLoadError && error.alias === 'nyc_record' && error.field === 'toolsRef.sha256',
  );
  // Without it, the mirror refuses them.
  const differences = mirrorDifferences(manifestFromInventory(moved(false), KINDS));
  assert.ok(differences.includes('nyc-record.tools'), differences.join(', '));
  assert.ok(differences.includes('nyc-record.pack'), 'the hash moved with the filter');
});

test('F-E decoy: manifestFromInventory refuses a pack whose stated hash is not its packHash, or that states none, naming its alias', () => {
  const refused = (change: (pack: Record<string, unknown>) => void, pattern: RegExp) => {
    const copy = readInventory();
    change(entryIn(copy, 'nyc-record') as unknown as Record<string, unknown>);
    assert.throws(
      () => manifestFromInventory(copy, KINDS),
      (error: unknown) => error instanceof InventoryLoadError && error.alias === 'nyc_record' && error.field === 'hash' && pattern.test(error.message),
    );
  };
  refused((pack) => (pack.hash = `${(pack.hash as string).slice(0, -1)}${(pack.hash as string).endsWith('0') ? '1' : '0'}`), /^manifestFromInventory: nyc_record: hash: is [0-9a-f]{64}; the pack's hash \(packHash\) is [0-9a-f]{64}$/);
  refused((pack) => (pack.description = `${pack.description as string}!`), /: nyc_record: hash: is /);
  refused((pack) => delete pack.hash, /: nyc_record: hash: is missing/);
  // The provenance and the tools' reference are outside the hash.
  const copy = readInventory();
  (entryIn(copy, 'nyc-record') as unknown as { provenance: { by: string } }).provenance.by += ' (edited)';
  assert.equal(manifestFromInventory(copy, KINDS).length, FILE.entries.length);
});

/** 0.7.0's switch for City Record, spelled so that no line of this package's
 *  source names it (B3's grep over src/). */
const RETIRED_SWITCH = ['NYC', 'RECORD', 'HOSTING'].join('_');

test("B3: the router keys the City Record pack by the Socrata address and reads no switch for it; it offers the pack with Socrata's address set and unset", () => {
  const u = 'https://socrata-mcp.example.org';
  const set = readMcpEnv({ SOCRATA_MCP_URL: u });
  assert.equal(configuredSources(set)['nyc-record'], u);
  assert.equal(Object.hasOwn(set, 'nycRecordHosting'), false);
  const switched = readMcpEnv({ [RETIRED_SWITCH]: 'sandbox' });
  assert.equal(Object.hasOwn(switched, 'nycRecordHosting'), false, "0.7.0's switch is read no more");
  assert.deepEqual(Object.keys(switched), Object.keys(readMcpEnv({})));
  for (const configured of [set, readMcpEnv({}), switched]) {
    const row = civicRouter.sourcesOffered(configured).find((offered) => offered.sourceId === 'nyc-record');
    assert.deepEqual(row, { sourceId: 'nyc-record', alias: 'nyc_record', reason: 'configured' }, 'offered as Socrata is: required');
    assert.equal(civicRouter.sourcesOffered(configured).find((offered) => offered.sourceId === 'socrata')?.reason, 'configured');
  }
});

test('B3 decoy: with no Socrata address, configuredSources has no nyc-record key, the retired switch set or not', () => {
  assert.equal(Object.hasOwn(configuredSources(readMcpEnv({})), 'nyc-record'), false);
  assert.equal(Object.hasOwn(configuredSources(readMcpEnv({ [RETIRED_SWITCH]: 'sandbox' })), 'nyc-record'), false);
  // A blank address is no address.
  assert.equal(Object.hasOwn(configuredSources(readMcpEnv({ SOCRATA_MCP_URL: '  ' })), 'nyc-record'), false);
});

test("the router keys every pack of CIVIC_MANIFEST by its base's address, and offers it with its base's requirement", () => {
  const u = 'https://socrata-mcp.example.org';
  const packs = CIVIC_MANIFEST.filter((entry) => entry.base !== undefined);
  assert.deepEqual(packs.map((entry) => [entry.sourceId, entry.base]), [['nyc-record', 'socrata']]);
  for (const pack of packs) {
    // The base's own address variable (Socrata's; in 0.11.0 the CKAN server's too).
    const variable = CIVIC_MANIFEST.find((entry) => entry.sourceId === pack.base)!.configuration.addressVariable;
    assert.equal(configuredAddresses(readMcpEnv({ [variable]: u }))[pack.sourceId], u);
    assert.equal(Object.hasOwn(configuredAddresses(readMcpEnv({})), pack.sourceId), false);
    assert.equal(pack.configuration, CIVIC_MANIFEST.find((entry) => entry.sourceId === pack.base)!.configuration);
  }
});

test("A0.3: each entry's tools hash to its toolsRef.sha256 (toolsSha256), with its routing list", () => {
  for (const entry of CIVIC_MANIFEST) {
    const item = FILE.entries.find((e) => e.id === entry.id)!;
    assert.equal(toolsSha256(entry.tools), item.toolsRef!.sha256, `${entry.sourceId}: toolsRef.sha256`);
    assert.deepEqual(item.toolsRef!.toolNames, entry.toolNames, `${entry.sourceId}: toolsRef.toolNames`);
  }
});

/** The sources whose package moved since S1, each with the version S1 read. */
const PINS_BEFORE: Record<string, string> = { 'nyc-checkbook': '1.6.3', 'nyc-charter': '0.3.1', 'nys-legislation': '2.4.0' };

test("A0.3: the tools' hash is S1's definition: each server entry's toolsRef.sha256 equals benchmark/inventories/7.json's", () => {
  const seven: { entries: { sourceId: string; toolsRef: { sha256: string } }[] } = JSON.parse(
    readFileSync(join(REPO, 'benchmark', 'inventories', '7.json'), 'utf8'),
  );
  for (const item of codeEntries(FILE)) {
    const s1 = seven.entries.find((e) => e.sourceId === item.sourceId);
    // The hosted CKAN server (version 4) is newer than S1's seven.
    if (s1 === undefined && item.sourceId === 'ckan-server') continue;
    // City Record's 7.json entry is router 0.6.0's server (the benchmark's
    // frozen copy); the pack's tools are the Socrata kind's, hashed the same way.
    if (item.kind === 'pack') assert.notEqual(item.toolsRef!.sha256, s1?.toolsRef.sha256, `${item.sourceId}: the pack's tools are not the old server's`);
    // Data Commons' tools moved to the hosted server's v2 surface (version 9,
    // hub issue 255): its hash is no longer S1's, and S1's is the v1 pair's.
    else if (item.sourceId === 'data-commons') {
      assert.notEqual(item.toolsRef!.sha256, s1?.toolsRef.sha256, `${item.sourceId}: the v2 tools are not S1's`);
      assert.equal(s1?.toolsRef.sha256, OLD_TOOLS_SHA256, `${item.sourceId}: S1's hash is the v1 pair's`);
    }
    // Three pins moved: NYC Checkbook's from 1.6.3 to 1.9.0 (version 14, hub
    // issue 419), and NYC Charter's from 0.3.1 to 0.8.4 and NYS Open
    // Legislation's from 2.4.0 to 4.2.0 (version 15, hub issue 420). S1's hash
    // is the earlier capture's.
    else if (item.sourceId in PINS_BEFORE) {
      const before = PINS_BEFORE[item.sourceId]!;
      const old: { tools: { name: string; description: string; inputSchema: Record<string, unknown> }[] } = JSON.parse(readFileSync(join(FIXTURES, `${item.sourceId}-tools-${before}.json`), 'utf8'));
      assert.notEqual(item.toolsRef!.sha256, s1?.toolsRef.sha256, `${item.sourceId}: the new version's tools are not S1's`);
      assert.equal(s1?.toolsRef.sha256, toolsSha256(old.tools.map((tool) => ({ type: 'function', function: { name: tool.name, description: tool.description, parameters: tool.inputSchema } }))), `${item.sourceId}: S1's hash is ${before}'s`);
    } else assert.equal(item.toolsRef!.sha256, s1?.toolsRef.sha256, `${item.sourceId}: the same hash as S1's 7.json`);
  }
});

/** `a` before `b` (< 0), the same (0) or after (> 0), for two `YYYY-MM-DD.N`
 *  versions: by date, then by counter. */
const compareVersions = (a: string, b: string): number => {
  const [dateA, counterA] = a.split('.') as [string, string];
  const [dateB, counterB] = b.split('.') as [string, string];
  return dateA === dateB ? Number(counterA) - Number(counterB) : dateA < dateB ? -1 : 1;
};

test('A0.3, A1-7: CIVIC_INVENTORY names the version the code list was last held to: the file\'s id, a version no later than the file\'s, and at the file\'s own version its hash; the .sha256 is the canonicalJson SHA-256 of the parsed file', () => {
  const recorded = readFileSync(`${INVENTORY_PATH}.sha256`, 'utf8');
  assert.match(recorded, /^[0-9a-f]{64}\n$/);
  assert.equal(recorded.trim(), sha256Hex(canonicalJson(FILE)));
  assert.equal(CIVIC_INVENTORY.id, FILE.id);
  assert.match(CIVIC_INVENTORY.version, /^\d{4}-\d{2}-\d{2}\.\d+$/);
  assert.match(CIVIC_INVENTORY.hash, /^[0-9a-f]{64}$/);
  assert.ok(compareVersions(CIVIC_INVENTORY.version, FILE.version) <= 0, `CIVIC_INVENTORY's ${CIVIC_INVENTORY.version} is not after the file's ${FILE.version}`);
  // While the file is the version the code list was last held to, the two name one hash.
  if (CIVIC_INVENTORY.version === FILE.version) assert.equal(CIVIC_INVENTORY.hash, recorded.trim());
  assert.ok(compareVersions('2026-11-18.1', '2026-11-18.2') < 0 && compareVersions('2026-12-08.1', '2026-11-18.9') > 0 && compareVersions('2026-12-08.1', '2026-12-08.1') === 0);
});

test('A0.3 decoy: the file with two entries swapped fails on order', () => {
  const swapped = readInventory();
  const entries = [...swapped.entries];
  const [a, b] = [entries.findIndex((e) => e.sourceId === 'data-commons'), entries.findIndex((e) => e.sourceId === 'boston-opencontext')];
  [entries[a], entries[b]] = [entries[b]!, entries[a]!];
  const differences = mirrorDifferences(manifestFromInventory({ ...swapped, entries }, KINDS));
  assert.equal(differences.length, 1, differences.join('; '));
  assert.match(differences[0]!, /^order: socrata, boston-opencontext, data-commons, /);
});

test('A0.3 decoy: one hosting variant, consent default or publisher changed in the file fails, naming the entry and the field', () => {
  const cases: [string, (e: Record<string, unknown>) => void, string][] = [
    ['nyc-charter', (e) => ((e.hostings as { outbound: string[] }[])[0]!.outbound = ['example.org']), 'nyc-charter.hostings'],
    ['nyc-checkbook', (e) => (e.consentDefault = 'on'), 'nyc-checkbook.consentDefault'],
    ['boston-opencontext', (e) => (e.publisher = 'Someone else'), 'boston-opencontext.publisher'],
    ['data-commons', (e) => ((e.prompt as Record<string, string>).lockMention = 'Data Commons!'), 'data-commons.prompt.lockMention'],
  ];
  for (const [sourceId, change, named] of cases) {
    const copy = readInventory();
    change(entryIn(copy, sourceId) as unknown as Record<string, unknown>);
    assert.deepEqual(mirrorDifferences(manifestFromInventory(copy, KINDS)), [named]);
  }
});

// --- A0.2: the goldens over the loaded manifest ---------------------------------------

type Encoded = unknown;
type TextEntry = { fixture: string } | { text: string } | null;
interface ClientCall {
  fn: string;
  args: unknown[];
  outcome?: string;
}
interface PromptCapture {
  id: string;
  client: { guidance: { kind: 'returns'; fixture?: string; text?: string } | { kind: 'throws' }; instructions: Record<string, TextEntry> };
  resolved: Encoded;
  configured: Encoded;
  publicationHost: string | null;
  today: string;
  clientCalls: ClientCall[];
  output: string;
}
interface ToolsCapture {
  id: string;
  resolved: Encoded;
  configured: Encoded;
  output: string;
}
interface Goldens {
  fixtureStrings: Record<string, string>;
  prompts: PromptCapture[];
  tools: ToolsCapture[];
  aliases: { name: string; expression: 'mcpTools' | 'mcpToolsFor(lockedPortal)'; aliasOf: string; bytesCheck: { captures?: string[] } }[];
  facts: {
    sourceIdForToolName: { tool: string; sourceId: Encoded }[];
    offered: { env: Record<string, string>; withheldToolNames: string[]; offeredSkillSources: string[] }[];
  };
}

const goldens: Goldens = JSON.parse(readFileSync(join(FIXTURES, 'app-goldens.json'), 'utf8'));
const inLoopFixture: { input: { env: Record<string, string>; today: string; publicationHost: string; loaded: string[] }; output: string } = JSON.parse(
  readFileSync(join(FIXTURES, 'in-loop-one-source.json'), 'utf8'),
);

/** The four later entries' delta, as `router-goldens.test.ts` states it: the
 *  hosted sources' routing lists and bare schemas from their committed
 *  captures, and the pack's (City Record, offered in every configuration). */
const PACK_ID = 'nyc-record';
/** The hosted CKAN server (since 0.12.0 with its own seven tools; in
 *  0.11.0 the Boston pack over it held this place): offered in no capture's
 *  configuration, so withheld as a hosted source is. */
const CKAN_SERVER_ID = 'ckan-server';
const HOSTED = ['nyc-charter', 'nyc-checkbook', PACK_ID, 'nys-legislation', CKAN_SERVER_ID].map((sourceId) => {
  if (sourceId === PACK_ID) return { sourceId, toolNames: [...NYC_RECORD_ENTRY.toolNames], tools: NYC_RECORD_ENTRY.tools as unknown[] };
  if (sourceId === CKAN_SERVER_ID) return { sourceId, toolNames: [...CKAN_SERVER_ENTRY.toolNames], tools: CKAN_SERVER_ENTRY.tools as unknown[] };
  const capture: { tools: { name: string; description: string; inputSchema: unknown }[] } = JSON.parse(
    readFileSync(join(FIXTURES, `${sourceId}-tools.json`), 'utf8'),
  );
  // NYS Open Legislation's entry leaves out four of its capture's tools.
  const held = capture.tools.filter((t) => sourceId !== 'nys-legislation' || !STATE_TOOLS_LEFT_OUT.includes(t.name));
  return {
    sourceId,
    toolNames: held.map((t) => t.name),
    tools: held.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.inputSchema } })),
  };
});
const HOSTED_NAMES = HOSTED.flatMap((s) => s.toolNames);
/** The withheld names: the hosted sources', not the pack's. */
const WITHHELD_HOSTED_NAMES = HOSTED.filter((s) => s.sourceId !== PACK_ID).flatMap((s) => s.toolNames);
/** The Data Commons delta (hub issue 255), as `router-goldens.test.ts`
 *  states it: each golden output with its Data Commons spans, pinned,
 *  replaced by the entry's own (`__fixtures__/data-commons-v2-delta.mjs`).
 *  The capture's own words are otherwise unchanged but for Boston
 *  OpenContext's guidance, whose changed lines (hub issues 379 and 420) are
 *  put into the words `__fixtures__/census-words.mjs`, and after it
 *  `__fixtures__/census-available-words.mjs`, states, and for Socrata's
 *  preamble entry, which gains the sentence `__fixtures__/socrata-words.mjs`
 *  states (hub issue 409). */
const DATA_COMMONS_V2 = {
  tools: (output: string): string => dataCommonsV2Tools(output, DATA_COMMONS_ENTRY.tools),
  prompt: (capture: { output: string; publicationHost: string | null }): string =>
    dataCommonsV2Prompt(socrataWordsNow(censusAvailableNow(censusWordsNow(capture.output, ['boston-opencontext guidance']), ['boston-opencontext guidance'])), capture.publicationHost, {
      entry: civicPreambleEntry('data-commons'),
      skill: dataCommonsSkill(capture.publicationHost),
    }),
  names: (names: readonly string[]): string[] => dataCommonsV2Names(names, DATA_COMMONS_ENTRY.toolNames),
};
const withHostedTools = (output: string): string => JSON.stringify([...(JSON.parse(DATA_COMMONS_V2.tools(output)) as unknown[]), ...HOSTED.flatMap((s) => s.tools)]);
/** The sources `configured` offers, the pack left out: the selection the
 *  goldens hold under. */
const lessPack = (router: CivicRouter, configured: McpRegistryEnv): string[] =>
  router.offeredSkillSources(configured).filter((id) => id !== PACK_ID);

function decode(value: Encoded): unknown {
  if (Array.isArray(value)) return value.map(decode);
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (Object.keys(record).length === 1 && record.$undefined === true) return undefined;
    return Object.fromEntries(Object.entries(record).map(([k, v]) => [k, decode(v)]));
  }
  return value;
}
const resolvedOf = (c: { resolved: Encoded }) => decode(c.resolved) as { portal?: string; lockedPortal?: string };
const configuredOf = (c: { configured: Encoded }) => decode(c.configured) as McpRegistryEnv;

function fetchersFor(capture: PromptCapture) {
  const calls: ClientCall[] = [];
  const textOf = (entry: TextEntry | undefined): string | null => {
    if (entry === null || entry === undefined) return null;
    return 'fixture' in entry ? goldens.fixtureStrings[entry.fixture]! : entry.text;
  };
  const fetchPrompt = async (name: string, args: Record<string, string>): Promise<string> => {
    const call: ClientCall = { fn: 'callMcpPrompt', args: JSON.parse(JSON.stringify([name, args])) };
    calls.push(call);
    if (capture.client.guidance.kind === 'throws') {
      call.outcome = 'threw';
      throw new Error('fixture: the Socrata prompt fetch fails');
    }
    call.outcome = 'returned';
    return textOf(capture.client.guidance as TextEntry) as string;
  };
  const fetchInstructions = async (sourceId: string): Promise<string | null> => {
    const call: ClientCall = { fn: 'getServerInstructions', args: [sourceId] };
    calls.push(call);
    const text = textOf(Object.hasOwn(capture.client.instructions, sourceId) ? capture.client.instructions[sourceId] : null);
    call.outcome = text === null ? 'returned-null' : 'returned';
    return text;
  };
  return { calls, fetchPrompt, fetchInstructions };
}

/** Every in-loop output for fixed inputs, as `router-goldens.test.ts`
 *  computes them: directories, first-step tools, in-loop prompts and harness
 *  definitions. */
async function inLoopOutcomes(router: CivicRouter): Promise<unknown> {
  const configured = readMcpEnv({
    SOCRATA_MCP_URL: 'https://socrata-mcp.example.org',
    BOSTON_OPENCONTEXT_MCP_URL: 'https://boston-mcp.example.org/mcp',
    NYC_CHARTER_HOSTING: 'sandbox',
    NYC_CHECKBOOK_HOSTING: 'sandbox',
    NYS_LEGISLATION_HOSTING: 'sandbox',
  });
  const input = {
    configured,
    today: '2026-01-15',
    publicationHost: 'records.example.org',
    fetchPrompt: async () => 'Fixture Socrata guidance.',
    fetchInstructions: async (sourceId: string) => (sourceId === 'data-commons' ? 'Fixture Data Commons instructions.' : null),
  };
  const selections = [undefined, ['socrata', 'nyc-charter'], ['nyc-record', 'nys-legislation']];
  const loadedSets = [[], ['socrata'], ['socrata', 'data-commons', 'boston-opencontext', 'nyc-charter'], ['nyc-checkbook', 'nyc-record', 'nys-legislation']];
  return {
    directory: selections.map((selection) => router.directoryPrompt({ ...input, selection })),
    tool: selections.map((selection) => router.aliasedLoadSourceTool({ configured, selection })),
    inLoop: await Promise.all(loadedSets.map((loaded) => router.aliasedInLoopSystemPrompt({ ...input, loaded }))),
    definition: selections.map((selection) =>
      router.harnessDefinition({
        configured,
        selection,
        chosenBy: 'model',
        components: [{ id: 'a-component', version: '1', guidanceHash: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' }],
      }),
    ),
  };
}

/** Every golden `router` fails to reproduce, by name: the app goldens
 *  (prompts, tools arrays, aliases, facts), the in-loop fixture, and the
 *  in-loop outcomes and harness definitions against `civicRouter`'s. */
async function goldenFailures(router: CivicRouter): Promise<string[]> {
  const failures: string[] = [];
  for (const capture of goldens.prompts) {
    const configured = configuredOf(capture);
    const { portal, lockedPortal } = resolvedOf(capture);
    const { calls, fetchPrompt, fetchInstructions } = fetchersFor(capture);
    const selection = lessPack(router, configured);
    const prompt = router.withPortalLockGuidance(
      await router.buildSystemPrompt({ portal, configured, today: capture.today, publicationHost: capture.publicationHost, fetchPrompt, fetchInstructions, selection }),
      lockedPortal,
      configured,
      selection,
    );
    if (prompt !== DATA_COMMONS_V2.prompt(capture)) failures.push(`prompt ${capture.id}`);
    if (JSON.stringify(calls) !== JSON.stringify(capture.clientCalls)) failures.push(`prompt ${capture.id}: fetcher calls`);
  }
  for (const capture of goldens.tools) {
    const configured = configuredOf(capture);
    const offered = router.offeredMcpTools(router.mcpToolsFor(resolvedOf(capture).lockedPortal), configured, lessPack(router, configured));
    if (JSON.stringify(offered) !== DATA_COMMONS_V2.tools(capture.output)) failures.push(`tools ${capture.id}`);
  }
  for (const alias of goldens.aliases) {
    const target = goldens.tools.find((t) => t.id === alias.aliasOf)!;
    const ids = alias.expression === 'mcpTools' ? [undefined] : (alias.bytesCheck.captures ?? []);
    for (const id of ids) {
      const capture = id === undefined ? undefined : goldens.tools.find((t) => t.id === id)!;
      const bytes = JSON.stringify(capture ? router.mcpToolsFor(resolvedOf(capture).lockedPortal) : router.mcpTools);
      if (bytes !== withHostedTools(target.output)) failures.push(`alias ${alias.name}${id ? ` in ${id}` : ''}`);
    }
  }
  const goldenNames = DATA_COMMONS_V2.names(goldens.facts.sourceIdForToolName.slice(0, -1).map((f) => f.tool));
  if (JSON.stringify(router.mcpTools.map((t) => t.function.name)) !== JSON.stringify([...goldenNames, ...HOSTED_NAMES])) failures.push('fact: tool names');
  for (const { tool, sourceId } of goldens.facts.sourceIdForToolName) {
    if (router.sourceIdForToolName(tool) !== decode(sourceId)) failures.push(`fact: source of ${tool}`);
  }
  const seen = new Set(goldenNames);
  for (const source of HOSTED) {
    for (const name of source.toolNames) {
      if (seen.has(name)) continue;
      seen.add(name);
      if (router.sourceIdForToolName(name) !== source.sourceId) failures.push(`fact: source of ${name}`);
    }
  }
  for (const fact of goldens.facts.offered) {
    const configured = readMcpEnv(fact.env);
    if (JSON.stringify(router.withheldToolNames(configured)) !== JSON.stringify([...fact.withheldToolNames, ...WITHHELD_HOSTED_NAMES])) {
      failures.push(`fact: withheld ${JSON.stringify(fact.env)}`);
    }
    if (JSON.stringify(router.offeredSkillSources(configured)) !== JSON.stringify([...fact.offeredSkillSources, PACK_ID])) failures.push(`fact: offered ${JSON.stringify(fact.env)}`);
  }
  const inLoopPrompt = await router.aliasedInLoopSystemPrompt({
    configured: readMcpEnv(inLoopFixture.input.env),
    today: inLoopFixture.input.today,
    publicationHost: inLoopFixture.input.publicationHost,
    fetchPrompt: async () => 'Fixture Socrata guidance.',
    fetchInstructions: async () => null,
    loaded: inLoopFixture.input.loaded,
  });
  if (inLoopPrompt !== inLoopFixture.output) failures.push('in-loop fixture in-loop-one-source.json');
  const outcomes = (await inLoopOutcomes(router)) as Record<string, unknown[]>;
  const reference = (await inLoopOutcomes(civicRouter)) as Record<string, unknown[]>;
  for (const key of Object.keys(reference)) {
    reference[key]!.forEach((value, i) => {
      if (JSON.stringify(outcomes[key]![i]) !== JSON.stringify(value)) failures.push(`in-loop ${key}[${i}]`);
    });
  }
  return failures;
}

/** A0.2's check: every golden holds over `router`; on a failure, the message
 *  names each mirror difference of its manifest. */
async function assertGoldens(router: CivicRouter): Promise<void> {
  const failures = await goldenFailures(router);
  if (failures.length > 0) {
    throw new assert.AssertionError({
      message: `goldens differ: ${failures.join(', ')}; the manifest differs from CIVIC_MANIFEST at: ${mirrorDifferences(router.manifest).join(', ') || 'nothing'}`,
    });
  }
}

test('A0.2: the goldens are what this test expects (42 prompts, 5 tools arrays, 4 aliases), and civicRouter reproduces them', async () => {
  assert.equal(goldens.prompts.length, 42);
  assert.equal(goldens.tools.length, 5);
  assert.equal(goldens.aliases.length, 4);
  assert.deepEqual(await goldenFailures(civicRouter), []);
});

test('A0.2: createCivicRouter(manifestFromInventory(file, the civic kinds)) reproduces every golden and the in-loop fixture byte for byte', async () => {
  await assertGoldens(LOADED_ROUTER);
});

test("A0.2: harnessDefinition over the loaded manifest gives civicRouter's hash, for every selection and chooser", () => {
  const configured = readMcpEnv({ SOCRATA_MCP_URL: 'https://socrata-mcp.example.org' });
  const components = [{ id: '@typedstandards/civic-typed-router', version: '0.6.0' }];
  for (const selection of [undefined, [], ['socrata'], ['nyc-record', 'data-commons']]) {
    for (const chosenBy of ['reader', 'model', 'instance'] as const) {
      const input = { configured, selection, chosenBy, components };
      assert.equal(LOADED_ROUTER.harnessDefinition(input).hash, civicRouter.harnessDefinition(input).hash);
    }
  }
});

test('A0.2 decoy: the file with one description changed by one character fails the goldens, naming the entry and the field', async () => {
  const copy = readInventory();
  const entry = entryIn(copy, 'socrata') as { description: string };
  entry.description = `${entry.description.slice(0, -1)}!`;
  const router = createCivicRouter(codeListOf(manifestFromInventory(copy, KINDS)));
  const failures = await goldenFailures(router);
  assert.ok(failures.includes('in-loop fixture in-loop-one-source.json'), `the goldens bite: ${failures.join(', ')}`);
  await assert.rejects(assertGoldens(router), /the manifest differs from CIVIC_MANIFEST at: socrata\.description$/);
});

// --- The loader's refusals -------------------------------------------------------------

test('manifestFromInventory refuses, naming the alias and the field: an unknown kind or serverType, tools that differ from toolsRef', () => {
  const refused = (sourceId: string, change: (entry: Record<string, unknown>) => void, pattern: RegExp) => {
    const copy = readInventory();
    change(entryIn(copy, sourceId) as unknown as Record<string, unknown>);
    assert.throws(() => manifestFromInventory(copy, KINDS), (error: unknown) => error instanceof InventoryLoadError && pattern.test(error.message));
  };
  refused('socrata', (e) => (e.kind = 'widget'), /: socrata: kind: "widget" is neither/);
  refused('data-commons', (e) => (e.serverType = 'arcgis'), /: data_commons: serverType: no kind for "arcgis"/);
  refused('boston-opencontext', (e) => ((e.toolsRef as { sha256: string }).sha256 = '0'.repeat(64)), /: boston_opencontext: toolsRef\.sha256: is 0{64}; the kind's schemas hash to 5942af35/);
  refused('nyc-charter', (e) => (e.toolsRef as { toolNames: string[] }).toolNames.pop(), /: nyc_charter: toolsRef\.toolNames: names /);
  // A source a kind has no code for is held since 0.13.0, not refused (S6a A1-3, `loader-at-scale.test.ts`).
  refused('nys-legislation', (e) => ((e.hostings as { version: string }[])[0]!.version = '2.5.0'), /: nys_legislation: hostings: the mirror is @betanyc\/nys-openlegislation-mcp@4\.2\.0's tools\/list/);
  refused('socrata', (e) => (e.guidanceRef = { kind: 'none' }), /: socrata: guidanceRef\.kind: is "none"; this source's guidance is prompt/);
  refused('data-commons', (e) => ((e.prompt as Record<string, unknown>).preambleEntry = 'text'), /: data_commons: prompt\.preambleEntry: /);
});

test("manifestFromInventory holds a server's toolsRef to its kind's schemas: every name, and the whole hash", () => {
  const FILE_REF = entryIn(readInventory(), 'nyc-charter').toolsRef!;
  const refused = (ref: { toolNames?: readonly string[]; sha256?: string }, field: string) => {
    const copy = readInventory();
    Object.assign(entryIn(copy, 'nyc-charter').toolsRef!, ref);
    assert.throws(
      () => manifestFromInventory(copy, KINDS),
      (error: unknown) => error instanceof InventoryLoadError && error.alias === 'nyc_charter' && error.field === field,
      `${field}: ${JSON.stringify(ref)}`,
    );
  };
  // The right count and the right hash, with one name that is not the server's.
  refused({ toolNames: ['no_such_tool', ...FILE_REF.toolNames.slice(1)] }, 'toolsRef.toolNames');
  // The right start, with the last character changed, and cut short.
  refused({ sha256: `${FILE_REF.sha256.slice(0, -1)}${FILE_REF.sha256.endsWith('0') ? '1' : '0'}` }, 'toolsRef.sha256');
  refused({ sha256: FILE_REF.sha256.slice(0, 8) }, 'toolsRef.sha256');
});

// --- A0.5: the pack kind ----------------------------------------------------------------

const PORTAL = 'data.cityofnewyork.us';
const DATASET = 'dg92-zbpx';

/** A pin naming `get_data` and `fetch`, and `search` for a portal-only
 *  filter (offered on an instance configured for that portal). The values
 *  are placeholders: the loader holds a pin's form, never a live server. */
const pinsFor = (filter: Record<string, string>) => [
  {
    serverName: 'socrata-mcp-server',
    serverVersion: '0.9.2',
    tools: { get_data: 'a'.repeat(64), fetch: 'b'.repeat(64), ...(filter.dataset_id === undefined ? { search: 'c'.repeat(64) } : {}) },
  },
];

/** A pack over the Socrata server, as an inventory entry, its hash its packHash. */
function packEntry(filter: Record<string, string>, extra: Partial<InventoryPackEntry> = {}): InventoryPackEntry {
  const entry: InventoryPackEntry = {
    kind: 'pack',
    id: 'test-pack@example',
    alias: 'city_record',
    sourceId: 'city-record',
    displayName: 'City Record (a test pack)',
    base: SOCRATA_ID,
    basePins: pinsFor(filter),
    filter,
    api: { platform: 'socrata', ...(filter.portal !== undefined ? { host: filter.portal } : {}), ...(filter.dataset_id !== undefined ? { dataset: filter.dataset_id } : {}) },
    author: 'a test',
    version: '1.0.0',
    place: { country: 'US', level: 'local', names: ['New York City'] },
    categories: ['public-notices'],
    description: 'A test pack: one dataset on one Socrata portal, read through the Socrata server.',
    freshness: 'Live: queries reach the portal when they are made.',
    provenance: { addedOn: '2026-11-06', from: 'hand', by: 'src/inventory.test.ts', sourceUrl: 'src/inventory.test.ts' },
    ...extra,
  };
  return { ...entry, hash: packHash(entry) };
}

/** The file's entries of the code list (the eight), then `packs`. */
const withPacks = (...packs: InventoryPackEntry[]): InventoryDocument => {
  const file = readInventory();
  return { ...file, entries: [...codeEntries(file), ...packs] };
};

const EVERY_SOURCE = readMcpEnv({
  SOCRATA_MCP_URL: 'https://socrata-mcp.example.org',
  BOSTON_OPENCONTEXT_MCP_URL: 'https://boston-mcp.example.org/mcp',
  NYC_CHARTER_HOSTING: 'sandbox',
  NYC_CHECKBOOK_HOSTING: 'sandbox',
  NYS_LEGISLATION_HOSTING: 'sandbox',
});

type Parameters = { properties: Record<string, { enum?: string[]; pattern?: string; description?: string }> };
const params = (tool: { function: { parameters?: unknown } }) => tool.function.parameters as Parameters;

test('A0.5: the eight and a pack over socrata (a portal and a dataset fixed) load, and a router built over them passes the startup checks', () => {
  const manifest = manifestFromInventory(withPacks(packEntry({ portal: PORTAL, dataset_id: DATASET })), KINDS);
  assert.equal(manifest.length, CIVIC_MANIFEST.length + 1);
  const router = createCivicRouter(manifest);
  const pack = router.manifest.at(-1)!;
  assert.equal(pack.sourceId, 'city-record');
  assert.equal(pack.base, 'socrata');
  // The code list's entries are unchanged by the pack: the mirror holds over them.
  assert.deepEqual(mirrorDifferences(manifest.slice(0, -1)), []);
  assert.deepEqual(
    manifest.flatMap((entry) => (entry.base === undefined ? [] : [entry.sourceId])),
    ['nyc-record', 'city-record'],
    'a server entry carries no base; each pack does',
  );
});

test("A0.5: the pack's tools are <alias>__get_data and <alias>__fetch, each held to the pack's portal and dataset as the portal lock holds a portal", () => {
  const router = createCivicRouter(manifestFromInventory(withPacks(packEntry({ portal: PORTAL, dataset_id: DATASET })), KINDS));
  const pack = router.manifest.at(-1)!;
  assert.deepEqual(pack.toolNames, ['get_data', 'fetch']);
  assert.deepEqual(
    pack.tools.map((t) => t.function.name),
    ['get_data', 'fetch'],
    'the bare view names them by their upstream names',
  );
  const exposed = router.aliasedMcpTools.filter((t) => t.function.name.startsWith('city_record__'));
  assert.deepEqual(exposed.map((t) => t.function.name), ['city_record__get_data', 'city_record__fetch']);
  const [getData, fetchTool] = exposed as [(typeof exposed)[number], (typeof exposed)[number]];
  // get_data: the lock's rewrite for the pack's portal, and the dataset fixed.
  assert.deepEqual(params(getData).properties.portal!.enum, [PORTAL]);
  assert.deepEqual(params(getData).properties.dataset_id!.enum, [DATASET]);
  assert.match(getData.function.description!, new RegExp(`A call naming any other portal is refused and returns no data\\.`));
  assert.match(getData.function.description!, new RegExp(`A call naming any other dataset is refused and returns no data\\.$`));
  // fetch: an identifier on the pack's portal and dataset only.
  const id = params(fetchTool).properties.id!;
  assert.ok(new RegExp(id.pattern!).test(`dataset:${PORTAL}:${DATASET}`));
  assert.ok(new RegExp(id.pattern!).test(`record:${PORTAL}:${DATASET}:row-1`));
  assert.ok(!new RegExp(id.pattern!).test(`dataset:${PORTAL}:erm2-nwe9`), 'another dataset');
  assert.ok(!new RegExp(id.pattern!).test(`dataset:data.cityofchicago.org:${DATASET}`), 'another portal');
  assert.match(fetchTool.function.description!, /naming any other portal or dataset is refused and returns no data\.$/);
  // The pack's text names its own tools in the aliased view, and no tool it does not have.
  assert.match(fetchTool.function.description!, /use city_record__get_data with type=query/);
  assert.doesNotMatch(JSON.stringify(exposed), /city_record__search|socrata__/);
  // The base's own tools are untouched.
  assert.deepEqual(
    router.aliasedMcpTools.filter((t) => t.function.name.startsWith('socrata__')),
    civicRouter.aliasedMcpTools.filter((t) => t.function.name.startsWith('socrata__')),
  );
});

test('A0.5: the __search rule. A dataset pack exposes no __search on any instance, its own portal configured included; a portal-only pack exposes it only when its portal is the one the server is configured for', () => {
  const names = (kinds: ReturnType<typeof civicKinds>, filter: Record<string, string>) =>
    createCivicRouter(manifestFromInventory(withPacks(packEntry(filter)), kinds))
      .aliasedMcpTools.map((t) => t.function.name)
      .filter((n) => n.startsWith('city_record__'));
  // A dataset filter: never.
  assert.deepEqual(names(CIVIC_KINDS, { portal: PORTAL, dataset_id: DATASET }), ['city_record__get_data', 'city_record__fetch']);
  assert.deepEqual(names(civicKinds({ socrataPortal: PORTAL }), { portal: PORTAL, dataset_id: DATASET }), ['city_record__get_data', 'city_record__fetch']);
  // A portal-only pack over a portal other than the configured one: no.
  assert.deepEqual(names(civicKinds({ socrataPortal: 'data.cityofchicago.org' }), { portal: PORTAL }), ['city_record__get_data', 'city_record__fetch']);
  // Nothing known of the configured portal (CIVIC_KINDS): no.
  assert.deepEqual(names(CIVIC_KINDS, { portal: PORTAL }), ['city_record__get_data', 'city_record__fetch']);
  // Its own portal configured: yes, as the lock rewrites it.
  const router = createCivicRouter(manifestFromInventory(withPacks(packEntry({ portal: PORTAL })), civicKinds({ socrataPortal: PORTAL })));
  const exposed = router.aliasedMcpTools.filter((t) => t.function.name.startsWith('city_record__'));
  assert.deepEqual(exposed.map((t) => t.function.name), ['city_record__get_data', 'city_record__search', 'city_record__fetch']);
  assert.match(exposed[1]!.function.description!, new RegExp(`This instance queries one Socrata portal only, ${PORTAL.replace(/\./g, '\\.')}\\.`));
  assert.match(exposed[2]!.function.description!, /Identifier|identifier/);
  assert.equal(params(exposed[2]!).properties.id!.description, `Identifier returned by the city_record__search tool, e.g. "dataset:${PORTAL}:<dataset-id>"`);
});

test("A0.5: dispatch names the base's server and the pack's id: sourceForAliasedName and resolveCalledName carry base; the pack's hostings and consent default are the base's", () => {
  const router = createCivicRouter(manifestFromInventory(withPacks(packEntry({ portal: PORTAL, dataset_id: DATASET })), KINDS));
  assert.deepEqual(router.sourceForAliasedName('city_record__get_data'), {
    exposedName: 'city_record__get_data',
    sourceId: 'city-record',
    alias: 'city_record',
    upstreamName: 'get_data',
    normalized: false,
    base: 'socrata',
  });
  // Resolved against the offered sources like any entry's name, with its base.
  assert.deepEqual(router.resolveCalledName('city_record__fetch', EVERY_SOURCE), {
    ok: true,
    spelling: 'aliased',
    exposedName: 'city_record__fetch',
    sourceId: 'city-record',
    alias: 'city_record',
    upstreamName: 'fetch',
    base: 'socrata',
  });
  // A server entry's tool carries no base, in this router and in civicRouter;
  // in CIVIC_MANIFEST only the pack's do: City Record's (in 0.11.0, the Boston CKAN pack's too).
  assert.equal(Object.hasOwn(router.sourceForAliasedName('socrata__get_data')!, 'base'), false);
  assert.deepEqual(
    [...civicRouter.dispatchMap.values()].filter((target) => Object.hasOwn(target, 'base')).map((target) => `${target.exposedName} -> ${target.base}`),
    [
      'nyc_record__get_data -> socrata',
      'nyc_record__fetch -> socrata',
    ],
    "only the packs' targets carry base",
  );
  const socrataCall = civicRouter.resolveCalledName('socrata__get_data', EVERY_SOURCE);
  assert.ok(socrataCall.ok && !Object.hasOwn(socrataCall, 'base'));
  const pack = router.manifest.at(-1)!;
  const socrata = router.manifest[0]!;
  assert.equal(pack.hostings, socrata.hostings);
  assert.equal(pack.consentDefault, socrata.consentDefault);
  assert.equal(pack.configuration, socrata.configuration);
  // A bare get_data is now ambiguous between the base and the pack.
  const bare = router.resolveCalledName('get_data', EVERY_SOURCE);
  assert.ok(!bare.ok && bare.reason === 'ambiguous');
  // sourceIdForToolName answers by bare name, the first entry that declares it: the base.
  assert.equal(router.sourceIdForToolName('get_data'), 'socrata');
});

test("A0.5 decoy: createCivicRouter over a hand-built manifest refuses a pack whose base names no entry, with the pack's alias", () => {
  const manifest = manifestFromInventory(withPacks(packEntry({ portal: PORTAL, dataset_id: DATASET })), KINDS);
  const orphan = [...manifest.slice(0, -1), { ...manifest.at(-1)!, base: 'no-such-source' }];
  assert.throws(
    () => createCivicRouter(orphan),
    (error: unknown) =>
      error instanceof ToolNameError &&
      error.problems.length === 1 &&
      error.problems[0]!.kind === 'pack-base' &&
      /^Pack "city_record" \(source "city-record"\) names base "no-such-source", which no entry of the manifest is\./.test(error.message),
  );
  // The same pack with its base removed from the manifest.
  assert.throws(() => createCivicRouter(manifest.filter((entry) => entry.sourceId !== 'socrata')), /Pack "city_record" .* names base "socrata", which no entry of the manifest is\./);
});

test("A0.5 decoy: createCivicRouter over a hand-built manifest refuses a pack whose base is a pack, with the pack's alias", () => {
  const manifest = manifestFromInventory(withPacks(packEntry({ portal: PORTAL, dataset_id: DATASET })), KINDS);
  const first = manifest.at(-1)!;
  const second = { ...first, alias: 'second_pack', sourceId: 'second-pack', base: 'city-record', tools: first.tools, toolsFor: undefined };
  assert.throws(
    () => createCivicRouter([...manifest, second]),
    (error: unknown) =>
      error instanceof ToolNameError &&
      error.problems.length === 1 &&
      error.problems[0]!.kind === 'pack-base' &&
      /^Pack "second_pack" \(source "second-pack"\) names base "city-record", which is itself a pack\./.test(error.message),
  );
});

test("A0.5: the pack's guidance is its own text, as text the router does not own; composed into the prompt with the base's", async () => {
  const text = 'Read `get_data` with type "query" for the notices.';
  const router = createCivicRouter(
    manifestFromInventory(withPacks(packEntry({ portal: PORTAL, dataset_id: DATASET }, { guidance: { kind: 'inline', text, blockSha256: sha256Hex(text) } })), KINDS),
  );
  const pack = router.manifest.at(-1)!;
  assert.equal(await pack.guidance.fetchText({ publicationHost: null, fetchPrompt: async () => '', fetchInstructions: async () => null }), text);
  const prompt = await router.aliasedBuildSystemPrompt({
    configured: EVERY_SOURCE,
    today: '2026-11-06',
    publicationHost: null,
    fetchPrompt: async () => 'Fixture Socrata guidance.',
    fetchInstructions: async () => null,
    selection: ['socrata', 'city-record'],
  });
  assert.ok(prompt.includes('Read `city_record__get_data` with type "query" for the notices.'), 'the anchored rewrite names the pack\'s tool');
  assert.ok(prompt.includes('**City Record (a test pack)** — A test pack'), 'a preamble entry composed from its display name and description');
  // A text whose hash is not its blockSha256 is refused.
  assert.throws(
    () => manifestFromInventory(withPacks(packEntry({ portal: PORTAL }, { guidance: { kind: 'inline', text, blockSha256: '0'.repeat(64) } })), KINDS),
    /city_record: guidance\.blockSha256: the text hashes to /,
  );
});

test("A0.5 decoys: a pack whose base names no entry, a pack, or a kind with no pack is refused with the pack's alias; a filter argument a Socrata pack cannot fix is refused", () => {
  const refuses = (doc: InventoryDocument, pattern: RegExp) =>
    assert.throws(() => manifestFromInventory(doc, KINDS), (error: unknown) => error instanceof InventoryLoadError && error.alias === 'city_record' && pattern.test(error.message));
  refuses(withPacks(packEntry({ portal: PORTAL }, { base: 'no-such-source' })), /city_record: base: "no-such-source" names no server entry's id$/);
  refuses(
    withPacks(packEntry({ portal: PORTAL }, { alias: 'other_pack', sourceId: 'other-pack', id: 'other-pack@example' }), packEntry({ portal: PORTAL }, { base: 'other-pack@example' })),
    /city_record: base: "other-pack@example" is a pack/,
  );
  const dataCommonsId = entryIn(FILE, 'data-commons').id;
  refuses(withPacks(packEntry({ portal: PORTAL }, { base: dataCommonsId })), /city_record: base: the kind of ".+" \(mcp-remote\) takes no pack/);
  refuses(withPacks(packEntry({ portal: PORTAL, where: 'x' })), /city_record: filter\.where: a Socrata pack fixes only portal and dataset_id/);
  refuses(withPacks(packEntry({ dataset_id: DATASET })), /city_record: filter\.portal: a Socrata pack fixes its portal/);
  // A toolsRef on a pack holds the tools the loader builds.
  const built = manifestFromInventory(withPacks(packEntry({ portal: PORTAL, dataset_id: DATASET })), KINDS).at(-1)!;
  const ref = { toolNames: ['get_data', 'fetch'], sha256: toolsSha256(built.tools) };
  assert.equal(manifestFromInventory(withPacks(packEntry({ portal: PORTAL, dataset_id: DATASET }, { toolsRef: ref })), KINDS).length, CIVIC_MANIFEST.length + 1);
  refuses(withPacks(packEntry({ portal: PORTAL }, { toolsRef: ref })), /city_record: toolsRef\.sha256: /);
});

test('A0.5: a pack offered with its base, under the base\'s configuration (a required base: always)', () => {
  const router = createCivicRouter(manifestFromInventory(withPacks(packEntry({ portal: PORTAL, dataset_id: DATASET })), KINDS));
  assert.deepEqual(router.offeredSkillSources(readMcpEnv({ SOCRATA_MCP_URL: 'https://socrata-mcp.example.org' })), ['socrata', 'data-commons', 'nyc-record', 'city-record']);
  const tool = router.aliasedLoadSourceTool({ configured: EVERY_SOURCE });
  assert.match(JSON.stringify(tool), /"city_record"/);
});

// --- Purity of the loaded manifest's text ------------------------------------------------

test('the loaded manifest holds no entry of CIVIC_MANIFEST itself: every entry is built from the file and the kinds', () => {
  for (const [i, entry] of LOADED.entries()) {
    assert.notEqual(entry, CIVIC_MANIFEST[i] as CivicManifestEntry, `${entry.sourceId} is a new object`);
  }
});

// --- S2-C (hub #317): the route-identity conventions --------------------------------

test("A1.5: the pack's base is the Socrata entry's id in the file and the mirror; its manifest base is socrata; its two names are S2-B's owed words", () => {
  const pack = FILE_PACK();
  assert.equal(pack.base, SOCRATA_ID);
  assert.equal(NYC_RECORD_ENTRY.base, 'socrata');
  assert.equal(pack.displayName, 'NYC City Record');
  assert.equal((pack.prompt as { lockMention: string }).lockMention, 'City Record for New York City notices');
  assert.equal(NYC_RECORD_ENTRY.displayName, 'NYC City Record');
  assert.equal(NYC_RECORD_ENTRY.prompt?.lockMention, 'City Record for New York City notices');
  // The pack's version under ADR-0039's form (1.2 since inventory version 8, whose
  // freshness lines moved its hashed entry), and derivedFrom holding version 2's provenance pin.
  assert.equal(pack.version, '1.2');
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
  // No file, commit or fileSha256 (schema 3); since version 8, the curated revision's read.
  assert.deepEqual(Object.keys(pack.provenance as object), ['addedOn', 'from', 'by', 'sourceUrl', 'read']);
});

test("A1.3: basePins[0] is the capture's serverInfo and the hashes of its get_data and fetch; the Socrata entry's toolsRef.fixture names the capture", () => {
  const capture: { initialize: { serverInfo: { name: string; version: string } }; tools: McpListedTool[] } = JSON.parse(readFileSync(join(FIXTURES, 'socrata-tools.json'), 'utf8'));
  const tool = (name: string) => capture.tools.find((t) => t.name === name)!;
  const pack = FILE_PACK();
  assert.deepEqual(pack.basePins, [
    {
      serverName: capture.initialize.serverInfo.name,
      serverVersion: capture.initialize.serverInfo.version,
      tools: { get_data: mcpToolSchemaSha256(tool('get_data')), fetch: mcpToolSchemaSha256(tool('fetch')) },
    },
  ]);
  assert.equal(entryIn(FILE, 'socrata').toolsRef!.fixture, 'packages/civic-typed-router/src/__fixtures__/socrata-tools.json');
});

test('A1.6: routesByApi over the file groups socrata with nyc-record, and (since version 4) Boston OpenContext with the CKAN server, and leaves the rest alone; no router code calls it', () => {
  // Version 4 also grouped the Boston pack with both; version 5 retires it.
  // Over the code list's entries of the file: a later version's packs join the socrata group.
  assert.deepEqual(routesByApi({ entries: codeEntries(FILE) }), [
    { api: { platform: 'socrata' }, sourceIds: ['socrata', 'nyc-record'] },
    { api: { platform: 'ckan' }, sourceIds: ['boston-opencontext', 'ckan-server'] },
  ]);
});

test('A1.5: manifestFromInventory refuses a second id, naming the entry and the first holder', () => {
  const copy = readInventory();
  const bostonId = entryIn(copy, 'boston-opencontext').id;
  (entryIn(copy, 'nyc-checkbook') as { id: string }).id = bostonId;
  assert.throws(
    () => manifestFromInventory(copy, KINDS),
    (error: unknown) =>
      error instanceof InventoryLoadError &&
      error.alias === 'nyc_checkbook' &&
      error.field === 'id' &&
      error.message === `manifestFromInventory: nyc_checkbook: id: "${bostonId}" is also boston_opencontext's id; an id is unique in the file`,
  );
  // A pack's id counts too.
  assert.throws(() => manifestFromInventory(withPacks(packEntry({ portal: PORTAL, dataset_id: DATASET }, { id: FILE_PACK().id, alias: 'other', sourceId: 'other' })), KINDS), /: other: id: .* is also nyc_record's id/);
});

/** The file with the pack changed by `change`, its hash restated. */
const packChanged = (change: (pack: Record<string, unknown>) => void): InventoryDocument => {
  const copy = readInventory();
  const pack = entryIn(copy, 'nyc-record') as unknown as Record<string, unknown>;
  change(pack);
  pack.hash = packHash(pack as unknown as InventoryPackEntry);
  return copy;
};
const refusedPack = (doc: InventoryDocument, field: string, pattern: RegExp) =>
  assert.throws(
    () => manifestFromInventory(doc, KINDS),
    (error: unknown) => error instanceof InventoryLoadError && error.alias === 'nyc_record' && error.field === field && pattern.test(error.message),
    `${field}: ${pattern}`,
  );

test("A1.5: manifestFromInventory refuses a base naming no server's id, by name; a base by sourceId names the id to use", () => {
  refusedPack(packChanged((p) => (p.base = 'socrata')), 'base', /: "socrata" is a sourceId; a pack names its base by the server entry's id \("socrata-mcp-server@https:\/\/github\.com\/npstorey\/socrata-mcp-server"\)$/);
  refusedPack(packChanged((p) => (p.base = 'socrata-mcp-server@https://github.com/someone-else/socrata-mcp-server')), 'base', /names no server entry's id$/);
});

test('A1.5: manifestFromInventory refuses a pack with no basePins, a malformed pin, a pin that leaves out a tool the pack calls, and one naming a tool the base lacks', () => {
  refusedPack(packChanged((p) => delete p.basePins), 'basePins', /is missing or empty/);
  refusedPack(packChanged((p) => (p.basePins = [])), 'basePins', /is missing or empty/);
  const pin = () => structuredClone(FILE_PACK().basePins![0]!) as unknown as Record<string, unknown> & { tools: Record<string, string> };
  refusedPack(packChanged((p) => (p.basePins = [{ ...pin(), serverVersion: '' }])), 'basePins[0].serverVersion', /not a non-empty string/);
  refusedPack(packChanged((p) => (p.basePins = [{ ...pin(), capture: 'x.json' }])), 'basePins[0].capture', /serverName, serverVersion and tools only/);
  refusedPack(packChanged((p) => (p.basePins = [{ ...pin(), tools: { ...pin().tools, fetch: 'F'.repeat(64) } }])), 'basePins[0].tools.fetch', /64 lowercase hex/);
  const noFetch = pin();
  delete noFetch.tools.fetch;
  refusedPack(packChanged((p) => (p.basePins = [noFetch])), 'basePins[0].tools', /the pack calls "fetch", which no member pins$/);
  refusedPack(packChanged((p) => (p.basePins = [pin(), { ...pin(), tools: { ...pin().tools, query: 'd'.repeat(64) } }])), 'basePins[1].tools.query', /is not a tool of the base/);
  // A pin may also name search, a base tool this dataset pack does not call; two pins load.
  const both = packChanged((p) => (p.basePins = [pin(), { ...pin(), serverVersion: '0.9.3', tools: { ...pin().tools, search: 'e'.repeat(64) } }]));
  assert.equal(manifestFromInventory(both, KINDS).find((e) => e.sourceId === 'nyc-record')!.pack!.basePins.length, 2);
});

test("A1.5: the Socrata kind holds a pack's api to its filter: platform socrata, host its portal, dataset its dataset_id", () => {
  refusedPack(packChanged((p) => ((p.api as Record<string, string>).host = 'data.cityofchicago.org')), 'api.host', /is "data\.cityofchicago\.org"; a Socrata pack's host is its filter\.portal, "data\.cityofnewyork\.us"$/);
  refusedPack(packChanged((p) => delete (p.api as Record<string, string>).host), 'api.host', /is absent; a Socrata pack's host is its filter\.portal, "data\.cityofnewyork\.us"$/);
  refusedPack(packChanged((p) => ((p.api as Record<string, string>).dataset = 'erm2-nwe9')), 'api.dataset', /its filter\.dataset_id, "dg92-zbpx"$/);
  refusedPack(packChanged((p) => delete (p.api as Record<string, string>).dataset), 'api.dataset', /is absent; a Socrata pack's dataset is its filter\.dataset_id, "dg92-zbpx"$/);
  refusedPack(packChanged((p) => ((p.api as Record<string, string>).platform = 'ckan')), 'api.platform', /is "ckan"/);
  refusedPack(packChanged((p) => delete p.api), 'api', /is missing/);
  // A portal-only pack states no dataset.
  assert.equal(manifestFromInventory(withPacks(packEntry({ portal: PORTAL })), KINDS).length, CIVIC_MANIFEST.length + 1);
  assert.throws(() => manifestFromInventory(withPacks(packEntry({ portal: PORTAL }, { api: { platform: 'socrata', host: PORTAL, dataset: DATASET } })), KINDS), /city_record: api\.dataset: is "dg92-zbpx"; the filter fixes no dataset_id/);
});

test("manifestFromInventory holds a pack's inline guidance to its blockSha256: a wrong one and an absent one are each refused", () => {
  const guidance = (p: Record<string, unknown>) => p.guidance as { kind: string; blockSha256?: string };
  assert.equal(guidance(FILE_PACK() as unknown as Record<string, unknown>).kind, 'inline');
  refusedPack(packChanged((p) => (guidance(p).blockSha256 = '0'.repeat(64))), 'guidance.blockSha256', /the text hashes to [0-9a-f]{64}$/);
  refusedPack(packChanged((p) => delete guidance(p).blockSha256), 'guidance.blockSha256', /the text hashes to [0-9a-f]{64}$/);
});

test("A1.7 (G0-C1 = A): the Data Commons entry's id is the endpoint form in the file and the mirror, and its freshnessSource no longer names agent-toolkit's server", () => {
  const item = FILE.entries.find((e) => e.sourceId === 'data-commons')!;
  const mirror = CIVIC_MANIFEST.find((e) => e.sourceId === 'data-commons')!;
  assert.equal(item.id, 'Data Commons MCP Server@https://api.datacommons.org/mcp');
  assert.equal(mirror.id, item.id);
  assert.equal(mirror.freshnessSource, item.freshnessSource);
  assert.doesNotMatch(item.freshnessSource!, /agent-toolkit/);
  assert.match(item.freshnessSource!, /datacommonsorg\/mixer/);
  assert.deepEqual(item.api, { platform: 'data-commons', host: 'api.datacommons.org' });
  // A space in an id is carried as it is: the loaded router accepts it and offers the source by its alias.
  assert.equal(LOADED_ROUTER.manifest.find((e) => e.sourceId === 'data-commons')!.id, item.id);
  assert.equal(LOADED_ROUTER.sourceForAliasedName('data_commons__get_observations')?.sourceId, 'data-commons');
});

// --- S6a A1-7 (hub issue 346): a hundred-entry version --------------------------------

/** A hundred-entry version: the file's entries of the code list, then
 *  portal-only Socrata packs (`__fixtures__/hundred-inventory.mjs`). */
const HUNDRED_DOC: InventoryDocument = hundredInventory({
  file: FILE,
  codeIds: CODE_IDS,
  router: { packHash, mcpToolSchemaSha256 },
  capture: JSON.parse(readFileSync(join(FIXTURES, 'socrata-tools.json'), 'utf8')),
});

test("A1-7: a hundred-entry version loads; each entry of the code list is its entry with the same id, field for field; the goldens hold over those entries; and each of its packs is read as City Record is", async () => {
  assert.equal(HUNDRED, 100);
  assert.equal(HUNDRED_DOC.entries.length, HUNDRED);
  const all = manifestFromInventory(HUNDRED_DOC, KINDS);
  assert.equal(all.length, HUNDRED);
  assert.deepEqual(mirrorDifferences(all), []);
  await assertGoldens(createCivicRouter(codeListOf(all)));

  const router = createCivicRouter(all);
  const u = 'https://socrata-mcp.example.org';
  const set = readMcpEnv({ SOCRATA_MCP_URL: u });
  const lockedTo = (portal: string): McpRegistryEnv => ({ ...EVERY_SOURCE, lockedPortal: portal });
  const packs = HUNDRED_DOC.entries.filter((e): e is InventoryPackEntry => e.kind === 'pack');
  assert.equal(packs.length, HUNDRED - CIVIC_MANIFEST.length + 1, "City Record and the generated packs");
  for (const pack of packs) {
    const portal = pack.filter.portal!;
    const another = portal === 'data.cityofchicago.org' ? 'data.cityofnewyork.us' : 'data.cityofchicago.org';
    const row = (configured: McpRegistryEnv) => router.sourcesOffered(configured).find((s) => s.sourceId === pack.sourceId)?.reason;
    assert.equal(row(set), 'configured', `${pack.sourceId}: offered`);
    assert.equal(router.configuredSources(set)[pack.sourceId], u, `${pack.sourceId}: keyed by the Socrata address`);
    assert.equal(row(lockedTo(portal)), 'configured', `${pack.sourceId}: locked to its own portal`);
    assert.equal(row(lockedTo(another)), 'not-configured', `${pack.sourceId}: locked to another portal`);
    assert.equal(Object.hasOwn(router.configuredSources(lockedTo(another)), pack.sourceId), false, `${pack.sourceId}: no key under another portal's lock`);
  }
});

// --- S6a, the curated revision (hub issue 346): two freshness lines --------------------
//
// The Socrata server reuses only what `fetch` returns: a row fetched by its ID,
// for five minutes (socrata-mcp-server 0.9.2, src/utils/cache.ts, documentCache).
// The Socrata entry's line no longer says a dataset's metadata is reused, and
// City Record's pack, a pack over that server, no longer says every call
// queries the dataset. Each line is pinned in the file and in the code list.

/** The Socrata entry's line: the portal packs' template line, "the portal" for the domain. */
const SOCRATA_FRESHNESS = "Live: queries reach the portal when they are made (a row fetched by its ID may be reused for up to five minutes); each dataset updates on its publisher's schedule.";
/** City Record's pack's line: the template line with its domain, then the dataset's cadence. */
const NYC_RECORD_FRESHNESS = 'Live: queries reach data.cityofnewyork.us when they are made (a row fetched by its ID may be reused for up to five minutes); the City Record Online dataset is updated daily.';
/** City Record's pack's freshnessSource: the publisher's cadence, then the base's reuse. */
const NYC_RECORD_FRESHNESS_SOURCE =
  "The publisher's README for version 1.1.0, \"Data source\" (github.com/BetaNYC/nyc-record-mcp): the City Record Online dataset on NYC Open Data \"is updated daily and includes notices published in the official City Record since 2015\". The reuse is its base's: the Socrata server's fetch keeps a result for five minutes (socrata-mcp-server 0.9.2 at commit 3163601, src/utils/cache.ts, documentCache).";

test("the curated revision: the file's Socrata entry states that only a row fetched by its ID is reused", () => {
  assert.equal(entryIn(FILE, 'socrata').freshness, SOCRATA_FRESHNESS);
});

test("the curated revision: the code list's Socrata entry carries the file's line", () => {
  assert.equal(CIVIC_MANIFEST.find((e) => e.sourceId === 'socrata')!.freshness, SOCRATA_FRESHNESS);
});

test("the curated revision: the file's City Record pack states its base's reuse, in its freshness and its freshnessSource", () => {
  const pack = FILE_PACK();
  assert.equal(pack.freshness, NYC_RECORD_FRESHNESS);
  assert.equal(pack.freshnessSource, NYC_RECORD_FRESHNESS_SOURCE);
});

test("the curated revision: the code list's City Record pack carries the file's two lines", () => {
  assert.equal(NYC_RECORD_ENTRY.freshness, NYC_RECORD_FRESHNESS);
  assert.equal(NYC_RECORD_ENTRY.freshnessSource, NYC_RECORD_FRESHNESS_SOURCE);
});
