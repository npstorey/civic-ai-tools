// The NYC 311, NYC Council and NY Data Registry sources (hub issue 409): three
// npm-package servers whose tools are data, and the words that say which
// source answers a 311 question.
//
//   C1  The repository's inventory loads with its tools files, the three
//       sources not held; without any one of their tools files, or with one
//       character of any one changed, it is refused.
//   C2  The NY Data Registry's tools file leaves out the server's tool
//       `check_source`: no list a model reads names it, and a call to it is
//       refused. `whats_changed`, which the three servers share, is refused
//       without a source's name.
//   C3  The in-loop prompt's rules: each of the three sources' rules is stated
//       when that source is listed or loaded, and Socrata's names 311 when
//       NYC 311 is.
//   C4  With the three switches off, every output is the published 0.15.0's,
//       but for the words `__fixtures__/socrata-words.mjs`,
//       `__fixtures__/data-commons-words.mjs` (hub issue 418) and
//       `__fixtures__/census-available-words.mjs` (420) write out and
//       the pins of NYC Checkbook (`__fixtures__/checkbook-pin.mjs`), NYS Open
//       Legislation and NYC Charter (`__fixtures__/state-charter-pin.mjs`):
//       the frozen inventory is read as a copy with the pins this package
//       carries.
//   C5  No text a model reads sends NYC 311 questions to Socrata with no
//       condition.
//   C6  Every tool the three guidance texts name is in that source's file.
//   C7  The citation words hold the credit, the licence's name and its link.
//
// The files are read here, by the test; the router reads none.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import * as router from './index.ts';
import { CENSUS_ON, bytesOf, outputsOf, PUBLISHED_OVER } from './__fixtures__/inventory-outputs.mjs';
import { censusAvailableBefore, censusAvailableMoved } from './__fixtures__/census-available-words.mjs';
import { atNewPin, checkbookBefore, checkbookMoved } from './__fixtures__/checkbook-pin.mjs';
import { atNewStateAndCharterPins, stateAndCharterBefore, stateAndCharterMoved } from './__fixtures__/state-charter-pin.mjs';
import { dataCommonsMoved, dataCommonsWordsBefore } from './__fixtures__/data-commons-words.mjs';
import { REPOSITORY_TOOLS_FILES } from './__fixtures__/repository-tools.mjs';
import { SOCRATA_SENTENCE, SOCRATA_WORDS, socrataWordsBefore } from './__fixtures__/socrata-words.mjs';

const SRC = dirname(fileURLToPath(import.meta.url));
const REPO = join(SRC, '..', '..', '..');
const readJson = (...path: string[]) => JSON.parse(readFileSync(join(...path), 'utf8'));
const FILE: router.InventoryDocument = readJson(REPO, 'inventory', 'civic-inventory.json');
const KINDS = router.civicKinds({ toolsFiles: REPOSITORY_TOOLS_FILES });

/** The three sources: alias, switch, and the tools each is offered with, in
 *  the server's order, by their hash. */
const SOURCES = {
  'nyc-311': { alias: 'nyc_311', hosting: 'NYC_311_HOSTING', tools: 24, sha256: 'bc8ec18f42fa149e87ce198b9988ebaff56225e74c66657f7bdd917a66888523' },
  'nyc-council': { alias: 'nyc_council', hosting: 'NYC_COUNCIL_HOSTING', tools: 12, sha256: 'af66c93d66b834ba6f2ac133818c2e3309894ec2d049474dc13678299d8b39f8' },
  'ny-data-registry': { alias: 'ny_data_registry', hosting: 'NY_DATA_REGISTRY_HOSTING', tools: 12, sha256: '8714ad1a9bdc3f954ec97b4f52e34f44d87fc4528466287492e93e6bfafc9eb9' },
} as const;
type Id = keyof typeof SOURCES;
const IDS = Object.keys(SOURCES) as Id[];
const SWITCHES = (ids: readonly Id[]): Record<string, string> => Object.fromEntries(ids.map((id) => [SOURCES[id].hosting, 'sandbox']));

const entryOf = (id: string): router.InventoryServerEntry => {
  const entry = FILE.entries.find((e) => e.sourceId === id);
  assert.ok(entry && entry.kind === 'server', `the inventory holds the server entry ${id}`);
  return entry;
};
const guidanceOf = (id: string): string => {
  const { guidanceRef } = entryOf(id) as { guidanceRef?: { kind: string; text?: string } };
  assert.equal(guidanceRef?.kind, 'inline', id);
  return guidanceRef!.text!;
};

// --- C1 --------------------------------------------------------------------------

test('C1: the inventory loads with its tools files, and none of the three sources is held', () => {
  const manifest = router.manifestFromInventory(FILE, KINDS);
  assert.equal(manifest.length, FILE.entries.length);
  assert.deepEqual(router.heldEntries(manifest).map((held) => held.sourceId), ['nyc-record-server']);
  for (const id of IDS) {
    const entry = manifest.find((e) => e.sourceId === id);
    assert.ok(entry, `${id} is in the manifest`);
    assert.equal(entry.alias, SOURCES[id].alias);
    assert.equal(entry.tools.length, SOURCES[id].tools);
    assert.deepEqual(entry.toolNames, entryOf(id).toolsRef!.toolNames);
    assert.equal(router.toolsSha256(entry.tools), SOURCES[id].sha256);
  }
});

for (const id of IDS) {
  const path = `tools/${id}.json`;
  const refusedOn = (field: string) => (error: unknown) => error instanceof router.InventoryLoadError && error.alias === SOURCES[id].alias && error.field === field;

  test(`C1: the inventory is refused without ${path}, naming that source`, () => {
    entryOf(id);
    const { [path]: _, ...others } = REPOSITORY_TOOLS_FILES;
    assert.throws(() => router.manifestFromInventory(FILE, router.civicKinds({ toolsFiles: others })), refusedOn('toolsRef.file'));
  });

  test(`C1: the inventory is refused with one character of ${path} changed, naming that source`, () => {
    entryOf(id);
    const changed = structuredClone(REPOSITORY_TOOLS_FILES) as Record<string, { tools: { description: string }[] }>;
    const tool = changed[path]!.tools.at(-1)!;
    tool.description = `${tool.description.slice(0, -1)}${tool.description.endsWith('.') ? ',' : '.'}`;
    assert.throws(() => router.manifestFromInventory(FILE, router.civicKinds({ toolsFiles: changed })), refusedOn('toolsRef.sha256'));
  });
}

// --- the router over the inventory ---------------------------------------------------

const over = (environment: Record<string, string>) => {
  const manifest = router.manifestFromInventory(FILE, KINDS);
  return { civic: router.createCivicRouter(manifest), configured: router.readManifestEnv(manifest, environment) };
};
const FETCH = { publicationHost: null, fetchPrompt: async () => '', fetchInstructions: async () => null };
const TODAY = '2026-12-28';

/** The directory and the in-loop prompt with these switches on and these
 *  sources loaded. */
const inLoop = async (on: readonly Id[], loaded: readonly string[], selection?: string[]): Promise<{ directory: string; prompt: string }> => {
  const { civic, configured } = over(SWITCHES(on));
  const input = { configured, today: TODAY, ...(selection ? { selection } : {}) };
  const directory = civic.directoryPrompt(input);
  const prompt = await civic.aliasedInLoopSystemPrompt({ ...input, ...FETCH, loaded });
  assert.ok(prompt.startsWith(directory), 'the in-loop prompt opens with the directory');
  return { directory, prompt };
};

// --- C2 --------------------------------------------------------------------------

test('C2: `check_source` is in no list a model reads: the tools, the directory, the preamble, the guidance', async () => {
  assert.ok(entryOf('ny-data-registry').toolsRef!.toolNames.includes('find_sources'), 'a control: the source is there');
  const { civic, configured } = over(SWITCHES(IDS));
  const texts: Record<string, unknown> = {
    'the vocabulary, bare': civic.mcpTools,
    'the vocabulary, by exposed name': civic.aliasedMcpTools,
    'the offered tools': civic.aliasedOfferedMcpTools(civic.aliasedMcpTools, configured),
    'the withheld names': [civic.withheldToolNames(configured), civic.aliasedWithheldToolNames(configured)],
    'load_source': civic.aliasedLoadSourceTool({ configured }),
    'the composed prompt': await civic.aliasedBuildSystemPrompt({ portal: undefined, configured, today: TODAY, ...FETCH }),
    'the composed prompt, bare': await civic.buildSystemPrompt({ portal: undefined, configured, today: TODAY, ...FETCH }),
  };
  for (const loaded of [[], ['ny-data-registry'], IDS, ['socrata', ...IDS]]) texts[`in-loop, ${loaded.join(' and ') || 'nothing'} loaded`] = (await inLoop(IDS, loaded)).prompt;
  assert.ok(JSON.stringify(texts['the offered tools']).includes('"ny_data_registry__find_sources"'), 'a control: the offered tools are read');
  assert.ok((texts['in-loop, ny-data-registry loaded'] as string).includes('`ny_data_registry__find_sources`'), 'a control: the guidance is read');
  // The CKAN server's tools have an argument `check_source_portal`: another name.
  for (const [name, text] of Object.entries(texts)) assert.doesNotMatch(JSON.stringify(text), /check_source(?!_)/, name);
});

test('C2: a call to `check_source` is refused by both its names, and a bare `whats_changed` as ambiguous', () => {
  const { civic, configured } = over(SWITCHES(IDS));
  const called = (name: string) => {
    const result = civic.resolveCalledName(name, configured);
    return result.ok ? result.exposedName : result.reason;
  };
  assert.equal(called('ny_data_registry__find_sources'), 'ny_data_registry__find_sources', 'a control: the source is offered');
  assert.equal(called('ny_data_registry__check_source'), 'unknown');
  assert.equal(called('check_source'), 'unknown');
  const bare = civic.resolveCalledName('whats_changed', configured);
  assert.ok(!bare.ok);
  assert.equal(bare.reason, 'ambiguous');
  assert.deepEqual(bare.candidates, IDS.map((id) => `${SOURCES[id].alias}__whats_changed`));
});

// --- C3 --------------------------------------------------------------------------

const RULE_311 = '- **Reporting a problem to NYC 311, the status of one NYC 311 request, and NYC 311 requests in one community or City Council district** → the NYC 311 source.';
const RULE_COUNCIL = '- **New York City Council bills, votes, meetings and members** → the NYC Council source.';
const RULE_REGISTRY = "- **Which portal publishes a New York dataset** → the NY Data Registry, then the portal's own source for the data itself.";
const THREE = [RULE_311, RULE_COUNCIL, RULE_REGISTRY];
const SOCRATA_WITH_311 = '- **Other-city civic questions** (NYC, Chicago, SF, Seattle, LA, ...), **and 311 analysis the NYC 311 source does not cover** → Socrata.';
/** Rule lines of 0.15.0, with these sources neither listed nor loaded. */
const SOCRATA_BEFORE = '- **Other-city civic questions** (NYC, Chicago, SF, Seattle, LA, ...) → Socrata.';
const LAST_RULE =
  '- **Multi-source equity questions** that join operational data against demographic context → plan a multi-step analysis, attribute each figure to its source, and mind geography alignment (Boston neighborhoods and city council districts are not standard census geographies — state the mismatch rather than silently imputing).';

/** A text's source-selection rules; "none" where it states none. */
const rulesOf = (text: string): string[] | 'none' => {
  const [, after] = text.split('\nSource selection rules:\n');
  return after === undefined ? 'none' : after.split('\n\n')[0]!.split('\n');
};
const inLoopRules = async (on: readonly Id[], loaded: readonly string[], selection?: string[]): Promise<string[] | 'none'> => {
  const { directory, prompt } = await inLoop(on, loaded, selection);
  const listed = IDS.filter((id) => directory.includes(`\n- \`${SOURCES[id].alias}\`: `));
  assert.deepEqual(listed, IDS.filter((id) => on.includes(id) && (selection?.includes(id) ?? true)), 'the directory lists these of the three');
  if (loaded.length === 0) assert.equal(prompt, directory, 'with nothing loaded the prompt is the directory alone');
  return rulesOf(prompt);
};

test('C3: in-loop, nothing loaded, the three listed: the directory alone, no rule', async () => {
  for (const id of IDS) entryOf(id);
  assert.equal(await inLoopRules(IDS, []), 'none');
});
for (const id of IDS) {
  test(`C3: in-loop, ${id} loaded, the other two only listed: the three rules, and none of Socrata's`, async () => {
    assert.deepEqual(await inLoopRules(IDS, [id]), [...THREE, LAST_RULE]);
  });
}
test("C3: in-loop, the three loaded: the three rules, and none of Socrata's", async () => {
  assert.deepEqual(await inLoopRules(IDS, IDS), [...THREE, LAST_RULE]);
});
test("C3: in-loop, Socrata loaded, the three listed: the three rules, and Socrata's names the 311 analysis that is left to it", async () => {
  assert.deepEqual(await inLoopRules(IDS, ['socrata']), [SOCRATA_WITH_311, ...THREE, LAST_RULE]);
  assert.deepEqual(await inLoopRules(IDS, ['socrata', ...IDS]), [SOCRATA_WITH_311, ...THREE, LAST_RULE]);
});
test("C3: in-loop, Socrata loaded, none of the three listed (switches off, or outside the selection): 0.15.0's rules", async () => {
  assert.deepEqual(await inLoopRules([], ['socrata']), [SOCRATA_BEFORE, LAST_RULE]);
  for (const id of IDS) entryOf(id);
  assert.deepEqual(await inLoopRules(IDS, ['socrata'], ['socrata', 'data-commons']), [SOCRATA_BEFORE, LAST_RULE]);
});
test("C3: each of the three rules follows its own source alone, and Socrata's follows NYC 311", async () => {
  assert.deepEqual(await inLoopRules(['nyc-311'], ['socrata']), [SOCRATA_WITH_311, RULE_311, LAST_RULE]);
  assert.deepEqual(await inLoopRules(['nyc-council'], ['socrata']), [SOCRATA_BEFORE, RULE_COUNCIL, LAST_RULE]);
  assert.deepEqual(await inLoopRules(['ny-data-registry'], ['socrata']), [SOCRATA_BEFORE, RULE_REGISTRY, LAST_RULE]);
});
test('C3: composePreamble states the same rules for a source it composes and for one it is told is listed', () => {
  const composed = (ids: readonly string[], listed?: readonly string[]) => rulesOf(router.composePreamble(ids.map((sourceId) => ({ sourceId, preambleEntry: sourceId })), listed));
  assert.deepEqual(composed(['socrata', ...IDS]), [SOCRATA_WITH_311, ...THREE, LAST_RULE]);
  assert.deepEqual(composed(['socrata'], ['socrata', ...IDS]), [SOCRATA_WITH_311, ...THREE, LAST_RULE]);
  assert.deepEqual(composed(['data-commons'], IDS), [...THREE, '- **Demographics, poverty, income, education, health, labor, environment** for any geography → Data Commons.', LAST_RULE]);
  // Socrata listed and not composed: its rule is not stated.
  assert.deepEqual(composed(['nyc-311'], ['socrata', 'nyc-311']), [RULE_311, LAST_RULE]);
});

// --- C4 --------------------------------------------------------------------------

/** The published 0.15.0's outputs, by name and SHA-256, over inventory
 *  2026-12-28.1 (`capture-inventory-outputs.mjs`). */
const VERSION = '2026-12-28.1';
type Hashes = Record<string, string>;
const PUBLISHED: { version: string; inventories: Record<string, { released: Hashes }> } = readJson(SRC, '__fixtures__', 'inventory-outputs-0.15.0.json');
const FROZEN: router.InventoryDocument = readJson(SRC, '__fixtures__', 'inventories', `${VERSION}.json`);
const REPINNED = atNewStateAndCharterPins(atNewPin(FROZEN));
const CENSUS_FILE = { 'tools/us-census.json': readJson(SRC, '__fixtures__', 'inventories', 'tools', 'us-census.json') };

const PREAMBLE_WORDS = 'socrata preamble entry';
const DESCRIPTION_WORDS = 'socrata description';
const CONFIGURATIONS = ['unset', 'on', 'locked', 'census on'];
const SELECTIONS = ['all', 'picked'];
const named = (configurations: readonly string[], outputs: readonly string[], words: string[]): [string, string[]][] =>
  configurations.flatMap((configuration) => SELECTIONS.flatMap((selection) => outputs.map((output): [string, string[]] => [`${configuration}, ${selection}: ${output}`, words])));

/** The outputs that state NYC Checkbook's tools, pin or guidance. */
const PIN_MOVED = checkbookMoved({ on: ['on', 'locked', 'census on'], off: ['unset'] });
/** The outputs that state NYS Open Legislation's or NYC Charter's tools or
 *  pin, or the State entry's guidance. */
const TWO_PINS_MOVED = stateAndCharterMoved({ on: ['on', 'locked', 'census on'], off: ['unset'] });
/** The outputs that hold a line of `data-commons-words.mjs`. */
const DECLINED_MOVED = dataCommonsMoved(['unset', 'on', 'locked', 'census on'], { ruled: ['census on'] });
/** The outputs that hold a line of `census-available-words.mjs`. */
const AVAILABLE_MOVED = censusAvailableMoved({ on: ['on', 'locked', 'census on'], off: ['unset'] });

/** Each output's hash with what NYS Open Legislation's and NYC Charter's new
 *  pins put in it (`twoPinned`, each output with what it held) and NYC
 *  Checkbook's tools and guidance put back to the pins before and the words of `data-commons-words.mjs` and
 *  `socrata-words.mjs` into 0.15.0's; the outputs that held a word of the
 *  last, each with the texts they are from; those that held one of the first
 *  (`declined`); those that held something of the new pin (`pinned`), each
 *  with what; and those that held one of the seven lines of
 *  `census-available-words.mjs` (`available`), which are put back first. */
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
    const { bytes, places } = socrataWordsBefore(dataCommons.bytes);
    hashes[name] = router.sha256Hex(bytes);
    if (places.length > 0) moved[name] = places;
    if (dataCommons.places.length > 0) declined[name] = dataCommons.places;
    if (checkbook.places.length > 0) pinned[name] = checkbook.places;
    if (stateAndCharter.places.length > 0) twoPinned[name] = stateAndCharter.places;
    if (censusAvailable.places.length > 0) available[name] = censusAvailable.places;
  }
  return { hashes, moved, declined, pinned, twoPinned, available };
};
const differing = (a: Hashes, b: Hashes): string[] => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((name) => a[name] !== b[name]).sort();

test('C4: the words that move are one sentence, in two texts, and nothing else', () => {
  assert.equal(
    SOCRATA_SENTENCE,
    "Where an NYC 311 source is listed, use that source for how to report a problem, one request's status and 311 requests in one New York City community or Council district; otherwise use this one for 311 data.",
  );
  assert.deepEqual(SOCRATA_WORDS.map(({ place }) => place), [PREAMBLE_WORDS, DESCRIPTION_WORDS]);
  for (const { place, before, after } of SOCRATA_WORDS) {
    assert.equal(after.split(SOCRATA_SENTENCE).length, 2, `${place}: once`);
    assert.equal(after.replace(` ${SOCRATA_SENTENCE}`, ''), before, `${place}: the sentence is all that was added`);
  }
  const [preamble, description] = SOCRATA_WORDS;
  assert.ok(router.civicPreambleEntry('socrata').startsWith(`${preamble!.after} Tools: `), "Socrata's preamble entry in code");
  assert.equal(router.SOCRATA_ENTRY.description, description!.after, "Socrata's description in code");
  assert.equal(entryOf('socrata').description, description!.after, "Socrata's description in the inventory");
});

test("C4: over inventory 2026-12-28.1, every output is the published 0.15.0's, byte for byte, but for the sentence in Socrata's preamble entry, the Data Commons words, the seven guidance lines on Census figures and the three pins that moved", async () => {
  assert.equal(PUBLISHED.version, '0.15.0');
  assert.equal(router.sha256Hex(router.canonicalJson(FROZEN)), PUBLISHED_OVER['0.15.0']![VERSION]);
  const { hashes, moved, declined, pinned, twoPinned, available } = readOutputs(await outputsOf(router, REPINNED, router.civicKinds({ toolsFiles: CENSUS_FILE }), CENSUS_ON));
  assert.deepEqual(available, AVAILABLE_MOVED);
  assert.deepEqual(differing(PUBLISHED.inventories[VERSION]!.released, hashes), []);
  assert.deepEqual(moved, Object.fromEntries(named(CONFIGURATIONS, ['prompt', 'in-loop prompt'], [PREAMBLE_WORDS])));
  assert.deepEqual(declined, DECLINED_MOVED);
  assert.deepEqual(pinned, PIN_MOVED);
  assert.deepEqual(twoPinned, TWO_PINS_MOVED);
});

/** With the three entries in the inventory and their switches off, the only
 *  outputs that differ from 0.15.0's beyond the sentence. None is a prompt, a
 *  directory or an offered tool list. One reaches a model: the search behind
 *  `find_source` ranks over the inventory's own words, so the sentence and the
 *  three entries can add a hit or move the order. */
const EXCEPTIONS = [
  // The entries themselves.
  ...IDS.map((id) => `entry: ${id}`),
  // The vocabulary, not a run's offer: every entry's tools.
  'tools, bare',
  'tools, aliased',
  'dispatch map',
  // The search's index covers every entry not held, offered or not, so its
  // scores move with the inventory's words; the reader's search, which has no
  // space, finds an unoffered source too.
  ...CONFIGURATIONS.map((configuration) => `${configuration}: searches`),
  // The switches are unset, so the tools are named as withheld, and a record's
  // list of sources says of each that it is not configured.
  ...CONFIGURATIONS.flatMap((configuration) => SELECTIONS.flatMap((selection) => ['withheld names', 'sources offered'].map((name) => `${configuration}, ${selection}: ${name}`))),
];

test("C4: with the three sources in the inventory and switched off, every output is 0.15.0's but for the sentence, the Data Commons words, the seven guidance lines on Census figures, the three pins that moved, and the named exceptions, each by its stated delta", async () => {
  const at = REPINNED.entries.findIndex((entry) => entry.sourceId === 'us-census') + 1;
  const entries = REPINNED.entries.map((entry) => (entry.sourceId === 'socrata' ? entryOf('socrata') : entry));
  const doc = { ...REPINNED, entries: [...entries.slice(0, at), ...IDS.map(entryOf), ...entries.slice(at)] };
  const outputs = await outputsOf(router, doc, router.civicKinds({ toolsFiles: { ...REPOSITORY_TOOLS_FILES, ...CENSUS_FILE } }), CENSUS_ON);
  const { hashes, moved, declined, pinned, twoPinned, available } = readOutputs(outputs);
  assert.deepEqual(available, AVAILABLE_MOVED);
  assert.deepEqual(differing(PUBLISHED.inventories[VERSION]!.released, hashes), [...EXCEPTIONS].sort());
  assert.deepEqual(moved, {
    'entry: socrata': [DESCRIPTION_WORDS],
    ...Object.fromEntries([
      ...named(CONFIGURATIONS, ['directory'], [DESCRIPTION_WORDS]),
      ...named(CONFIGURATIONS, ['prompt'], [PREAMBLE_WORDS]),
      ...named(CONFIGURATIONS, ['in-loop prompt'], [PREAMBLE_WORDS, DESCRIPTION_WORDS]),
    ]),
  });
  assert.deepEqual(declined, DECLINED_MOVED);
  assert.deepEqual(pinned, PIN_MOVED);
  assert.deepEqual(twoPinned, TWO_PINS_MOVED);

  // The case above is 0.15.0's but for the words and the pins, the same on both
  // sides, so its values stand for 0.15.0's here.
  const before = await outputsOf(router, REPINNED, router.civicKinds({ toolsFiles: CENSUS_FILE }), CENSUS_ON);
  const civicBefore = router.createCivicRouter(router.manifestFromInventory(REPINNED, router.civicKinds({ toolsFiles: CENSUS_FILE })));
  const civicNow = router.createCivicRouter(router.manifestFromInventory(doc, router.civicKinds({ toolsFiles: { ...REPOSITORY_TOOLS_FILES, ...CENSUS_FILE } })));
  const was = <T>(name: string) => before[name] as T;
  const is = <T>(name: string) => outputs[name] as T;
  type Tool = { function: { name: string } };
  const nameOf = (tool: Tool): string => tool.function.name;
  const bare = IDS.flatMap((id) => entryOf(id).toolsRef!.toolNames);
  const exposed = IDS.flatMap((id) => entryOf(id).toolsRef!.toolNames.map((name) => `${SOURCES[id].alias}__${name}`));
  /** `now` is `then` with `added` in one place, and nothing else. */
  const addsOnly = (then: readonly unknown[], now: readonly unknown[], added: number, name: string): unknown[] => {
    let from = 0;
    while (from < then.length && bytesOf(then[from]) === bytesOf(now[from])) from += 1;
    assert.equal(bytesOf([...now.slice(0, from), ...now.slice(from + added)]), bytesOf(then), name);
    return now.slice(from, from + added);
  };
  assert.deepEqual((addsOnly(was('tools, bare'), is('tools, bare'), bare.length, 'tools, bare') as Tool[]).map(nameOf), bare);
  assert.deepEqual((addsOnly(was('tools, aliased'), is('tools, aliased'), exposed.length, 'tools, aliased') as Tool[]).map(nameOf), exposed);
  assert.deepEqual((addsOnly(was('dispatch map'), is('dispatch map'), exposed.length, 'dispatch map') as { exposedName: string }[]).map((entry) => entry.exposedName), exposed);
  for (const configuration of CONFIGURATIONS) {
    const hits = (searches: router.SourceHit[][]) => searches.map((list) => list.map((hit) => hit.sourceId).filter((id) => !IDS.includes(id as Id)).sort());
    const now = hits(is(`${configuration}: searches`));
    hits(was(`${configuration}: searches`)).forEach((then, i) => assert.deepEqual(then.filter((id) => !now[i]!.includes(id)), [], 'every source found before is found'));
    // The model's search, `find_source`: its space is the sources offered.
    const found = (civic: router.CivicRouter, query: string): string[] => {
      const configured = is<router.McpRegistryEnv>(`${configuration}: configuration`);
      return civic.searchSources({ configured, query, space: civic.offeredSkillSources(configured), top: 200 }).map((hit) => hit.sourceId);
    };
    for (const query of ['report a problem', 'community district', '311 complaints', 'city council bills', 'which portal publishes a dataset']) {
      const [then, after] = [found(civicBefore, query), found(civicNow, query)];
      assert.deepEqual(after.filter((id) => IDS.includes(id as Id)), [], `${query}: none of the three, switched off, is found`);
      assert.deepEqual(then.filter((id) => !after.includes(id)), [], `${query}: every source found before is found`);
      assert.deepEqual(after.filter((id) => !then.includes(id) && id !== 'socrata'), [], `${query}: only Socrata, by its sentence, is found anew`);
    }
    for (const selection of SELECTIONS) {
      const name = `${configuration}, ${selection}: withheld names`;
      const [thenBare, thenExposed] = was<string[][]>(name);
      const [nowBare, nowExposed] = is<string[][]>(name);
      assert.deepEqual(addsOnly(thenBare!, nowBare!, bare.length, name), bare);
      assert.deepEqual(addsOnly(thenExposed!, nowExposed!, exposed.length, name), exposed);
      const list = `${configuration}, ${selection}: sources offered`;
      assert.deepEqual(addsOnly(was(list), is(list), IDS.length, list), IDS.map((id) => ({ sourceId: id, alias: SOURCES[id].alias, reason: 'not-configured' })));
    }
  }
});

// --- C5 --------------------------------------------------------------------------

/** The condition, as Socrata's own texts state it and as its rule does. */
const CONDITION = /Where an NYC 311 source is listed, use that source for how to report a problem, one request's status and 311 requests in one New York City community or Council district; otherwise|\*\*and 311 analysis the NYC 311 source does not cover\*\*/;
/** The lines that hold "311" and name Socrata, or are Socrata's own, and send
 *  no NYC 311 question of the three kinds to it, each with the reason. */
const NAMED_LINES = [
  // Boston's 311 requests: not New York City's, and not on Socrata.
  /Boston's city data is (?:here|there), not on Socrata/,
  // Which of Data Commons and Socrata holds a kind of data; it says nothing
  // about NYC 311, and the rules beside it say which source answers for that.
  /^- \*\*Use Socrata when\*\* the question is about city operational data \(311, /,
  // The Socrata tools' schemas: two examples of an argument, and the names of
  // a dataset's columns. The schema is the server's own.
  /^- Search catalog: \{ "type": "catalog", (?:"portal": "data\.cityofnewyork\.us", )?"query": "311 complaints" \}$/,
  /^Full-text search phrase, e\.g\. "311 noise complaints"$/,
  /^3\. NYC 311 data uses field names like: /,
  // How to cite each source, Socrata's datasets first and NYC 311 after them.
  /^When you get results, summarize clearly and cite the dataset ID \(for Socrata\), /,
];

// The Socrata server's own guidance is fetched from that server when a prompt
// is composed. It is not this package's text, and is not read here.
test('C5: every line a model reads that names 311 and sends it to Socrata states the condition', async () => {
  const { civic, configured } = over(SWITCHES(IDS));
  const manifest = civic.manifest;
  const own = new Set(manifest.filter((entry) => entry.sourceId === 'socrata' || entry.base === 'socrata').map((entry) => entry.sourceId));
  const texts: { name: string; socrata: boolean; text: string }[] = [];
  const add = (name: string, sourceId: string, text: string) => texts.push({ name: `${sourceId}: ${name}`, socrata: own.has(sourceId), text });
  const strings = (value: unknown): string[] => (typeof value === 'string' ? [value] : value !== null && typeof value === 'object' ? Object.values(value).flatMap(strings) : []);
  for (const entry of manifest) {
    add("the inventory's description", entry.sourceId, entry.description);
    add('its guidance', entry.sourceId, (await entry.guidance.fetchText({ portal: undefined, ...FETCH }, civic.aliasedView)) ?? '');
    add('its tools', entry.sourceId, strings(router.entryToolsInView(entry, civic.aliasedView)).join('\n'));
  }
  for (const entry of router.CIVIC_MANIFEST) add("the code list's description", entry.sourceId, entry.description);
  for (const id of router.ALL_SOURCES) add('its preamble entry', id, router.civicPreambleEntry(id));
  for (const name of ['boston', 'ckan', 'data-commons']) add(`docs/skills/${name}.md`, name, readFileSync(join(REPO, 'docs', 'skills', `${name}.md`), 'utf8'));
  const everything = civic.offeredSkillSources(configured);
  for (const loaded of [['socrata'], ['socrata', ...IDS], everything]) add(`the in-loop prompt, ${loaded.length} loaded`, 'every source', (await inLoop(IDS, loaded)).prompt);
  add('the composed prompt', 'every source', await civic.aliasedBuildSystemPrompt({ portal: undefined, configured, today: TODAY, ...FETCH }));

  const without: string[] = [];
  const used = new Set<RegExp>();
  let conditional = 0;
  for (const { name, socrata, text } of texts) {
    for (const line of text.split('\n')) {
      if (!line.includes('311') || !(socrata || line.includes('Socrata'))) continue;
      const pattern = NAMED_LINES.find((p) => p.test(line));
      if (CONDITION.test(line)) conditional += 1;
      else if (pattern) used.add(pattern);
      else without.push(`${name}: ${line}`);
    }
  }
  assert.deepEqual(without, []);
  assert.ok(conditional > 0, 'a control: lines that state it');
  assert.equal(used.size, NAMED_LINES.length, 'each named line is there');
});

// --- C6 --------------------------------------------------------------------------

/** What a guidance text writes in the form of a tool's name and is not one of
 *  the source's tools, by source. */
const NOT_TOOLS: Record<Id, string[]> = {
  // A column of NYC Open Data's 311 dataset, named to say that it is not the
  // number the tools take.
  'nyc-311': ['unique_key'],
  // Tools the server has only with a local index, which its instance here does
  // not build; some descriptions name them, and the text says they are not
  // offered.
  'nyc-council': ['search_bills', 'vote_breakdown'],
  'ny-data-registry': [],
};

for (const id of IDS) {
  test(`C6: every tool the ${id} guidance names is in its tools file, but for the named words that are not its tools`, async () => {
    const names = (REPOSITORY_TOOLS_FILES as Record<string, { tools: { name: string }[] }>)[`tools/${id}.json`]?.tools.map((tool) => tool.name);
    assert.ok(names, 'the tools file is there');
    const written = [...new Set([...guidanceOf(id).matchAll(/`([a-z][a-z0-9]*(?:_[a-z0-9]+)*)`/g)].map((match) => match[1]!))];
    assert.deepEqual(written.filter((name) => !names.includes(name)), NOT_TOOLS[id]);
    const tools = written.filter((name) => names.includes(name));
    assert.ok(tools.length >= 6, 'a control: the text names tools');
    const { prompt } = await inLoop(IDS, [id]);
    for (const name of tools) assert.ok(prompt.includes(`\`${SOURCES[id].alias}__${name}\``) && !prompt.includes(`\`${name}\``), `${name}: by its exposed name`);
  });
}

// --- C7 --------------------------------------------------------------------------

test('C7: the citation words hold the credit, the licence and its link, and reach the prompt when the source is loaded', async () => {
  const citation = (id: Id) => (entryOf(id).prompt as { citation: string }).citation;
  const holds = (id: Id, parts: string[]) => parts.forEach((part) => assert.ok(citation(id).includes(part), `${id}: ${part}`));
  holds('nyc-311', ['Contains information from BoardStat (https://www.beta.nyc/boardstat/) by BetaNYC', 'Open Database License (ODbL)', '(https://opendatacommons.org/licenses/odbl/1-0/)']);
  holds('ny-data-registry', ['Source: BetaNYC, New York Data Portal Registry', 'CC BY-SA 4.0', '(https://creativecommons.org/licenses/by-sa/4.0/)']);
  for (const id of IDS) assert.ok((await inLoop(IDS, [id])).prompt.includes(citation(id)), id);
});
