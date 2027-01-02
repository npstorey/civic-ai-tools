// NYC Checkbook at version 1.9.0 of its package (hub issue 419).
//
//   C1  The agency codes a model reads are right: no tool text gives 002 for
//       Finance or 040 for Police, as the texts of 1.6.3 did; the tools give
//       056 for Police and 040 for Education, and the entry's guidance, which
//       is this package's own text, gives 836 for Finance.
//   C2  The entry is the capture's 13 tools and the inventory's entry. The
//       loader refuses an inventory that pins 1.6.3, whose tools this package
//       no longer carries, and one that says the source has no guidance.
//
// `hosted-entries.test.ts` holds the entry to its capture, schema for schema,
// and `inventory.test.ts` to the inventory, field for field.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import * as router from './index.ts';
import { CHECKBOOK_GUIDANCE } from './__fixtures__/checkbook-words.mjs';
import { REPOSITORY_TOOLS_FILES } from './__fixtures__/repository-tools.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const FILE: router.InventoryDocument = JSON.parse(readFileSync(join(REPO, 'inventory', 'civic-inventory.json'), 'utf8'));
const KINDS = router.civicKinds({ toolsFiles: REPOSITORY_TOOLS_FILES });
const ID = 'nyc-checkbook';
const ALIAS = 'nyc_checkbook';
const TOOLS_SHA256 = '552484055f5dec42714cb2cf2e421bc0d5c70355f1616102f30f8ba118cf4860';
/** The version the entry pinned through 0.16.0. */
const OLD_PIN = { version: '1.6.3', commit: 'f013a276e37e218e93c069c585d54dc3b4e3ee00' };

const codeEntry = (): router.CivicManifestEntry => {
  const entry = router.CIVIC_MANIFEST.find((e) => e.sourceId === ID);
  assert.ok(entry, 'the code list holds NYC Checkbook');
  return entry;
};
type FileEntry = router.InventoryServerEntry & { guidanceRef: { kind: string }; hostings: { version: string; commit: string }[] };
const fileEntry = (doc: router.InventoryDocument): FileEntry => {
  const entry = doc.entries.find((e) => e.sourceId === ID);
  assert.ok(entry && entry.kind === 'server', 'the inventory holds NYC Checkbook');
  return entry as FileEntry;
};

/** Fetchers that note each call: this source's guidance needs neither. */
const context = () => {
  const calls: string[] = [];
  const note = (name: string) => async () => (calls.push(name), 'x');
  return { calls, publicationHost: null, fetchPrompt: note('prompt'), fetchInstructions: note('instructions') };
};
/** Every string in a value: a tool's descriptions, its arguments' too. */
const strings = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : value !== null && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];

// --- C1 --------------------------------------------------------------------------

/** The two wrong codes, as the tools' texts write a code (`'002' for DoF`) and
 *  as the guidance does (a name, then its code). */
const WRONG = [/'002' for (?:DoF|Finance)\b/i, /'040' for (?:NYPD|Police)\b/i, /\b(?:Finance|DoF) `002`/i, /\b(?:Police|NYPD) `040`/i];

test('C1: no tool text gives 002 for Finance or 040 for Police, by either name of the tools', () => {
  const { aliasedMcpTools, mcpTools } = router.civicRouter;
  const own = new Set([...codeEntry().toolNames, ...codeEntry().toolNames.map((name) => `${ALIAS}__${name}`)]);
  const wrong = strings([...mcpTools, ...aliasedMcpTools].filter((tool) => own.has(tool.function.name))).filter((text) => WRONG.some((pattern) => pattern.test(text)));
  assert.deepEqual(wrong, []);
});

test('C1: the tools give 056 for Police and 040 for Education wherever they give an agency code as an example', () => {
  const examples = strings(codeEntry().tools).filter((text) => /'\d{3}' for /.test(text));
  assert.ok(examples.some((text) => text.includes("'056' for NYPD") && text.includes("'040' for Education")), 'the two codes');
  for (const text of examples) {
    if (text.includes('NYPD')) assert.match(text, /'056' for NYPD/);
    if (text.includes('Education')) assert.match(text, /'040' for Education/);
  }
});

test("C1: the entry's guidance gives 836 for Finance, 056 for Police and 040 for Education, and calls neither fetcher", async () => {
  const ctx = context();
  const text = await codeEntry().guidance.fetchText(ctx);
  assert.match(text, /Finance `836`/);
  assert.match(text, /Police `056`, Education `040`/);
  assert.ok(!WRONG.some((pattern) => pattern.test(text)));
  assert.equal(text, CHECKBOOK_GUIDANCE);
  assert.deepEqual(ctx.calls, []);
});

test('C1: the composed prompt carries the guidance once, its one tool by its exposed name, when the source is offered, and not when it is not', async () => {
  const manifest = router.manifestFromInventory(FILE, KINDS);
  const civic = router.createCivicRouter(manifest);
  const prompt = (environment: Record<string, string>, loaded?: string[]) => {
    const input = { ...context(), configured: router.readManifestEnv(manifest, environment), today: '2026-12-31' };
    return loaded ? civic.aliasedInLoopSystemPrompt({ ...input, loaded }) : civic.aliasedBuildSystemPrompt(input);
  };
  const block = `${router.BLOCK_SEPARATOR}${CHECKBOOK_GUIDANCE.replace('`search_budget`', `\`${ALIAS}__search_budget\``)}${router.BLOCK_SEPARATOR}`;
  const on = { NYC_CHECKBOOK_HOSTING: 'sandbox' };
  assert.equal((await prompt(on)).split(block).length, 2, 'offered');
  assert.equal((await prompt(on, [ID])).split(block).length, 2, 'loaded');
  assert.ok(!(await prompt({})).includes('## NYC Checkbook'), 'its switch off');
  assert.ok(!(await prompt(on, ['data-commons'])).includes('## NYC Checkbook'), 'listed, not loaded');
});

// --- C2 --------------------------------------------------------------------------

test('C2: the entry has the 13 tools of 1.9.0, and the inventory states them by name and hash, the pin, and the guidance as this package\'s text', () => {
  const entry = codeEntry();
  assert.equal(entry.tools.length, 13);
  assert.deepEqual(entry.toolNames.slice(10), ['whats_changed', 'about_betanyc', 'about_data']);
  assert.equal(router.toolsSha256(entry.tools), TOOLS_SHA256);
  const stated = fileEntry(FILE);
  assert.deepEqual(stated.toolsRef.toolNames, entry.toolNames);
  assert.equal(stated.toolsRef.sha256, TOOLS_SHA256);
  assert.deepEqual([stated.hostings[0]!.version, stated.hostings[0]!.commit], ['1.9.0', '67c43d507f2137668d2880bcd6ee43202fe98dfe']);
  assert.deepEqual(stated.guidanceRef, { kind: 'embedded' });
});

/** The loader's refusal of the file with `change` made to its Checkbook entry. */
const refusal = (change: (entry: FileEntry) => void): [string, string] | 'loaded' => {
  const doc = structuredClone(FILE);
  change(fileEntry(doc));
  try {
    router.manifestFromInventory(doc, KINDS);
    return 'loaded';
  } catch (error) {
    assert.ok(error instanceof router.InventoryLoadError, String(error));
    return [error.alias, error.field];
  }
};

test('C2: the loader refuses an inventory that pins 1.6.3', () => {
  assert.deepEqual(refusal((entry) => Object.assign(entry.hostings[0]!, OLD_PIN)), [ALIAS, 'hostings']);
});

test('C2: the loader refuses an inventory that says the source has no guidance, and still takes none for the Charter, whose code has none (NYS Open Legislation has its own since hub issue 420)', () => {
  assert.deepEqual(refusal((entry) => (entry.guidanceRef = { kind: 'none' })), [ALIAS, 'guidanceRef.kind']);
  assert.equal(refusal(() => {}), 'loaded', 'a control: the file as it is');
  const charter = FILE.entries.find((e) => e.sourceId === 'nyc-charter') as unknown as FileEntry;
  assert.deepEqual(charter.guidanceRef, { kind: 'none' });
});
