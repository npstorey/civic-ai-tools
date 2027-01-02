// Every output is the published 0.17.0's, byte for byte, but for what hub
// issue 420 changes: NYS Open Legislation's and NYC Charter's tools and pins,
// the State entry's guidance, the changed lines of the two entries, and two
// words in seven guidance lines of three other sources.
//
// `__fixtures__/inventory-outputs-0.17.0.json` holds what the published
// 0.17.0 tarball gives over inventory version 2026-12-31.1 (0.17.0's own),
// with every source on. Here:
//
//   1. This package refuses that inventory as it was released: it pins the two
//      sources' earlier versions.
//   2. Over that inventory with the two new pins, every output is 0.17.0's but
//      for the texts `__fixtures__/state-charter-pin.mjs` names and the seven
//      lines `__fixtures__/census-available-words.mjs` writes out, each in
//      the outputs its file names. So nothing else of any source moves.
//   3. Over that inventory with the changed `description` and `freshness`
//      lines too, the same holds, with the prompts, directories and in-loop
//      prompts that state them.
//   4. The searches rank over descriptions, so the State entry's changed one
//      can move them. With a search space and without one, which move is
//      stated here.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import * as router from './index.ts';
import { censusAvailableBefore, censusAvailableMoved } from './__fixtures__/census-available-words.mjs';
import { bytesOf, EVERY_SOURCE_ON, outputsOf, PUBLISHED_OVER } from './__fixtures__/inventory-outputs.mjs';
import { atNewStateAndCharterPins, stateAndCharterBefore, stateAndCharterMoved, withNewStateAndCharterWords } from './__fixtures__/state-charter-pin.mjs';

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), '__fixtures__');
const readJson = (...path: string[]) => JSON.parse(readFileSync(join(FIXTURES, ...path), 'utf8'));
type Hashes = Record<string, string>;
const VERSION = '2026-12-31.1';
const PUBLISHED: { version: string; inventories: Record<string, { released: Hashes }> } = readJson('inventory-outputs-0.17.0.json');
const RELEASED = PUBLISHED.inventories[VERSION]!.released;
const FROZEN: router.InventoryDocument = readJson('inventories', `${VERSION}.json`);
const TOOLS = ['us-census', 'nyc-311', 'nyc-council', 'ny-data-registry'].map((id) => `tools/${id}.json`);
const KINDS = router.civicKinds({ toolsFiles: Object.fromEntries(TOOLS.map((path) => [path, readJson('inventories', path)])) });

const ON = ['on', 'locked', 'census on', 'every source on'];
const OFF = ['unset'];

/** The frozen inventory at the new pins, and that copy with the two entries'
 *  changed lines. */
const REPINNED = atNewStateAndCharterPins(FROZEN);
const DESCRIBED = withNewStateAndCharterWords(REPINNED);

/** The outputs that hold one of the seven changed guidance lines. */
const AVAILABLE_MOVED = censusAvailableMoved({ on: ON, off: OFF });

/** Each output's hash with every named text put back into 0.17.0's, and the
 *  outputs that held one, each with the texts it held: of the two pins and
 *  entries (`moved`), and of the seven guidance lines (`available`). */
const readOutputs = (outputs: Record<string, unknown>): { hashes: Hashes; moved: Record<string, string[]>; available: Record<string, string[]> } => {
  const hashes: Hashes = {};
  const moved: Record<string, string[]> = {};
  const available: Record<string, string[]> = {};
  for (const [name, value] of Object.entries(outputs)) {
    const census = censusAvailableBefore(bytesOf(value));
    const { bytes, places } = stateAndCharterBefore(census.bytes, router);
    hashes[name] = router.sha256Hex(bytes);
    if (places.length > 0) moved[name] = places;
    if (census.places.length > 0) available[name] = census.places;
  }
  return { hashes, moved, available };
};

test('inventory 2026-12-31.1 as released is refused: it pins NYC Charter at 0.3.1 and NYS Open Legislation at 2.4.0', () => {
  assert.equal(PUBLISHED.version, '0.17.0');
  assert.equal(router.sha256Hex(router.canonicalJson(FROZEN)), PUBLISHED_OVER['0.17.0']![VERSION]);
  // The loader names the first entry it refuses; each is refused on its own.
  for (const [kept, alias] of [['nyc-charter', 'nyc_charter'], ['nys-legislation', 'nys_legislation']] as const) {
    const old = FROZEN.entries.find(({ sourceId }) => sourceId === kept)!;
    const doc = { ...REPINNED, entries: REPINNED.entries.map((entry) => (entry.sourceId === kept ? old : entry)) };
    assert.throws(
      () => router.manifestFromInventory(doc, KINDS),
      (error) => error instanceof router.InventoryLoadError && error.alias === alias && error.field === 'hostings',
      kept,
    );
  }
  assert.throws(() => router.manifestFromInventory(FROZEN, KINDS), router.InventoryLoadError);
});

test("over inventory 2026-12-31.1 with the two new pins, every output is the published 0.17.0's, byte for byte, but for the two sources' tools and pins, the State entry's guidance and the seven guidance lines on Census figures", async () => {
  const { hashes, moved, available } = readOutputs(await outputsOf(router, REPINNED, KINDS, EVERY_SOURCE_ON));
  assert.ok(Object.keys(hashes).length > 200, 'a control: the outputs were read');
  assert.deepEqual(Object.keys(hashes).sort(), Object.keys(RELEASED).sort());
  assert.deepEqual(Object.keys(hashes).filter((name) => hashes[name] !== RELEASED[name]), []);
  assert.deepEqual(moved, stateAndCharterMoved({ on: ON, off: OFF }));
  assert.deepEqual(available, AVAILABLE_MOVED);
});

test("with the two entries' changed lines too, every output is 0.17.0's, byte for byte, but for the same texts and those lines, in the entries, the prompts, the directories and the in-loop prompts", async () => {
  const { hashes, moved, available } = readOutputs(await outputsOf(router, DESCRIBED, KINDS, EVERY_SOURCE_ON));
  assert.deepEqual(Object.keys(hashes).filter((name) => hashes[name] !== RELEASED[name]), [], 'the outputs\' four searches too');
  assert.deepEqual(moved, stateAndCharterMoved({ on: ON, off: OFF, described: true }));
  assert.deepEqual(available, AVAILABLE_MOVED);
});

/** Nine sources a run may give as its search space. */
const SPACE = ['socrata', 'data-commons', 'us-census', 'nyc-311', 'nyc-council', 'ny-data-registry', 'nyc-checkbook', 'nyc-charter', 'nys-legislation'];
/** Queries, and for each search where NYS Open Legislation is among the hits,
 *  from 1 (0: not among them), before its description changed and after. The
 *  first four are the outputs' own. */
const SEARCHES: { query: string; noSpace: [number, number]; space: [number, number] }[] = [
  { query: 'New York City contracts', noSpace: [5, 5], space: [4, 4] },
  { query: 'crime in Chicago', noSpace: [0, 0], space: [0, 0] },
  { query: 'widgets', noSpace: [0, 0], space: [0, 0] },
  { query: 'median income by county', noSpace: [0, 0], space: [0, 0] },
  { query: 'What does section 120.05 of the New York State Penal Law say?', noSpace: [2, 2], space: [2, 2] },
  { query: 'What were the most common restaurant inspection violations in New York City last year?', noSpace: [7, 7], space: [6, 6] },
  { query: 'How did my State Senator vote on the climate bill?', noSpace: [2, 2], space: [2, 2] },
  { query: 'Which New York State Senate votes were held on rent bills this year?', noSpace: [1, 1], space: [1, 1] },
  { query: 'How did the Assembly vote on bill A3000?', noSpace: [1, 1], space: [1, 1] },
  { query: 'votes in the City Council', noSpace: [2, 3], space: [2, 3] },
  { query: 'What does the NYC fire code say about sprinklers?', noSpace: [9, 9], space: [7, 7] },
  { query: 'What is the time limit for a building permit in New York City?', noSpace: [5, 6], space: [4, 5] },
];

test('the searches, with a space and without: NYS Open Legislation moves as stated, by one place at most, and the other sources keep their order', () => {
  const [before, after] = [REPINNED, DESCRIBED].map((doc) => router.createCivicRouter(router.manifestFromInventory(doc, KINDS)));
  const switches = ['NYC_CHARTER', 'NYC_CHECKBOOK', 'NYS_LEGISLATION', 'CENSUS', 'NYC_311', 'NYC_COUNCIL', 'NY_DATA_REGISTRY'].map((name) => [`${name}_HOSTING`, 'sandbox']);
  const hits = (of: typeof before, query: string, space?: string[]): string[] =>
    of!.searchSources({ configured: router.readManifestEnv(of!.manifest, { SOCRATA_MCP_URL: 'https://socrata.example.org/mcp', ...Object.fromEntries(switches) }), query, top: 200, ...(space ? { space } : {}) }).map(({ sourceId }) => sourceId);
  const placed = SEARCHES.map(({ query }) => {
    const at = (space?: string[]): [number, number] => {
      const [old, now] = [hits(before, query, space), hits(after, query, space)];
      const others = (list: string[]) => list.filter((id) => id !== 'nys-legislation');
      assert.deepEqual(others(now), others(old), `${query}: the other sources, in the same order`);
      return [old.indexOf('nys-legislation') + 1, now.indexOf('nys-legislation') + 1];
    };
    return { query, noSpace: at(), space: at(SPACE) };
  });
  assert.deepEqual(placed, SEARCHES);
});
