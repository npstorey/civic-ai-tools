// NYS Open Legislation at version 4.2.0 of its package (hub issue 420), and
// what the loader and the inventory say of it and of NYC Charter at 0.8.4.
//
//   V1  Votes: the offered `get_bill_votes` says that an empty list is not
//       "no votes". Through 0.17.0 (version 2.4.0) no tool text said so.
//   V2  Two numbers for one bill: an offered tool takes a bill by its Senate
//       or its Assembly number.
//   W1  The entries' words are the approved ones, in code and in the
//       inventory: the State's guidance, description and freshness line, and
//       the Charter's freshness line. What the guidance says of sessions is
//       what the offered tools' inputs say.
//   T1  The entry holds 32 of the server's 36 tools, in the server's order.
//       The four left out (`STATE_TOOLS_LEFT_OUT`, which states why) are in no
//       list a model is offered, and a call to one is refused.
//   L1  The loader refuses an inventory that pins either source's old version,
//       whose tools this package no longer carries.
//   R1  The inventory states the two servers' names in the MCP Registry, and
//       NYC Checkbook's, and no entry's `id` changes for it.
//
// `hosted-entries.test.ts` holds the State entry to its capture, schema for
// schema, `nyc-charter.test.ts` the Charter's, and `inventory.test.ts` both to
// the inventory, field for field.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import * as router from './index.ts';
import { REPOSITORY_TOOLS_FILES } from './__fixtures__/repository-tools.mjs';
import { CHARTER_FRESHNESS, STATE_DESCRIPTION, STATE_DESCRIPTION_BEFORE, STATE_FRESHNESS, STATE_GUIDANCE, STATE_TOOLS_LEFT_OUT } from './__fixtures__/state-charter-words.mjs';

const SRC = dirname(fileURLToPath(import.meta.url));
const FILE: router.InventoryDocument = JSON.parse(readFileSync(join(SRC, '..', '..', '..', 'inventory', 'civic-inventory.json'), 'utf8'));
const KINDS = router.civicKinds({ toolsFiles: REPOSITORY_TOOLS_FILES });
const ID = 'nys-legislation';
const CHARTER = 'nyc-charter';
const ALIAS = { [ID]: 'nys_legislation', [CHARTER]: 'nyc_charter' };
type Id = keyof typeof ALIAS;
/** Each entry's pin and the tools it carries, by their hash; and the version
 *  it pinned through 0.17.0. */
const PINS = {
  [ID]: { version: '4.2.0', commit: 'f036cee22368d20fe4a092fff2feba123cba6285', tools: 32, sha256: '2afe5fbd5b07f8d0f7fae2a04236ee4a3f8dc65bcba0bea950696417d27e83ba' },
  [CHARTER]: { version: '0.8.4', commit: '378a112b1c89b1c3931a64cd92a5dce83d8e5cc6', tools: 8, sha256: '1160f1523b45d660a7d648ea250efa525596724742a38464baf81ee79b7f12d5' },
};
const OLD_PINS = {
  [ID]: { version: '2.4.0', commit: 'cc069c46d52b939275f9dcac3d72b2dd011531d3' },
  [CHARTER]: { version: '0.3.1', commit: 'b784cb763ec0d953139eef4ed366e8ec4de72625' },
};

const codeEntry = (id: Id): router.CivicManifestEntry => {
  const entry = router.CIVIC_MANIFEST.find((e) => e.sourceId === id);
  assert.ok(entry, `the code list holds ${id}`);
  return entry;
};
type FileEntry = router.InventoryServerEntry & { guidanceRef: { kind: string }; hostings: { version: string; commit: string }[]; provenance: { read?: { by: string; changed: string[] }[] } };
const fileEntry = (doc: router.InventoryDocument, id: Id): FileEntry => {
  const entry = doc.entries.find((e) => e.sourceId === id);
  assert.ok(entry && entry.kind === 'server', `the inventory holds ${id}`);
  return entry as FileEntry;
};
const FETCH = { publicationHost: null, fetchPrompt: async () => '', fetchInstructions: async () => null };
/** A tool of the State entry, as a model is offered it. */
const offeredTool = (name: string): router.FunctionToolSchema['function'] => {
  const configured = router.readMcpEnv({ NYS_LEGISLATION_HOSTING: 'sandbox' });
  const tool = router.civicRouter.aliasedOfferedMcpTools(router.civicRouter.aliasedMcpTools, configured).find((t) => t.function.name === `nys_legislation__${name}`);
  assert.ok(tool, `${name} is offered`);
  return tool.function;
};

// --- V1, V2 ------------------------------------------------------------------------

test('V1: the offered get_bill_votes says that an empty list is not "no votes"', () => {
  assert.match(offeredTool('get_bill_votes').description!, /An empty list is not "no votes"\./);
});

test('V2: an offered tool finds a bill by its Senate or its Assembly number', () => {
  const own = router.civicRouter.aliasedMcpTools.filter((tool) => tool.function.name.startsWith('nys_legislation__'));
  const either = own.filter((tool) => /by its Senate or Assembly number/.test(tool.function.description ?? '')).map((tool) => tool.function.name);
  assert.deepEqual(either, ['nys_legislation__find_bill_discussion']);
  const { properties } = offeredTool('find_bill_discussion').parameters as { properties: Record<string, { description: string }> };
  assert.match(properties.print_no!.description, /^Senate or Assembly print number/);
});

// --- W1 ----------------------------------------------------------------------------

test('W1: the State entry\'s guidance is the approved text, and its router sends it only when the source is offered', async () => {
  const calls: string[] = [];
  const note = (name: string) => async () => (calls.push(name), 'x');
  assert.equal(await codeEntry(ID).guidance.fetchText({ publicationHost: null, fetchPrompt: note('prompt'), fetchInstructions: note('instructions') }), STATE_GUIDANCE);
  assert.deepEqual(calls, [], 'it calls neither fetcher');
  const prompt = (environment: Record<string, string>) => router.civicRouter.buildSystemPrompt({ configured: router.readMcpEnv(environment), today: '2027-01-01', ...FETCH });
  assert.ok((await prompt({ NYS_LEGISLATION_HOSTING: 'sandbox' })).includes(`${router.BLOCK_SEPARATOR}${STATE_GUIDANCE}`));
  assert.ok(!(await prompt({})).includes('## NYS Open Legislation'));
  assert.equal(await codeEntry(CHARTER).guidance.fetchText(FETCH), '', 'the Charter has none');
});

test('W1: every tool the State guidance names is offered', () => {
  const named = [...STATE_GUIDANCE.matchAll(/`([a-z_]+)`/g)].map(([, name]) => name!).filter((name) => name !== 'session_year');
  assert.deepEqual(named, ['get_bill_votes', 'get_bill', 'search', 'search_bills']);
  for (const name of named) assert.ok(codeEntry(ID).toolNames.includes(name), name);
});

test('W1: of the offered tools with a session_year input, only the two the State guidance names as covering every session do not default to the current one', () => {
  const sentence = 'Without `session_year`, `search` and `search_bills` cover every session; the other tools that take it use the current session.';
  assert.ok(STATE_GUIDANCE.includes(sentence));
  const taking = codeEntry(ID).toolNames.flatMap((name) => {
    const { properties } = offeredTool(name).parameters as { properties?: Record<string, { description?: string }> };
    const input = properties?.session_year;
    return input ? [{ name, current: /Defaults to (the )?current session\b/.test(input.description ?? '') }] : [];
  });
  assert.ok(taking.some(({ current }) => current), 'a control: some default to it');
  assert.deepEqual(taking.filter(({ current }) => !current).map(({ name }) => name).sort(), ['search', 'search_bills']);
});

test('W1: the descriptions and freshness lines are the approved ones, in code and in the inventory', () => {
  assert.equal(STATE_DESCRIPTION.replace('Senate votes and updates', 'votes and updates'), STATE_DESCRIPTION_BEFORE, 'one word is added');
  for (const [name, entry] of [['code', codeEntry(ID)], ['inventory', fileEntry(FILE, ID)]] as const) {
    assert.equal(entry.description, STATE_DESCRIPTION, name);
    assert.equal(entry.freshness, STATE_FRESHNESS, name);
    assert.match(entry.freshnessSource ?? '', /README for version 4\.2\.0/, name);
  }
  for (const [name, entry] of [['code', codeEntry(CHARTER)], ['inventory', fileEntry(FILE, CHARTER)]] as const) {
    assert.equal(entry.freshness, CHARTER_FRESHNESS, name);
    assert.match(entry.freshnessSource ?? '', /releases\/tag\/v0\.8\.4\).* the 0\.8\.4 server's get_version tool/, name);
  }
});

// --- T1 ----------------------------------------------------------------------------

test('T1: the State entry has 32 tools, none of the four left out, and the inventory names the four in its provenance', () => {
  const { toolNames } = codeEntry(ID);
  assert.equal(toolNames.length, 32);
  assert.deepEqual(toolNames.filter((name) => STATE_TOOLS_LEFT_OUT.includes(name)), []);
  const read = fileEntry(FILE, ID).provenance.read?.at(-1)?.by ?? '';
  assert.match(read, /32 of the server's 36 tools/);
  for (const name of STATE_TOOLS_LEFT_OUT) assert.ok(read.includes(name), name);
});

test('T1: with the State source on, the four are in no list the router offers, and a call to one is refused', async () => {
  const manifest = router.manifestFromInventory(FILE, KINDS);
  for (const [name, civic] of [['the code list', router.civicRouter], ['the inventory', router.createCivicRouter(manifest)]] as const) {
    const configured = router.readManifestEnv(civic.manifest, { NYS_LEGISLATION_HOSTING: 'sandbox' });
    const input = { configured, today: '2027-01-01', ...FETCH };
    // A control: a tool that came with the same version is offered and resolves.
    assert.equal(civic.resolveCalledName('nys_legislation__find_bill_discussion', configured).ok, true, name);
    const offered = [civic.offeredMcpTools(civic.mcpTools, configured), civic.aliasedOfferedMcpTools(civic.aliasedMcpTools, configured)].flatMap((tools) => tools.map((tool) => tool.function.name));
    const names = [
      ...[civic.mcpTools, civic.aliasedMcpTools].flatMap((tools) => tools.map((tool) => tool.function.name)),
      ...civic.withheldToolNames(configured),
      ...civic.aliasedWithheldToolNames(configured),
      ...[...civic.dispatchMap.values()].flatMap((target) => [target.exposedName, target.upstreamName]),
    ];
    const prompts = [civic.directoryPrompt(input), await civic.buildSystemPrompt(input), await civic.aliasedBuildSystemPrompt(input), await civic.aliasedInLoopSystemPrompt({ ...input, loaded: [ID] })];
    // NYC 311 has a tool of its own named `find_district`: in the inventory,
    // that bare name is another source's, which is off here.
    const others = (left: string) => civic.manifest.filter((entry) => entry.sourceId !== ID && entry.toolNames.includes(left)).map((entry) => entry.sourceId);
    assert.deepEqual(STATE_TOOLS_LEFT_OUT.map(others), STATE_TOOLS_LEFT_OUT.map((left) => (name === 'the inventory' && left === 'find_district' ? ['nyc-311'] : [])), name);
    for (const left of STATE_TOOLS_LEFT_OUT) {
      const theirs = others(left).length > 0;
      assert.deepEqual(offered.filter((listed) => listed === left || listed === `nys_legislation__${left}`), [], `${name}: ${left}`);
      assert.deepEqual(names.filter((listed) => (listed === left && !theirs) || listed === `nys_legislation__${left}`), [], `${name}: ${left}`);
      assert.ok(![...civic.dispatchMap.values()].some((target) => target.sourceId === ID && target.upstreamName === left), `${name}: ${left}`);
      for (const prompt of prompts) assert.ok(!prompt.includes(left), `${name}: no prompt names ${left}`);
      for (const called of [left, `nys_legislation__${left}`]) {
        const result = civic.resolveCalledName(called, configured);
        assert.deepEqual(!result.ok && result.reason, called === left && theirs ? 'not-offered' : 'unknown', `${name}: ${called}`);
      }
    }
  }
});

// --- L1 ----------------------------------------------------------------------------

/** The loader's refusal of the file with `change` made to one entry. */
const refusal = (id: Id, change: (entry: FileEntry) => void): [string, string] | 'loaded' => {
  const doc = structuredClone(FILE);
  change(fileEntry(doc, id));
  try {
    router.manifestFromInventory(doc, KINDS);
    return 'loaded';
  } catch (error) {
    assert.ok(error instanceof router.InventoryLoadError, String(error));
    return [error.alias, error.field];
  }
};

for (const id of [ID, CHARTER] as const) {
  test(`L1: ${id}: the code and the inventory state the same pin, tools and guidance, and the loader refuses an inventory that pins ${OLD_PINS[id].version}`, () => {
    const { version, commit, tools, sha256 } = PINS[id];
    const entry = codeEntry(id);
    assert.equal(refusal(id, () => {}), 'loaded', 'a control: the file as it is');
    assert.deepEqual(refusal(id, (e) => Object.assign(e.hostings[0]!, OLD_PINS[id])), [ALIAS[id], 'hostings']);
    assert.equal(entry.tools.length, tools);
    assert.equal(router.toolsSha256(entry.tools), sha256);
    const stated = fileEntry(FILE, id);
    assert.deepEqual([stated.toolsRef!.toolNames, stated.toolsRef!.sha256], [entry.toolNames, sha256]);
    assert.deepEqual([stated.hostings[0]!.version, stated.hostings[0]!.commit], [version, commit]);
    assert.deepEqual(stated.guidanceRef, { kind: id === ID ? 'embedded' : 'none' });
  });
}

test('L1: the loader refuses an inventory that says the State source has no guidance, or that the Charter has some', () => {
  assert.deepEqual(refusal(ID, (entry) => (entry.guidanceRef = { kind: 'none' })), ['nys_legislation', 'guidanceRef.kind']);
  assert.deepEqual(refusal(CHARTER, (entry) => (entry.guidanceRef = { kind: 'embedded' })), ['nyc_charter', 'guidanceRef.kind']);
});

// --- R1 ----------------------------------------------------------------------------

test('R1: three entries state their server\'s name in the MCP Registry, as read on 2027-01-01, and each id is still the package name and repository address', () => {
  type Listed = { sourceId: string; id: string; registry?: Record<string, string>; provenance: { read?: { readOn: string; changed: string[] }[] } };
  const entries = FILE.entries as unknown as Listed[];
  const readOn = '2027-01-01';
  for (const [sourceId, repository] of [[CHARTER, 'nyc-charter-laws-rules'], ['nyc-checkbook', 'nyc-checkbook-mcp'], [ID, 'nys-openlegislation-mcp']] as const) {
    const entry = entries.find((e) => e.sourceId === sourceId)!;
    assert.deepEqual(entry.registry, { name: `io.github.BetaNYC/${repository}`, readOn }, sourceId);
    assert.equal(entry.id, `@betanyc/${repository}@https://github.com/BetaNYC/${repository}`, sourceId);
    assert.equal(router.CIVIC_MANIFEST.find((e) => e.sourceId === sourceId)!.id, entry.id, `${sourceId}: the code's id`);
    assert.deepEqual(entry.provenance.read?.filter(({ changed }) => changed.includes('registry')).map((read) => read.readOn), [readOn], `${sourceId}: one read of the registry`);
  }
});
