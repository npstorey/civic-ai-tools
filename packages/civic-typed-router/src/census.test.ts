// The Census source (hub issue 379): an npm-package server whose tools are
// data, and the words that say which source answers a Census question.
//
//   C1  The repository's inventory loads with its tools files; without the
//       Census tools file, or with one character of it changed, it is refused.
//   C2  The preamble's rules: with the Census source offered, Census figures
//       are its, and Data Commons keeps what is not the Census Bureau's; with
//       it not offered, every rule line is as before. For the in-loop prompt,
//       offered is listed in its directory, loaded or not.
//   C3  No guidance, description or preamble text sends Census figures to
//       Data Commons with no condition: these texts are not told which
//       sources are offered, so each states the condition itself.
//   C4  The Census source's own words state that it has no recent city
//       population estimates.
//   418 A listed Census source can be unavailable for a question: a reader
//       can decline it. The words say to use Data Commons then, before Data
//       Commons is loaded (the directory) and after (its rule, its preamble
//       entry and its guidance). And the guidance's worked example asks for
//       no Census figure, which the same words send to the Census source.
//   420 The seven guidance lines that send Census figures to a Census source,
//       of Data Commons, the CKAN server and Boston OpenContext, do so where
//       that source is listed and available.
//
// The files are read here, by the test; the router reads none.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  BOSTON_OPENCONTEXT_ENTRY,
  CIVIC_KINDS,
  CIVIC_MANIFEST,
  civicKinds,
  civicPreambleEntry,
  CKAN_BOSTON_RULE,
  CKAN_GUIDANCE,
  composePreamble,
  createCivicRouter,
  dataCommonsSkill,
  heldEntries,
  InventoryLoadError,
  manifestFromInventory,
  readManifestEnv,
  toolsSha256,
  type InventoryDocument,
  type InventoryServerEntry,
} from './index.ts';
import { CENSUS_AVAILABLE_WORDS } from './__fixtures__/census-available-words.mjs';
import { DATA_COMMONS_RULE_WITH_CENSUS, DECLINED_SENTENCE, USE_WHEN_ENDING, WORKED_EXAMPLE } from './__fixtures__/data-commons-words.mjs';
import { REPOSITORY_TOOLS_FILES } from './__fixtures__/repository-tools.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const FILE: InventoryDocument = JSON.parse(readFileSync(join(REPO, 'inventory', 'civic-inventory.json'), 'utf8'));
const KINDS = civicKinds({ toolsFiles: REPOSITORY_TOOLS_FILES });
const CENSUS = 'us-census';
const TOOLS_PATH = 'tools/us-census.json';
const TOOLS_SHA256 = '5001f24d73834d8038897e94b2aaafd57183b039ddb588017dbf29d0c1b4330c';

const censusEntry = (): InventoryServerEntry => {
  const entry = FILE.entries.find((e) => e.sourceId === CENSUS);
  assert.ok(entry && entry.kind === 'server', 'the inventory holds the Census server entry');
  return entry;
};
const censusGuidance = (): string => {
  const { guidanceRef } = censusEntry() as { guidanceRef?: { kind: string; text?: string } };
  assert.equal(guidanceRef?.kind, 'inline');
  return guidanceRef!.text!;
};

// --- C1 --------------------------------------------------------------------------

test('C1: the inventory loads with its tools files, the Census source not held; it is refused without the Census tools file, and with one character of it changed', () => {
  const manifest = manifestFromInventory(FILE, KINDS);
  assert.equal(manifest.length, FILE.entries.length);
  assert.ok(!heldEntries(manifest).some((held) => held.sourceId === CENSUS), 'not held');
  const entry = manifest.find((e) => e.sourceId === CENSUS);
  assert.ok(entry, 'the Census source is in the manifest');
  assert.equal(entry.tools.length, 8);
  assert.deepEqual(entry.toolNames, censusEntry().toolsRef!.toolNames);
  assert.equal(toolsSha256(entry.tools), TOOLS_SHA256);

  const refusedOn = (field: string) => (error: unknown) => error instanceof InventoryLoadError && error.alias === 'census' && error.field === field;
  assert.throws(() => manifestFromInventory(FILE, CIVIC_KINDS), refusedOn('toolsRef.file'), 'no tools file supplied');

  const changed = structuredClone(REPOSITORY_TOOLS_FILES) as Record<string, { tools: { description: string }[] }>;
  changed[TOOLS_PATH]!.tools[0]!.description += '.';
  assert.throws(() => manifestFromInventory(FILE, civicKinds({ toolsFiles: changed })), refusedOn('toolsRef.sha256'), 'one character more');
});

// --- C2 --------------------------------------------------------------------------

const CENSUS_RULE =
  '- **U.S. Census Bureau figures** (population, income, poverty, housing, educational attainment, commuting, health insurance coverage) for U.S. geographies → the U.S. Census Bureau source.';
/** Every rule line as it stood before the Census source, by the source it routes to. */
const RULES_BEFORE = {
  'boston-opencontext': '- **Boston civic questions** → Boston OpenContext. Boston is not on Socrata.',
  socrata: '- **Other-city civic questions** (NYC, Chicago, SF, Seattle, LA, ...) → Socrata.',
  'data-commons': '- **Demographics, poverty, income, education, health, labor, environment** for any geography → Data Commons.',
};
const LAST_RULE =
  '- **Multi-source equity questions** that join operational data against demographic context → plan a multi-step analysis, attribute each figure to its source, and mind geography alignment (Boston neighborhoods and city council districts are not standard census geographies — state the mismatch rather than silently imputing).';

/** A text's source-selection rules. */
const rulesOf = (text: string): string[] => {
  const [, after] = text.split('\nSource selection rules:\n');
  assert.ok(after, 'the text holds the source selection rules');
  return after.split('\n\n')[0]!.split('\n');
};
const composed = (ids: string[]): string[] => rulesOf(composePreamble(ids.map((sourceId) => ({ sourceId, preambleEntry: sourceId }))));

test('C2: with the Census source offered the rules send Census figures to it, health insurance coverage named there, and Data Commons keeps the rest', () => {
  assert.deepEqual(composed(['socrata', 'data-commons', CENSUS]), [RULES_BEFORE.socrata, CENSUS_RULE, DATA_COMMONS_RULE_WITH_CENSUS, LAST_RULE]);
  // Data Commons left out of the selection: no rule routes to it.
  assert.deepEqual(composed([CENSUS]), [CENSUS_RULE, LAST_RULE]);
});

test('C2: with the Census source not offered every rule line is as before', () => {
  assert.deepEqual(composed(['socrata', 'data-commons', 'boston-opencontext']), [RULES_BEFORE['boston-opencontext'], RULES_BEFORE.socrata, RULES_BEFORE['data-commons'], LAST_RULE]);
  assert.deepEqual(composed(['data-commons']), [RULES_BEFORE['data-commons'], LAST_RULE]);
  assert.deepEqual(composed(['socrata']), [RULES_BEFORE.socrata, LAST_RULE]);
  assert.deepEqual(composed([]), [LAST_RULE]);
});

test("C2: the router over the inventory composes each: the switch on, the Census rule and the source's guidance; off, today's demographics rule and neither", async () => {
  const manifest = manifestFromInventory(FILE, KINDS);
  const router = createCivicRouter(manifest);
  const prompt = (environment: Record<string, string>) =>
    router.aliasedBuildSystemPrompt({
      portal: undefined,
      configured: readManifestEnv(manifest, environment),
      today: '2026-12-28',
      publicationHost: null,
      fetchPrompt: async () => '',
      fetchInstructions: async () => null,
    });
  const on = await prompt({ CENSUS_HOSTING: 'sandbox' });
  const off = await prompt({});
  assert.ok(rulesOf(on).includes(CENSUS_RULE) && rulesOf(on).includes(DATA_COMMONS_RULE_WITH_CENSUS));
  assert.ok(!on.includes(RULES_BEFORE['data-commons']), "today's demographics rule is not stated");
  assert.ok(on.includes('`census__census_query_data`'), "the source's guidance, its tools by their exposed names");
  assert.ok(rulesOf(off).includes(RULES_BEFORE['data-commons']));
  assert.ok(!off.includes(CENSUS_RULE) && !off.includes(DATA_COMMONS_RULE_WITH_CENSUS) && !off.includes('census__'));
});

// The in-loop prompt lists every source of its directory and composes the
// loaded ones. Data Commons' entry there says to use a listed Census source,
// so the preamble's rules may not say otherwise while Census is listed.

/** The sources loaded, and the rules, each line and no other, with Census in
 *  the directory and without it; "none": the prompt is the directory alone. */
const IN_LOOP_RULES: { loaded: string[]; listed: string[] | 'none'; notListed: string[] | 'none' }[] = [
  { loaded: ['data-commons'], listed: [CENSUS_RULE, DATA_COMMONS_RULE_WITH_CENSUS, LAST_RULE], notListed: [RULES_BEFORE['data-commons'], LAST_RULE] },
  {
    loaded: ['socrata', 'data-commons'],
    listed: [RULES_BEFORE.socrata, CENSUS_RULE, DATA_COMMONS_RULE_WITH_CENSUS, LAST_RULE],
    notListed: [RULES_BEFORE.socrata, RULES_BEFORE['data-commons'], LAST_RULE],
  },
  { loaded: ['socrata'], listed: [RULES_BEFORE.socrata, CENSUS_RULE, LAST_RULE], notListed: [RULES_BEFORE.socrata, LAST_RULE] },
  { loaded: [CENSUS], listed: [CENSUS_RULE, LAST_RULE], notListed: 'none' },
  { loaded: [CENSUS, 'data-commons'], listed: [CENSUS_RULE, DATA_COMMONS_RULE_WITH_CENSUS, LAST_RULE], notListed: [RULES_BEFORE['data-commons'], LAST_RULE] },
  { loaded: [], listed: 'none', notListed: 'none' },
];

/** The in-loop prompt's rules over the repository's inventory, held to list
 *  Census in its directory or not, as the case says. */
const inLoopRules = async (environment: Record<string, string>, selection: string[] | undefined, loaded: string[], censusListed: boolean): Promise<string[] | 'none'> => {
  const manifest = manifestFromInventory(FILE, KINDS);
  const router = createCivicRouter(manifest);
  const input = { configured: readManifestEnv(manifest, environment), today: '2026-12-28', selection };
  const directory = router.directoryPrompt(input);
  assert.equal(directory.includes('\n- `census`: '), censusListed, 'the directory lists the Census source, or does not');
  const prompt = await router.aliasedInLoopSystemPrompt({ ...input, publicationHost: null, fetchPrompt: async () => '', fetchInstructions: async () => null, loaded });
  assert.ok(prompt.startsWith(directory), 'the in-loop prompt opens with the directory');
  return prompt === directory ? 'none' : rulesOf(prompt);
};

for (const { loaded, listed, notListed } of IN_LOOP_RULES) {
  const name = loaded.length === 0 ? 'nothing' : loaded.join(' and ');
  test(`C2: in-loop, the Census source in the directory, ${name} loaded: ${listed === 'none' ? 'the directory alone' : 'its rules'}`, async () => {
    assert.deepEqual(await inLoopRules({ CENSUS_HOSTING: 'sandbox' }, undefined, loaded, true), listed);
  });
  test(`C2: in-loop, the Census source not in the directory (switch off, or outside the selection), ${name} loaded: as before`, async () => {
    assert.deepEqual(await inLoopRules({}, undefined, loaded, false), notListed);
    assert.deepEqual(await inLoopRules({ CENSUS_HOSTING: 'sandbox' }, ['socrata', 'data-commons'], loaded, false), notListed);
  });
}

test("C2: in-loop, of the sources offered here only the Census server's rules read the directory: each other source's rule is stated when that source is loaded, the CKAN server's and Boston OpenContext's too", async () => {
  const both = { BOSTON_OPENCONTEXT_MCP_URL: 'https://boston.example.org', CKAN_MCP_URL: 'https://ckan.example.org' };
  const on = { ...both, CENSUS_HOSTING: 'sandbox' };
  // Boston OpenContext loaded, the CKAN server listed and not loaded.
  assert.deepEqual(await inLoopRules(both, undefined, ['boston-opencontext'], false), [RULES_BEFORE['boston-opencontext'], LAST_RULE]);
  assert.deepEqual(await inLoopRules(on, undefined, ['boston-opencontext'], true), [RULES_BEFORE['boston-opencontext'], CENSUS_RULE, LAST_RULE]);
  assert.deepEqual(await inLoopRules(on, undefined, ['boston-opencontext', 'ckan-server'], true), [CKAN_BOSTON_RULE, CENSUS_RULE, LAST_RULE]);
});

// --- C3 --------------------------------------------------------------------------

/** The condition, in the two forms the texts use. */
const CONDITION = /U\.S\. Census Bureau source (?:is|where one is) listed/i;
/** A line on what the Census Bureau publishes. */
const CENSUS_WORDS = /\b(?:ACS|Decennial|Census|demographics?|population|poverty|income)\b/i;
/** The lines that name both and send no question anywhere: which place types
 *  Data Commons holds, and how to credit one of its figures. */
const NO_ROUTE = [/^Data Commons natively supports \*\*US census tract\*\*/, /^Attribute every Data Commons observation with the /];

const bostonGuidance = await BOSTON_OPENCONTEXT_ENTRY.guidance.fetchText({ publicationHost: null, fetchPrompt: async () => '', fetchInstructions: async () => null });
const readDoc = (name: string): string => readFileSync(join(REPO, 'docs', 'skills', `${name}.md`), 'utf8');
const TEXTS: Record<string, string> = {
  'the Data Commons guidance': dataCommonsSkill(null),
  'the CKAN guidance': CKAN_GUIDANCE,
  'the Boston OpenContext guidance': bostonGuidance,
  'docs/skills/data-commons.md': readDoc('data-commons'),
  'docs/skills/ckan.md': readDoc('ckan'),
  'docs/skills/boston.md': readDoc('boston'),
  "Data Commons' preamble entry": civicPreambleEntry('data-commons'),
  ...Object.fromEntries(CIVIC_MANIFEST.map((entry) => [`${entry.sourceId}: the code list's description`, entry.description])),
  ...Object.fromEntries(FILE.entries.map((entry) => [`${entry.sourceId}: the inventory's description`, entry.description])),
};

test('C3: every line that names Data Commons and a Census subject states the condition: where a U.S. Census Bureau source is listed, that source', () => {
  const without: string[] = [];
  let conditional = 0;
  for (const [name, text] of Object.entries(TEXTS)) {
    for (const line of text.split('\n')) {
      if (!line.includes('Data Commons') || !CENSUS_WORDS.test(line) || NO_ROUTE.some((pattern) => pattern.test(line))) continue;
      if (CONDITION.test(line)) conditional += 1;
      else without.push(`${name}: ${line}`);
    }
  }
  assert.deepEqual(without, []);
  assert.ok(conditional > 0, 'a control: lines that state it');
});

test('C3: the join steps, which name Data Commons on other lines, name no one source for demographic figures', () => {
  for (const name of ['the Data Commons guidance', 'docs/skills/data-commons.md']) {
    const lines = TEXTS[name]!.split('\n');
    const line = (start: string): string => {
      const found = lines.filter((l) => l.startsWith(start));
      assert.equal(found.length, 1, `${name}: ${start}`);
      return found[0]!;
    };
    for (const start of ['- **Use both when**', 'When a question touches both', '3. **Fetch demographic data from']) assert.match(line(start), CONDITION, `${name}: ${start}`);
    assert.doesNotMatch(line('5. **Attribute each number'), /which from Data Commons/, name);
  }
});

// --- C4 --------------------------------------------------------------------------

test("C4: the Census source's guidance and description state that it has no recent city population estimates", () => {
  assert.match(censusGuidance(), /Recent city population estimates are not available from this source/);
  assert.match(censusEntry().description, /Does not hold recent city population estimates/);
});

// --- Hub issue 418 ---------------------------------------------------------------

/** The prompts a model reads with the Census source offered: the directory
 *  (nothing loaded), the in-loop prompt with Data Commons loaded, and the
 *  whole composition. */
const promptsWithCensus = async (): Promise<Record<'directory' | 'loaded' | 'composed', string>> => {
  const manifest = manifestFromInventory(FILE, KINDS);
  const router = createCivicRouter(manifest);
  const input = {
    configured: readManifestEnv(manifest, { CENSUS_HOSTING: 'sandbox' }),
    today: '2026-12-31',
    publicationHost: null,
    fetchPrompt: async () => '',
    fetchInstructions: async () => null,
  };
  return {
    directory: await router.aliasedInLoopSystemPrompt({ ...input, loaded: [] }),
    loaded: await router.aliasedInLoopSystemPrompt({ ...input, loaded: ['data-commons'] }),
    composed: await router.aliasedBuildSystemPrompt(input),
  };
};
/** The one line of `text` that starts so. */
const lineOf = (text: string, start: string): string => {
  const found = text.split('\n').filter((line) => line.startsWith(start));
  assert.equal(found.length, 1, `one line starts ${start}`);
  return found[0]!;
};
/** The worked example of a Data Commons guidance: its question and steps. */
const exampleOf = (text: string): string => {
  const [, after] = text.split('\n### Worked example\n\n');
  assert.ok(after, 'the text holds the worked example');
  return after.split('\n\nGive ')[0]!;
};
const CONDITION_THEN_DATA_COMMONS = /use that source for Census figures(?: \(ACS, Decennial\))?; otherwise use Data Commons\./;

test('418: with the Census source offered, the composed prompts send Census figures to it, and the worked example asks for no Census figure', async () => {
  const { loaded, composed } = await promptsWithCensus();
  for (const [name, prompt] of Object.entries({ loaded, composed })) {
    assert.ok(rulesOf(prompt).includes(CENSUS_RULE), `${name}: the rule that sends Census figures to the Census source`);
    const example = exampleOf(prompt);
    assert.doesNotMatch(example, CENSUS_WORDS, `${name}: the example names no Census subject`);
    assert.equal(example, WORKED_EXAMPLE.replaceAll('`', '').replace(/\b(resolve_entities|search_indicators|get_observations)\b/g, 'data_commons__$1'), name);
  }
  assert.equal(exampleOf(readDoc('data-commons')), WORKED_EXAMPLE, 'docs/skills/data-commons.md');
});

test('418: with the Census source listed and Data Commons not loaded, the directory says to use Data Commons when that source is unavailable for the question', async () => {
  const { directory } = await promptsWithCensus();
  assert.match(directory, /\n- `census`: /, 'the Census source is listed');
  assert.ok(lineOf(directory, '- `data_commons`: ').includes(DECLINED_SENTENCE));
});

test('418: with the Census source listed and Data Commons loaded, its rule, its preamble entry and its guidance each say the same', async () => {
  const { loaded, composed } = await promptsWithCensus();
  for (const [name, prompt] of Object.entries({ loaded, composed })) {
    const missing = Object.entries({
      rule: rulesOf(prompt).includes(DATA_COMMONS_RULE_WITH_CENSUS),
      'preamble entry': /^\d+\. \*\*Google Data Commons\*\*.*$/m.exec(prompt)?.[0].includes(DECLINED_SENTENCE),
      'guidance, first paragraph': lineOf(prompt, 'Data Commons is a unified knowledge graph').endsWith(` ${DECLINED_SENTENCE}`),
      'guidance, when to use': lineOf(prompt, '- **Use Data Commons when**').endsWith(` ${USE_WHEN_ENDING}`),
    }).filter(([, said]) => !said);
    assert.deepEqual(missing.map(([place]) => place), [], name);
  }
});

test('418: each of the five texts that says "use that source for Census figures; otherwise use Data Commons" goes on to say what to do when that source is unavailable', () => {
  const without: string[] = [];
  let said = 0;
  for (const [name, text] of Object.entries(TEXTS)) {
    for (const line of text.split('\n')) {
      const condition = CONDITION_THEN_DATA_COMMONS.exec(line);
      if (!condition) continue;
      if (line.slice(condition.index + condition[0].length).startsWith(` ${DECLINED_SENTENCE}`)) said += 1;
      else without.push(name);
    }
  }
  assert.deepEqual(without, []);
  assert.equal(said, 5, "the guidance, its document, the preamble entry, and the code list's and the inventory's descriptions");
});

// --- Hub issue 420 ---------------------------------------------------------------

test('420: seven guidance lines gain the words "and available" after "listed", once each, and change in nothing else', () => {
  assert.deepEqual(
    CENSUS_AVAILABLE_WORDS.map(({ place }) => place),
    [...Array(3).fill('data-commons guidance'), ...Array(2).fill('ckan-server guidance'), ...Array(2).fill('boston-opencontext guidance')],
  );
  for (const { before, after } of CENSUS_AVAILABLE_WORDS) {
    assert.equal(before.split('is listed').length, 2, `one condition: ${before}`);
    assert.equal(after, before.replace('is listed', 'is listed and available'));
  }
});

test('420: each of the seven lines, in the guidance and in its document, sends Census figures to a Census source where one is listed and available', () => {
  const places = { 'data-commons guidance': ['the Data Commons guidance', 'docs/skills/data-commons.md'], 'ckan-server guidance': ['the CKAN guidance', 'docs/skills/ckan.md'], 'boston-opencontext guidance': ['the Boston OpenContext guidance', 'docs/skills/boston.md'] };
  const not: string[] = [];
  for (const { place, before, after } of CENSUS_AVAILABLE_WORDS) {
    for (const name of places[place as keyof typeof places]) {
      // Boston OpenContext's document marks its place ids as code.
      const lines = TEXTS[name]!.split('\n').map((line) => (place === 'boston-opencontext guidance' ? line.replaceAll('`', '') : line));
      if (lines.includes(before) || lines.filter((line) => line === after).length !== 1) not.push(`${name}: ${after}`);
    }
  }
  assert.deepEqual(not, []);
});
