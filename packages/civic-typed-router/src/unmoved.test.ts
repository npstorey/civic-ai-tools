// The byte-for-byte check against the published router (tools as data, router
// 0.14.0): over inventory versions 9 and 10, every output a consumer reads
// from a router built by this source is what the published 0.13.2 gave.
//
// `__fixtures__/inventory-outputs-0.13.2.json` holds the published package's
// outputs, by name and SHA-256 (`capture-inventory-outputs.mjs`), over each
// inventory as released, and with an invented npm-package entry the published
// router holds (`example-source.mjs`). Three cases an inventory:
//
// Since 0.13.2 the words of three sources in code changed (hub issue 379):
// `__fixtures__/census-words.mjs` writes out each changed line, old and new.
// And Socrata's preamble entry gained one sentence (hub issue 409):
// `__fixtures__/socrata-words.mjs` writes the entry out, old and new.
// WORDS_MOVED names every output that holds one, with the texts it is from.
// Each is compared with 0.13.2's with those lines put back into their old
// words, so any other difference in it fails; so does a changed line in an
// output not named, and a named output with no changed line.
//
// NYC Checkbook's pin moved too (hub issue 419), and the loader refuses the
// frozen inventories, which pin the version before. Each is read as a copy
// with the new pin, and each output compared with that source's tools and
// guidance put back (`__fixtures__/checkbook-pin.mjs`), in the outputs
// `checkbookMoved` names and no other. The Data Commons texts changed once
// more (hub issue 418): those lines are put back too
// (`__fixtures__/data-commons-words.mjs`), in the outputs `dataCommonsMoved`
// names and no other. So did the pins of NYS Open Legislation and NYC Charter
// (hub issue 420): the copy has their new pins, and their tools and the State
// entry's guidance are put back (`__fixtures__/state-charter-pin.mjs`), in the
// outputs `stateAndCharterMoved` names and no other. And seven guidance lines
// gained two words in the same issue: they are put back too
// (`__fixtures__/census-available-words.mjs`), in the outputs
// `censusAvailableMoved` names and no other.
//
//   1. as released: no output differs but in those words;
//   2. with the invented entry naming no tools file: held, as in 0.13.2, and
//      no output differs but in those words;
//   3. with the invented entry naming its tools file, supplied and matching:
//      the entry loads from data. The outputs that differ are the ones named
//      in EXCEPTIONS below, each by a stated delta, and no other. Its switch
//      is unset in every configuration here, so no list that states or
//      composes what a run is offered may move.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import * as router from './index.ts';
import { EXAMPLE_ALIAS, EXAMPLE_SOURCE_ID, EXAMPLE_TOOLS_PATH, exampleFunctionTools, exampleHeldEntry, exampleToolsFile, withExample } from './__fixtures__/example-source.mjs';
import { censusAvailableBefore, censusAvailableMoved } from './__fixtures__/census-available-words.mjs';
import { censusWordsBefore } from './__fixtures__/census-words.mjs';
import { atNewPin, checkbookBefore, checkbookMoved } from './__fixtures__/checkbook-pin.mjs';
import { dataCommonsMoved, dataCommonsWordsBefore } from './__fixtures__/data-commons-words.mjs';
import { socrataWordsBefore } from './__fixtures__/socrata-words.mjs';
import { bytesOf, FROZEN_INVENTORIES, outputsOf } from './__fixtures__/inventory-outputs.mjs';
import { atNewStateAndCharterPins, stateAndCharterBefore, stateAndCharterMoved } from './__fixtures__/state-charter-pin.mjs';

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), '__fixtures__');
type Hashes = Record<string, string>;
const PUBLISHED: { version: string; inventories: Record<string, { released: Hashes; withHeldExample: Hashes }> } = JSON.parse(
  readFileSync(join(FIXTURES, 'inventory-outputs-0.13.2.json'), 'utf8'),
);
const frozen = (version: string): router.InventoryDocument => JSON.parse(readFileSync(join(FIXTURES, 'inventories', `${version}.json`), 'utf8'));
const repinned = (version: string): router.InventoryDocument => atNewStateAndCharterPins(atNewPin(frozen(version)));
/** Each output's hash with what NYS Open Legislation's and NYC Charter's new
 *  pins put in it (`twoPinned`, each output with what it held) and NYC
 *  Checkbook's tools and guidance put back to the pins before, and the changed
 *  lines of `data-commons-words.mjs`, `census-words.mjs` and `socrata-words.mjs` into 0.13.2's words; the
 *  outputs that held a line of the last two, each with the texts they are
 *  from; those that held one of the first (`declined`); those that held
 *  something of the new pin (`pinned`), each with what; and those that held
 *  one of the seven lines of `census-available-words.mjs` (`available`), which
 *  are put back first. */
const readOutputs = (
  outputs: Record<string, unknown>,
): { hashes: Hashes; moved: Record<string, string[]>; declined: Record<string, string[]>; pinned: Record<string, string[]>; twoPinned: Record<string, string[]>; available: Record<string, string[]> } => {
  const hashes: Hashes = {};
  const moved: Record<string, string[]> = {};
  const declined: Record<string, string[]> = {};
  const pinned: Record<string, string[]> = {};
  const twoPinned: Record<string, string[]> = {};
  const available: Record<string, string[]> = {};
  for (const [name, value] of Object.entries(outputs)) {
    const censusAvailable = censusAvailableBefore(bytesOf(value));
    const stateAndCharter = stateAndCharterBefore(censusAvailable.bytes, router);
    const checkbook = checkbookBefore(stateAndCharter.bytes, router);
    const dataCommons = dataCommonsWordsBefore(checkbook.bytes);
    const census = censusWordsBefore(dataCommons.bytes);
    const socrata = socrataWordsBefore(census.bytes);
    const places = [...census.places, ...socrata.places];
    hashes[name] = router.sha256Hex(socrata.bytes);
    if (places.length > 0) moved[name] = places;
    if (dataCommons.places.length > 0) declined[name] = dataCommons.places;
    if (checkbook.places.length > 0) pinned[name] = checkbook.places;
    if (stateAndCharter.places.length > 0) twoPinned[name] = stateAndCharter.places;
    if (censusAvailable.places.length > 0) available[name] = censusAvailable.places;
  }
  return { hashes, moved, declined, pinned, twoPinned, available };
};
/** The names whose value differs, or that one side lacks. */
const differing = (a: Hashes, b: Hashes): string[] => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((name) => a[name] !== b[name]);

const TOOLS = exampleFunctionTools();
const NAMES = TOOLS.map((tool) => tool.function.name);
const CONFIGURATIONS = ['unset', 'on', 'locked'];
const SELECTIONS = ['all', 'picked'];

/** The outputs whose words moved, in every case, and which texts' lines each
 *  holds: a source's entry (its guidance), and each prompt that states the
 *  source; Socrata is in every one. An in-loop prompt here loads the first three sources offered, so
 *  the CKAN server's guidance is in none. */
const DATA_COMMONS_WORDS = ['data-commons guidance', 'data-commons preamble entry'];
const SOCRATA_ENTRY_WORDS = 'socrata preamble entry';
const WORDS_MOVED: Record<string, string[]> = {
  'entry: data-commons': ['data-commons guidance'],
  'entry: ckan-server': ['ckan-server guidance'],
  'entry: boston-opencontext': ['boston-opencontext guidance'],
  'unset, all: prompt': [...DATA_COMMONS_WORDS, SOCRATA_ENTRY_WORDS],
  'unset, all: in-loop prompt': [...DATA_COMMONS_WORDS, SOCRATA_ENTRY_WORDS],
  ...Object.fromEntries(CONFIGURATIONS.flatMap((configuration) => ['prompt', 'in-loop prompt'].map((name) => [`${configuration}, picked: ${name}`, [...DATA_COMMONS_WORDS, SOCRATA_ENTRY_WORDS]]))),
  ...Object.fromEntries(
    ['on', 'locked'].flatMap((configuration) => [
      [`${configuration}, all: prompt`, [...DATA_COMMONS_WORDS, 'ckan-server guidance', 'boston-opencontext guidance', SOCRATA_ENTRY_WORDS]],
      [`${configuration}, all: in-loop prompt`, [...DATA_COMMONS_WORDS, 'boston-opencontext guidance', SOCRATA_ENTRY_WORDS]],
    ]),
  ),
};

/** The outputs that state NYC Checkbook's tools, pin or guidance. */
const PIN_MOVED = checkbookMoved({ on: ['on', 'locked'], off: ['unset'] });
/** The outputs that state NYS Open Legislation's or NYC Charter's tools or
 *  pin, or the State entry's guidance. */
const TWO_PINS_MOVED = stateAndCharterMoved({ on: ['on', 'locked'], off: ['unset'] });
/** The outputs that hold a line of `census-available-words.mjs`. */
const AVAILABLE_MOVED = censusAvailableMoved({ on: ['on', 'locked'], off: ['unset'] });
/** The outputs that hold a line of `data-commons-words.mjs`. */
const DECLINED_MOVED = dataCommonsMoved(CONFIGURATIONS);

/** Case 3's exceptions: every output that differs from 0.13.2's when an
 *  entry 0.13.2 held loads from data, by name. */
const EXCEPTIONS = [
  // The entry itself: its tools and guidance, and no `held`.
  `entry: ${EXAMPLE_SOURCE_ID}`,
  // It is held no longer.
  'held entries',
  // The vocabulary, not a run's offer: every entry's tools.
  'tools, bare',
  'tools, aliased',
  'dispatch map',
  // The reader's search finds an unoffered source; its index covers every
  // entry not held.
  ...CONFIGURATIONS.map((configuration) => `${configuration}: searches`),
  // The entry's switch is unset, so its tools are named as withheld.
  ...CONFIGURATIONS.flatMap((configuration) => SELECTIONS.map((selection) => `${configuration}, ${selection}: withheld names`)),
];

test('the frozen inventories are the released ones, and the fixture covers each', () => {
  for (const [version, hash] of Object.entries(FROZEN_INVENTORIES)) {
    const doc = frozen(version);
    assert.equal(doc.version, version);
    assert.equal(router.sha256Hex(router.canonicalJson(doc)), hash);
  }
  assert.equal(PUBLISHED.version, '0.13.2');
  assert.deepEqual(Object.keys(PUBLISHED.inventories), Object.keys(FROZEN_INVENTORIES));
});

for (const version of Object.keys(FROZEN_INVENTORIES)) {
  const published = PUBLISHED.inventories[version]!;

  test(`inventory ${version}, as released: every output is the published 0.13.2's, byte for byte, but for the named words and the three pins that moved`, async () => {
    const { hashes, moved, declined, pinned, twoPinned, available } = readOutputs(await outputsOf(router, repinned(version)));
    assert.deepEqual(twoPinned, TWO_PINS_MOVED);
    assert.deepEqual(available, AVAILABLE_MOVED);
    assert.ok(Object.keys(hashes).length > 100, 'a control: the outputs were read');
    assert.deepEqual(differing(published.released, hashes), []);
    assert.deepEqual(moved, WORDS_MOVED);
    assert.deepEqual(declined, DECLINED_MOVED);
    assert.deepEqual(pinned, PIN_MOVED);
    // Supplying a tools file no entry names moves nothing either.
    const supplied = readOutputs(await outputsOf(router, repinned(version), router.civicKinds({ toolsFiles: { [EXAMPLE_TOOLS_PATH]: exampleToolsFile() } })));
    assert.deepEqual(differing(published.released, supplied.hashes), []);
    assert.deepEqual(supplied.moved, WORDS_MOVED);
  });

  test(`inventory ${version}, with an invented entry that names no tools file: held, and every output is 0.13.2's but for the named words and the three pins that moved`, async () => {
    const outputs = await outputsOf(router, withExample(repinned(version), router, exampleHeldEntry(router)));
    const { hashes, moved, declined, pinned, twoPinned, available } = readOutputs(outputs);
    assert.deepEqual(twoPinned, TWO_PINS_MOVED);
    assert.deepEqual(available, AVAILABLE_MOVED);
    assert.deepEqual(differing(published.withHeldExample, hashes), []);
    assert.deepEqual(moved, WORDS_MOVED);
    assert.deepEqual(declined, DECLINED_MOVED);
    assert.deepEqual(pinned, PIN_MOVED);
    assert.ok((outputs['held entries'] as router.HeldEntry[]).some((held) => held.sourceId === EXAMPLE_SOURCE_ID));
  });

  test(`inventory ${version}, with the invented entry loaded from data: the outputs that differ from 0.13.2's are the named exceptions, each by its stated delta`, async () => {
    const kinds = router.civicKinds({ toolsFiles: { [EXAMPLE_TOOLS_PATH]: exampleToolsFile() } });
    const loaded = await outputsOf(router, withExample(repinned(version), router), kinds);
    const { hashes, moved, declined, pinned, twoPinned, available } = readOutputs(loaded);
    assert.deepEqual(twoPinned, TWO_PINS_MOVED);
    assert.deepEqual(available, AVAILABLE_MOVED);
    assert.deepEqual(differing(published.withHeldExample, hashes).sort(), [...EXCEPTIONS].sort());
    assert.deepEqual(moved, WORDS_MOVED);
    assert.deepEqual(declined, DECLINED_MOVED);
    assert.deepEqual(pinned, PIN_MOVED);

    // The held case above is 0.13.2's but for the named words, none of them in
    // an exception, and the three pins, the same on both sides; so its
    // values stand for 0.13.2's here.
    const before = await outputsOf(router, withExample(repinned(version), router, exampleHeldEntry(router)));
    const was = <T>(name: string) => before[name] as T;
    const is = <T>(name: string) => loaded[name] as T;
    assert.deepEqual(is('held entries'), was<router.HeldEntry[]>('held entries').filter((held) => held.sourceId !== EXAMPLE_SOURCE_ID));
    assert.deepEqual(is('tools, bare'), [...was<unknown[]>('tools, bare'), ...TOOLS]);
    const aliased = is<{ function: { name: string } }[]>('tools, aliased');
    assert.equal(bytesOf(aliased.slice(0, -TOOLS.length)), bytesOf(was('tools, aliased')));
    const exposed = NAMES.map((name) => `${EXAMPLE_ALIAS}__${name}`);
    assert.deepEqual(aliased.slice(-TOOLS.length).map((tool) => tool.function.name), exposed);
    assert.deepEqual(is('dispatch map'), [...was<unknown[]>('dispatch map'), ...NAMES.map((upstreamName, i) => ({ exposedName: exposed[i], sourceId: EXAMPLE_SOURCE_ID, alias: EXAMPLE_ALIAS, upstreamName, normalized: false }))]);
    for (const configuration of CONFIGURATIONS) {
      const hits = (searches: router.SourceHit[][]) => searches.map((list) => list.map((hit) => hit.sourceId).filter((id) => id !== EXAMPLE_SOURCE_ID).sort());
      assert.deepEqual(hits(is(`${configuration}: searches`)), hits(was(`${configuration}: searches`)), 'the same other sources are found; the order may move with the index');
      for (const selection of SELECTIONS) {
        const [bare, names] = was<string[][]>(`${configuration}, ${selection}: withheld names`);
        assert.deepEqual(is(`${configuration}, ${selection}: withheld names`), [[...bare!, ...NAMES], [...names!, ...exposed]]);
      }
    }
  });
}
