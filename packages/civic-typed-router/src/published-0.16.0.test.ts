// The byte-for-byte check against the published 0.16.0 (hub issue 419), over
// inventory version 13 (2026-12-29.1), the last that pins NYC Checkbook at
// 1.6.3: every output a consumer reads from a router built by this source is
// 0.16.0's, but for the outputs named here, each by a stated delta.
//
// `__fixtures__/inventory-outputs-0.16.0.json` holds the published package's
// outputs, by name and SHA-256 (`capture-inventory-outputs.mjs`), with the
// hosted sources' switches off, on, on under a portal lock, on with the U.S.
// Census server, and on with every source.
//
// The pins of NYS Open Legislation and NYC Charter moved after 0.17.0 (hub
// issue 420). The copies below have the new ones, and what they put in an
// output is put back too (`__fixtures__/state-charter-pin.mjs`), in the outputs
// it names and no other. So are the two words that seven guidance lines gained
// in the same issue (`__fixtures__/census-available-words.mjs`).
//
//   1. The loader refuses that inventory as released: it pins 1.6.3, whose
//      tools this package no longer carries.
//   2. With the new pin put in a copy of it, every output is 0.16.0's but for
//      NYC Checkbook's tools, pin and guidance, in the outputs named
//      (`__fixtures__/checkbook-pin.mjs`), and the Data Commons words of hub
//      issue 418 in the prompts (`__fixtures__/data-commons-words.mjs`): its
//      guidance, its preamble entry, and its rule where the U.S. Census
//      server is offered.
//   3. With that issue's sentence in the inventory's description of Data
//      Commons too, the same holds, with the directories and in-loop prompts
//      that state the description, for every output but the searches.
//   4. The searches rank over descriptions, so that sentence can move them.
//      With a search space and without one, which move is stated here.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import * as router from './index.ts';
import { censusAvailableBefore, censusAvailableMoved } from './__fixtures__/census-available-words.mjs';
import { atNewPin, checkbookBefore, checkbookMoved } from './__fixtures__/checkbook-pin.mjs';
import { dataCommonsMoved, dataCommonsWordsBefore, dataCommonsWordsNow } from './__fixtures__/data-commons-words.mjs';
import { bytesOf, EVERY_SOURCE_ON, outputsOf, PUBLISHED_OVER } from './__fixtures__/inventory-outputs.mjs';
import { atNewStateAndCharterPins, stateAndCharterBefore, stateAndCharterMoved } from './__fixtures__/state-charter-pin.mjs';

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), '__fixtures__');
const readJson = (...path: string[]) => JSON.parse(readFileSync(join(FIXTURES, ...path), 'utf8'));
type Hashes = Record<string, string>;
const VERSION = '2026-12-29.1';
const PUBLISHED: { version: string; inventories: Record<string, { released: Hashes }> } = readJson('inventory-outputs-0.16.0.json');
const RELEASED = PUBLISHED.inventories[VERSION]!.released;
const FROZEN: router.InventoryDocument = readJson('inventories', `${VERSION}.json`);
const TOOLS = ['us-census', 'nyc-311', 'nyc-council', 'ny-data-registry'].map((id) => `tools/${id}.json`);
const KINDS = router.civicKinds({ toolsFiles: Object.fromEntries(TOOLS.map((path) => [path, readJson('inventories', path)])) });

const ON = ['on', 'locked', 'census on', 'every source on'];
const OFF = ['unset'];
/** The configurations with the U.S. Census server on. */
const RULED = ['census on', 'every source on'];

/** The outputs that state NYS Open Legislation's or NYC Charter's tools or
 *  pin, or the State entry's guidance, which moved after 0.17.0 (hub issue
 *  420). */
const TWO_PINS_MOVED = stateAndCharterMoved({ on: ON, off: OFF });
/** The outputs that hold one of the seven guidance lines of
 *  `census-available-words.mjs`. */
const AVAILABLE_MOVED = censusAvailableMoved({ on: ON, off: OFF });

/** The frozen inventory at the new pins, and that copy with the changed
 *  description of Data Commons. */
const REPINNED = atNewStateAndCharterPins(atNewPin(FROZEN));
const DESCRIBED: router.InventoryDocument = {
  ...REPINNED,
  entries: REPINNED.entries.map((entry) => (entry.sourceId === 'data-commons' ? { ...entry, description: dataCommonsWordsNow(entry.description, ['data-commons description']) } : entry)),
};

/** Each output's hash with every named text put back into 0.16.0's, and the
 *  outputs that held one, each with the texts it held: of NYC Checkbook's pin
 *  (`pinned`), of the two other pins (`twoPinned`), of the Data Commons
 *  words (`declined`), and of the seven guidance lines (`available`). */
const readOutputs = (
  outputs: Record<string, unknown>,
): { hashes: Hashes; pinned: Record<string, string[]>; twoPinned: Record<string, string[]>; declined: Record<string, string[]>; available: Record<string, string[]> } => {
  const hashes: Hashes = {};
  const pinned: Record<string, string[]> = {};
  const twoPinned: Record<string, string[]> = {};
  const declined: Record<string, string[]> = {};
  const available: Record<string, string[]> = {};
  for (const [name, value] of Object.entries(outputs)) {
    const census = censusAvailableBefore(bytesOf(value));
    const stateAndCharter = stateAndCharterBefore(census.bytes, router);
    const checkbook = checkbookBefore(stateAndCharter.bytes, router);
    const dataCommons = dataCommonsWordsBefore(checkbook.bytes);
    hashes[name] = router.sha256Hex(dataCommons.bytes);
    if (checkbook.places.length > 0) pinned[name] = checkbook.places;
    if (dataCommons.places.length > 0) declined[name] = dataCommons.places;
    if (stateAndCharter.places.length > 0) twoPinned[name] = stateAndCharter.places;
    if (census.places.length > 0) available[name] = census.places;
  }
  return { hashes, pinned, twoPinned, declined, available };
};
/** The names whose value differs, or that one side lacks. */
const differing = (a: Hashes, b: Hashes): string[] => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((name) => a[name] !== b[name]).sort();

test('inventory 2026-12-29.1 as released is refused: it pins NYC Checkbook at 1.6.3', () => {
  assert.equal(PUBLISHED.version, '0.16.0');
  assert.equal(router.sha256Hex(router.canonicalJson(FROZEN)), PUBLISHED_OVER['0.16.0']![VERSION]);
  const refused = (doc: router.InventoryDocument, alias: string) =>
    assert.throws(
      () => router.manifestFromInventory(doc, KINDS),
      (error) => error instanceof router.InventoryLoadError && error.alias === alias && error.field === 'hostings',
    );
  // NYC Charter's pin, which moved later, is read first. With that pin and NYS
  // Open Legislation's moved, the refusal is NYC Checkbook's.
  refused(FROZEN, 'nyc_charter');
  refused(atNewStateAndCharterPins(FROZEN), 'nyc_checkbook');
});

test("over inventory 2026-12-29.1 with the new pins, every output is the published 0.16.0's, byte for byte, but for the three sources' tools, pins and guidance, the Data Commons words, and the seven guidance lines on Census figures", async () => {
  const { hashes, pinned, twoPinned, declined, available } = readOutputs(await outputsOf(router, REPINNED, KINDS, EVERY_SOURCE_ON));
  assert.deepEqual(twoPinned, TWO_PINS_MOVED);
  assert.deepEqual(available, AVAILABLE_MOVED);
  assert.ok(Object.keys(hashes).length > 200, 'a control: the outputs were read');
  assert.deepEqual(differing(RELEASED, hashes), []);
  assert.deepEqual(pinned, checkbookMoved({ on: ON, off: OFF }));
  assert.deepEqual(declined, dataCommonsMoved([...OFF, ...ON], { ruled: RULED }));
});

test("with the changed description of Data Commons too, every output but the searches is 0.16.0's, byte for byte, but for the same words and that description, in the entry, the directories and the in-loop prompts", async () => {
  const { hashes, pinned, twoPinned, declined, available } = readOutputs(await outputsOf(router, DESCRIBED, KINDS, EVERY_SOURCE_ON));
  assert.deepEqual(twoPinned, TWO_PINS_MOVED);
  assert.deepEqual(available, AVAILABLE_MOVED);
  assert.deepEqual(differing(RELEASED, hashes), [...OFF, ...ON].map((configuration) => `${configuration}: searches`).sort());
  assert.deepEqual(pinned, checkbookMoved({ on: ON, off: OFF }));
  assert.deepEqual(declined, dataCommonsMoved([...OFF, ...ON], { ruled: RULED, described: true }));
});

/** Nine sources a run may give as its search space. */
const SPACE = ['socrata', 'data-commons', 'us-census', 'nyc-311', 'nyc-council', 'ny-data-registry', 'nyc-checkbook', 'nyc-charter', 'nys-legislation'];
/** Queries, and for each search where Data Commons is among the hits, from 1,
 *  before the sentence and after it, and the other sources that change places
 *  with one another. The first four queries are the outputs' own, whose hits
 *  before are held to 0.16.0's by the test over the frozen descriptions; the
 *  rest are from the benchmark's questions. */
type Moves = { at: [number, number]; swapped: string[] };
const SEARCHES: { query: string; noSpace: Moves; space: Moves }[] = [
  { query: 'New York City contracts', noSpace: { at: [35, 36], swapped: [] }, space: { at: [8, 9], swapped: [] } },
  { query: 'crime in Chicago', noSpace: { at: [0, 0], swapped: [] }, space: { at: [0, 0], swapped: [] } },
  { query: 'widgets', noSpace: { at: [0, 0], swapped: [] }, space: { at: [0, 0], swapped: [] } },
  { query: 'median income by county', noSpace: { at: [0, 0], swapped: [] }, space: { at: [0, 0], swapped: [] } },
  { query: 'What were the most common restaurant inspection violations in New York City last year?', noSpace: { at: [2, 1], swapped: [] }, space: { at: [2, 1], swapped: [] } },
  { query: 'What does section 120.05 of the New York State Penal Law say?', noSpace: { at: [100, 14], swapped: [] }, space: { at: [8, 7], swapped: [] } },
  { query: 'Which U.S. airports had the most delayed flights in 2025?', noSpace: { at: [3, 4], swapped: [] }, space: { at: [1, 2], swapped: [] } },
  { query: 'Do Boston neighborhoods with more 311 complaints have lower median household incomes?', noSpace: { at: [3, 4], swapped: [] }, space: { at: [2, 3], swapped: [] } },
  { query: 'Which Kansas City, Missouri, neighborhoods had the most 311 complaints about trash pickup last year?', noSpace: { at: [4, 4], swapped: ['socrata', 'nyc-checkbook'] }, space: { at: [2, 2], swapped: ['socrata', 'nyc-checkbook'] } },
];

test('the searches, with a space and without, move as stated and no further', () => {
  const [before, after] = [REPINNED, DESCRIBED].map((doc) => router.createCivicRouter(router.manifestFromInventory(doc, KINDS)));
  const switches = ['NYC_CHARTER', 'NYC_CHECKBOOK', 'NYS_LEGISLATION', 'CENSUS', 'NYC_311', 'NYC_COUNCIL', 'NY_DATA_REGISTRY'].map((name) => [`${name}_HOSTING`, 'sandbox']);
  const hits = (of: typeof before, query: string, space?: string[]): string[] =>
    of!.searchSources({ configured: router.readManifestEnv(of!.manifest, { SOCRATA_MCP_URL: 'https://socrata.example.org/mcp', ...Object.fromEntries(switches) }), query, top: 200, ...(space ? { space } : {}) }).map(({ sourceId }) => sourceId);
  const placed = SEARCHES.map(({ query }) => {
    const at = (space?: string[]): Moves => {
      const [old, now] = [hits(before, query, space), hits(after, query, space)];
      assert.deepEqual([...now].sort(), [...old].sort(), `${query}: the same hits`);
      const [was, is] = [old, now].map((list) => list.filter((id) => id !== 'data-commons')) as [string[], string[]];
      return { at: [old.indexOf('data-commons') + 1, now.indexOf('data-commons') + 1], swapped: was.filter((id, i) => is[i] !== id) };
    };
    return { query, noSpace: at(), space: at(SPACE) };
  });
  assert.deepEqual(placed, SEARCHES);
});
