// Tools as data (router 0.14.0): an npm-package source this package has no
// code for loads from its inventory entry and its tools file.
//
//   T1  The entry loads: its tools are the file's in the file's order, its
//       guidance the entry's own text, in both views.
//   T2  What loads as before: no tools file named, held; a source in code, its
//       code.
//   T3  A tools file not supplied, and any mismatch, stops the whole load,
//       naming the entry and the field.
//   T4  A source known both in code and in data is refused, as is a tools
//       file on a kind, or a pack, that reads none.
//   T5  The switch: `readManifestEnv` reads the one name the entry states, in
//       the fixed form, and gives the on value or no key.
//   T6  With its switch on the source is offered in every list; with it off,
//       in none.
//
// The source is invented (`__fixtures__/example-source.mjs`).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  BARE_VIEW,
  CIVIC_KINDS,
  CIVIC_MANIFEST,
  civicKinds,
  createCivicRouter,
  entryToolsInView,
  heldEntries,
  HOSTING_SWITCH_NAME,
  InventoryLoadError,
  manifestConfiguredSources,
  manifestFromInventory,
  packHash,
  readManifestEnv,
  readMcpEnv,
  sha256Hex,
  toolsFilePath,
  TOOLS_FILE_SCHEMA,
  toolsSha256,
  type InventoryDocument,
  type InventoryPackEntry,
  type McpRegistryEnv,
} from './index.ts';
import {
  EXAMPLE_ALIAS,
  EXAMPLE_GUIDANCE,
  EXAMPLE_SOURCE_ID,
  EXAMPLE_SWITCH,
  EXAMPLE_TOOLS_PATH,
  exampleEntry,
  exampleFunctionTools,
  exampleHeldEntry,
  exampleToolsFile,
  withExample,
} from './__fixtures__/example-source.mjs';
import { atNewPin } from './__fixtures__/checkbook-pin.mjs';
import { atNewStateAndCharterPins } from './__fixtures__/state-charter-pin.mjs';

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), '__fixtures__');
// The frozen file pins the earlier versions of NYC Checkbook, NYS Open
// Legislation and NYC Charter, which the loader refuses: it is read as a copy
// with the pins this package carries.
const FILE: InventoryDocument = atNewStateAndCharterPins(atNewPin(JSON.parse(readFileSync(join(FIXTURES, 'inventories', '2026-12-27.1.json'), 'utf8'))));
const HASHES = { toolsSha256, sha256Hex };
/** Any member, for a test that changes one to a wrong value. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = any;

const suppliedWith = (file: unknown) => civicKinds({ toolsFiles: { [EXAMPLE_TOOLS_PATH]: file } });
const KINDS = suppliedWith(exampleToolsFile());
const DOC = withExample(FILE, HASHES);
const MANIFEST = manifestFromInventory(DOC, KINDS);
const ROUTER = createCivicRouter(MANIFEST);
const LOADED = MANIFEST.at(-1)!;
const CONTEXT = { portal: undefined, publicationHost: null, fetchPrompt: async () => '', fetchInstructions: async () => '' } as Loose;

const refusal = (field: string, words: RegExp, alias = EXAMPLE_ALIAS) => (error: unknown) => {
  assert.ok(error instanceof InventoryLoadError, String(error));
  assert.deepEqual([error.alias, error.field], [alias, field], error.message);
  assert.match(error.message, words);
  return true;
};

test('T1: the entry loads: the tools of its file in its order, its own guidance, its prompt strings; not held', async () => {
  assert.equal(LOADED.sourceId, EXAMPLE_SOURCE_ID);
  assert.equal(LOADED.held, undefined);
  assert.equal(JSON.stringify(LOADED.tools), JSON.stringify(exampleFunctionTools()));
  assert.deepEqual(LOADED.toolNames, ['find_widgets', 'get_widget', 'list_makers']);
  assert.deepEqual(LOADED.prompt, exampleEntry(HASHES).prompt);
  assert.equal(await LOADED.guidance.fetchText(CONTEXT), EXAMPLE_GUIDANCE);
  assert.ok(!heldEntries(MANIFEST).some((held) => held.sourceId === EXAMPLE_SOURCE_ID));
  // The aliased view names each tool by its exposed name, in the schemas and in the text.
  const tools = entryToolsInView(LOADED, ROUTER.aliasedView);
  assert.deepEqual(tools.map((tool) => tool.function.name), ['example_widgets__find_widgets', 'example_widgets__get_widget', 'example_widgets__list_makers']);
  assert.match(tools[0]!.function.description ?? '', /Pass an id it returns to `example_widgets__get_widget`\./);
  assert.match(await LOADED.guidance.fetchText(CONTEXT, ROUTER.aliasedView), /`example_widgets__find_widgets` first, then `example_widgets__get_widget`/);
});

test('T1: an entry whose guidance is none loads with none', async () => {
  const entry = { ...exampleEntry(HASHES), guidanceRef: { kind: 'none' } };
  const loaded = manifestFromInventory(withExample(FILE, HASHES, entry), KINDS).at(-1)!;
  assert.deepEqual([loaded.held, loaded.tools.length], [undefined, 3]);
  assert.equal(await loaded.guidance.fetchText(CONTEXT, BARE_VIEW), '');
});

test('T2: an entry naming no tools file is held, whatever is supplied', () => {
  for (const kinds of [CIVIC_KINDS, KINDS]) {
    const held = heldEntries(manifestFromInventory(withExample(FILE, HASHES, exampleHeldEntry(HASHES)), kinds)).find((h) => h.sourceId === EXAMPLE_SOURCE_ID);
    assert.equal(held?.reason, 'the npm-package kind has no code for "example-widgets" (it knows nyc-charter, nyc-checkbook, nys-legislation)');
  }
});

test('T3: a tools file the consumer did not supply stops the load', () => {
  const inherited = Object.create({ [EXAMPLE_TOOLS_PATH]: exampleToolsFile() });
  for (const kinds of [CIVIC_KINDS, civicKinds({}), civicKinds({ toolsFiles: {} }), civicKinds({ toolsFiles: { 'tools/other.json': exampleToolsFile() } }), civicKinds({ toolsFiles: inherited })]) {
    assert.throws(() => manifestFromInventory(DOC, kinds), refusal('toolsRef.file', /"tools\/example-widgets\.json" was not supplied/));
  }
});

test('T3: a tools file of any other shape, or of another package or version, stops the load', () => {
  assert.equal(TOOLS_FILE_SCHEMA, 'civic-tools/1');
  const cases: [string, (file: Loose) => unknown, string, RegExp][] = [
    ['not an object', () => [], 'toolsRef.file', /is not an object/],
    ['null', () => null, 'toolsRef.file', /is not an object/],
    ['another schema', (f) => ({ ...f, schema: 'civic-tools/2' }), 'toolsRef.file', /schema is "civic-tools\/2"; this router reads "civic-tools\/1"/],
    ['no schema', ({ schema: _, ...f }) => f, 'toolsRef.file', /schema is absent/],
    ['another member', (f) => ({ ...f, instructions: 'x' }), 'toolsRef.file', /states "instructions"/],
    ['another package', (f) => ({ ...f, package: '@example/other' }), 'toolsRef.file', /package is "@example\/other"; the entry's hosting pins "@example\/widgets-mcp"/],
    ['another version', (f) => ({ ...f, version: '1.2.4' }), 'toolsRef.file', /version is "1\.2\.4"; the entry's hosting pins "1\.2\.3"/],
    ['tools not an array', (f) => ({ ...f, tools: {} }), 'toolsRef.file', /tools is not a non-empty array/],
    ['no tools', (f) => ({ ...f, tools: [] }), 'toolsRef.file', /tools is not a non-empty array/],
    ['a tool not an object', (f) => ({ ...f, tools: ['find_widgets'] }), 'toolsRef.file', /tools\[0\] is not an object/],
    ['a tool with another member', (f) => ({ ...f, tools: [{ ...f.tools[0], annotations: {} }, ...f.tools.slice(1)] }), 'toolsRef.file', /tools\[0\] states "annotations"/],
    ['a tool with no name', (f) => ({ ...f, tools: [f.tools[0], { ...f.tools[1], name: '' }] }), 'toolsRef.file', /tools\[1\]\.name is not a non-empty string/],
    ['a tool with no description', ({ tools: [{ description: _, ...first }, ...rest], ...f }) => ({ ...f, tools: [first, ...rest] }), 'toolsRef.file', /tools\[0\]\.description is not a string/],
    ['a tool whose schema is not an object', (f) => ({ ...f, tools: [{ ...f.tools[0], inputSchema: [] }] }), 'toolsRef.file', /tools\[0\]\.inputSchema is not an object/],
    ['a tool missing', (f) => ({ ...f, tools: f.tools.slice(1) }), 'toolsRef.toolNames', /find_widgets/],
    ['a tool twice', (f) => ({ ...f, tools: [...f.tools, f.tools[0]] }), 'toolsRef.toolNames', /find_widgets/],
    ['a description one character longer', (f) => ({ ...f, tools: [{ ...f.tools[0], description: `${f.tools[0].description} ` }, ...f.tools.slice(1)] }), 'toolsRef.sha256', /hash to/],
    ['the tools in another order', (f) => ({ ...f, tools: [...f.tools].reverse() }), 'toolsRef.sha256', /hash to/],
  ];
  for (const [name, change, field, words] of cases) {
    assert.throws(() => manifestFromInventory(DOC, suppliedWith(change(exampleToolsFile()))), refusal(field, words), name);
  }
});

test('T3: an entry whose own members do not fit its tools file, its hosting or its switch stops the load', () => {
  const cases: [string, (entry: Loose) => void, string, RegExp][] = [
    ['another path', (e) => (e.toolsRef.file = 'tools/other.json'), 'toolsRef.file', /is "tools\/other\.json"; this entry's tools file is "tools\/example-widgets\.json"/],
    ['a path that is not text', (e) => (e.toolsRef.file = null), 'toolsRef.file', /is null/],
    ['another tools hash', (e) => (e.toolsRef.sha256 = 'a'.repeat(64)), 'toolsRef.sha256', /hash to/],
    ['one name fewer', (e) => e.toolsRef.toolNames.pop(), 'toolsRef.toolNames', /list_makers/],
    ['guidance under another hash', (e) => (e.guidanceRef.blockSha256 = 'a'.repeat(64)), 'guidanceRef.blockSha256', /the text hashes to/],
    ['guidance the router would own', (e) => (e.guidanceRef = { kind: 'embedded' }), 'guidanceRef', /inline, or none/],
    ['no guidanceRef', (e) => delete e.guidanceRef, 'guidanceRef', /inline, or none/],
    ['no npm-package hosting', (e) => (e.hostings = [{ variant: 'remote', kind: 'remote', runsAt: 'publisher', logging: [] }]), 'hostings', /states 0 npm-package variants/],
    ['two npm-package hostings', (e) => e.hostings.push({ ...e.hostings[0], version: '1.2.4' }), 'hostings', /states 2 npm-package variants/],
    ['a hosting its switch does not turn on', (e) => (e.hostings[0].variant = 'other'), 'hostings', /"other"; .*"sandbox"/],
    ['a required source', (e) => (e.configuration.requirement = 'required'), 'configuration.requirement', /optional/],
    ['a default address', (e) => (e.configuration.defaultAddress = 'https://example.org'), 'configuration.defaultAddress', /switch/],
    ['a switch of another form', (e) => (e.configuration.addressVariable = 'EXAMPLE_WIDGETS_URL'), 'configuration.addressVariable', /_HOSTING/],
    ['no configuration', (e) => delete e.configuration, 'configuration', /is missing/],
  ];
  for (const [name, change, field, words] of cases) {
    const entry = structuredClone(exampleEntry(HASHES));
    change(entry);
    assert.throws(() => manifestFromInventory(withExample(FILE, HASHES, entry), KINDS), refusal(field, words), name);
  }
});

test('T4: a source known in code and in data is refused, whatever kind its code is of', () => {
  for (const { sourceId } of CIVIC_MANIFEST) {
    const path = toolsFilePath(sourceId);
    const kinds = civicKinds({ toolsFiles: { [path]: exampleToolsFile() } });
    // The code list's own entry, with a file named.
    const doc: Loose = structuredClone(FILE);
    const own = doc.entries.find((e: Loose) => e.sourceId === sourceId);
    own.toolsRef.file = path;
    if (own.kind === 'pack') own.hash = packHash(own);
    assert.throws(() => manifestFromInventory(doc, kinds), refusal('toolsRef.file', own.kind === 'pack' ? /a pack/ : /has code for/, own.alias), sourceId);
    // A new entry that takes its id for the source.
    const taken: Loose = structuredClone(exampleEntry(HASHES));
    taken.sourceId = sourceId;
    taken.toolsRef.file = path;
    assert.throws(() => manifestFromInventory(withExample(FILE, HASHES, taken), kinds), refusal('toolsRef.file', /has code for/), sourceId);
  }
});

test('T4: a kind that reads no tools file refuses one, and so does a pack', () => {
  for (const serverType of ['socrata', 'mcp-remote', 'ckan']) {
    const entry = { ...exampleEntry(HASHES), serverType };
    assert.throws(() => manifestFromInventory(withExample(FILE, HASHES, entry), KINDS), refusal('toolsRef.file', new RegExp(`the ${serverType} kind reads no tools file`)));
  }
  const doc: Loose = structuredClone(FILE);
  const pack: InventoryPackEntry & Loose = doc.entries.find((e: Loose) => e.kind === 'pack' && e.toolsRef === undefined);
  pack.toolsRef = { toolNames: ['get_data', 'fetch'], sha256: 'a'.repeat(64), file: toolsFilePath(pack.sourceId) };
  assert.throws(() => manifestFromInventory(doc, KINDS), refusal('toolsRef.file', /a pack/, pack.alias));
});

test("T5: the switch's fixed form holds the three names in code and refuses any other", () => {
  for (const name of ['NYC_CHARTER_HOSTING', 'NYC_CHECKBOOK_HOSTING', 'NYS_LEGISLATION_HOSTING', EXAMPLE_SWITCH]) assert.match(name, HOSTING_SWITCH_NAME);
  for (const name of ['HOSTING', '_HOSTING', 'nyc_charter_hosting', 'NYC__CHARTER_HOSTING', 'NYC_CHARTER_HOSTING_', 'NYC_CHARTER_HOSTING\n', ' NYC_CHARTER_HOSTING', 'NYC-CHARTER_HOSTING', '1_HOSTING', 'DATA_COMMONS_API_KEY', 'PATH', '__proto__']) {
    assert.doesNotMatch(name, HOSTING_SWITCH_NAME, JSON.stringify(name));
  }
});

test('T5: readManifestEnv gives the on value, or no key; with no such switch on it is readMcpEnv, key for key', () => {
  const every = { SOCRATA_MCP_URL: 'https://socrata-mcp.example.org', CKAN_MCP_URL: 'https://ckan.example.org', NYC_CHARTER_HOSTING: 'sandbox', NYC_CHECKBOOK_HOSTING: 'sandbox', NYS_LEGISLATION_HOSTING: 'sandbox', NYC_RECORD_HOSTING: 'sandbox' };
  const same = (a: McpRegistryEnv, b: McpRegistryEnv, name: string) => {
    assert.deepEqual(a, b, name);
    assert.deepEqual(Object.keys(a), Object.keys(b), name);
  };
  for (const source of [{}, every]) {
    for (const off of [undefined, '', ' ', 'Sandbox', 'true', 'sandbox2', 'a-value-nobody-reads']) {
      same(readManifestEnv(MANIFEST, { ...source, [EXAMPLE_SWITCH]: off }), readMcpEnv(source), JSON.stringify(off));
    }
    for (const on of ['sandbox', ' sandbox\n']) {
      same(readManifestEnv(MANIFEST, { ...source, [EXAMPLE_SWITCH]: on }), { ...readMcpEnv(source), hostedSources: { [EXAMPLE_SOURCE_ID]: 'sandbox' } }, JSON.stringify(on));
    }
  }
  // The code list has no such source, and a held entry's switch turns nothing on.
  same(readManifestEnv(CIVIC_MANIFEST, { ...every, [EXAMPLE_SWITCH]: 'sandbox' }), readMcpEnv(every), 'the code list');
  const held = manifestFromInventory(withExample(FILE, HASHES, exampleHeldEntry(HASHES)), CIVIC_KINDS);
  same(readManifestEnv(held, { ...every, [EXAMPLE_SWITCH]: 'sandbox' }), readMcpEnv(every), 'held');
});

test('T5: readManifestEnv reads the names readMcpEnv reads and the one switch, and no other', () => {
  const namesRead = (read: (source: Record<string, string | undefined>) => unknown): string[] => {
    const names = new Set<string>();
    read(new Proxy({}, { get: (_, name) => void names.add(String(name)) }));
    return [...names].sort();
  };
  assert.deepEqual(
    namesRead((source) => readManifestEnv(MANIFEST, source)),
    [...namesRead(readMcpEnv), EXAMPLE_SWITCH].sort(),
  );
  // A manifest built by hand whose entry names a variable of another form: not read.
  const other = [{ ...LOADED, configuration: { ...LOADED.configuration, addressVariable: 'EXAMPLE_API_KEY' } }];
  assert.deepEqual(namesRead((source) => readManifestEnv(other, source)), namesRead(readMcpEnv));
});

test('T5: a configuration offers by hostedSources only a loaded source of the manifest, at the on value', () => {
  const keyed = (hostedSources: Loose) => manifestConfiguredSources(MANIFEST, { ...readMcpEnv({}), hostedSources });
  const none = manifestConfiguredSources(MANIFEST, readMcpEnv({}));
  assert.deepEqual(keyed({ [EXAMPLE_SOURCE_ID]: 'sandbox' }), { ...none, [EXAMPLE_SOURCE_ID]: 'sandbox' });
  for (const hosted of [{}, { [EXAMPLE_SOURCE_ID]: 'on' }, { 'nyc-charter': 'sandbox' }, { 'nyc-record-server': 'sandbox' }, { socrata: 'sandbox' }, { unknown: 'sandbox' }, Object.create({ [EXAMPLE_SOURCE_ID]: 'sandbox' })]) {
    assert.deepEqual(keyed(hosted), none, JSON.stringify(hosted));
  }
});

test('T6: with its switch on the source is offered in every list; with it off, in none', async () => {
  const text = { today: '2026-12-27', ...CONTEXT };
  const lists = async (configured: McpRegistryEnv, selection?: string[]) => {
    const input = { ...text, configured, ...(selection ? { selection } : {}) };
    return {
      reason: ROUTER.sourcesOffered(configured, selection).find((row) => row.sourceId === EXAMPLE_SOURCE_ID)!.reason,
      offered: ROUTER.offeredSkillSources(configured, selection).includes(EXAMPLE_SOURCE_ID),
      tools: ROUTER.aliasedOfferedMcpTools(ROUTER.aliasedMcpTools, configured, selection).filter((tool) => tool.function.name.startsWith(`${EXAMPLE_ALIAS}__`)).length,
      withheld: ROUTER.aliasedWithheldToolNames(configured, selection).filter((name) => name.startsWith(`${EXAMPLE_ALIAS}__`)).length,
      prompt: (await ROUTER.aliasedBuildSystemPrompt(input)).includes('Call `example_widgets__find_widgets` first'),
      citation: (await ROUTER.aliasedBuildSystemPrompt(input)).includes('the widget id (for Example Widgets)'),
      directory: ROUTER.directoryPrompt(input).includes(EXAMPLE_ALIAS),
      loadSource: JSON.stringify(ROUTER.aliasedLoadSourceTool(input)).includes(EXAMPLE_ALIAS),
      lock: ROUTER.aliasedPortalLockGuidance('data.cityofchicago.org', configured, selection).includes('the Example Widgets server for widgets'),
      search: ROUTER.searchSources({ configured, query: 'widgets', space: [EXAMPLE_SOURCE_ID] }).length,
      definition: ROUTER.harnessDefinition({ configured, ...(selection ? { selection } : {}), chosenBy: 'model', components: [] }).sources.includes(EXAMPLE_SOURCE_ID),
      call: ROUTER.resolveCalledName('example_widgets__get_widget', configured, selection).ok,
    };
  };
  const on = readManifestEnv(MANIFEST, { [EXAMPLE_SWITCH]: 'sandbox' });
  const offered = { offered: true, tools: 3, withheld: 0, prompt: true, citation: true, directory: true, loadSource: true, lock: true, search: 1, definition: true, call: true };
  const not = { offered: false, tools: 0, withheld: 3, prompt: false, citation: false, directory: false, loadSource: false, lock: false, search: 0, definition: false, call: false };
  assert.deepEqual(await lists(on), { reason: 'configured', ...offered });
  assert.deepEqual(await lists(on, [EXAMPLE_SOURCE_ID]), { reason: 'selected', ...offered });
  for (const [configured, selection, reason] of [
    [readManifestEnv(MANIFEST, {}), undefined, 'not-configured'],
    [readManifestEnv(MANIFEST, {}), [EXAMPLE_SOURCE_ID], 'not-configured'],
  ] as const) {
    assert.deepEqual(await lists(configured, selection ? [...selection] : undefined), { reason, ...not });
  }
});
