// S6 (benchmark/preregistration/s6.md, "The runner work"), runner items 1, 2
// and 16: the real inventory, benchmark/inventories/100.json, through a
// session.
//
//   - item 1: a configuration of size 100 resolves for every kind;
//   - item 2: the session reads the real file with the router's own loader:
//     every line of its full directory is the line the router composes from
//     that file's own alias, description and freshness, and the lines are as
//     many as the entries the loader does not hold; the synthetic
//     inventories keep the benchmark's loader, so their Socrata line is not
//     the real file's;
//   - item 16: over the real file the search indexes, and the builder's
//     output rule keeps, the listed entries only: no search returns the held
//     alias, and the output rule drops it. Over a synthetic inventory every
//     entry is kept, as before.
//
// Before the real inventory is copied and the runner work is built, each
// test fails at an assertion: the file's absence, a configuration that
// throws, or a session member that is missing.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { canonicalJson, directoryLine, DIRECTORY_FRESHNESS_LABEL, sha256Hex } from '@typedstandards/civic-typed-router';
import { createSession, resolveConfig } from '../runner/session.mjs';
import { createIndex } from '../runner/search.mjs';
import { builderSelection } from '../runner/engine.mjs';

const at = (rel) => new URL(`../${rel}`, import.meta.url);
const ROUTER_PACKAGE = JSON.parse(readFileSync(new URL('../../packages/civic-typed-router/package.json', import.meta.url), 'utf8'));
const HELD = 'nyc_record_server';

function real() {
  assert.ok(existsSync(at('inventories/100.json')), 'benchmark/inventories/100.json exists');
  return JSON.parse(readFileSync(at('inventories/100.json'), 'utf8'));
}

async function realSession(config) {
  const inventory = real();
  let session;
  try {
    session = await createSession({ inventory, configName: config, today: '2026-11-05', routerPackage: ROUTER_PACKAGE, inventoryHash: sha256Hex(canonicalJson(inventory)) });
  } catch (e) {
    assert.fail(`a ${config} session over the real inventory: ${e.message}`);
  }
  return { inventory, session };
}

test('S6 item 1: every configuration kind takes N = 100', () => {
  const inventory = { schema: 'civic-inventory/4', entries: Array.from({ length: 100 }, (_, i) => ({ alias: `e${i}` })) };
  for (const name of ['flat-100', 'builder-100', 'builder+search-100', 'shortlist-100', 'shortlist+search-100', 'rule-100']) {
    assert.doesNotThrow(() => resolveConfig(name, inventory), `${name} resolves over 100 entries`);
  }
  // The control: a size the runner does not take still throws.
  assert.throws(() => resolveConfig('builder-99', { entries: Array.from({ length: 99 }) }), /N is one of/);
});

test("S6 item 2: the real file's directory is its own lines, one per entry the loader does not hold", async () => {
  const { inventory, session } = await realSession('flat-100');
  const byAlias = new Map(inventory.entries.map((e) => [e.alias, e]));
  const lines = session.full.system.split('\n').filter((l) => l.startsWith('- `'));
  assert.ok(Array.isArray(session.held), 'the session names the entries the loader held');
  assert.deepEqual(session.held, [HELD]);
  assert.equal(lines.length, inventory.entries.length - session.held.length, 'one line per entry the loader does not hold');
  assert.equal(lines.length, 99);
  for (const line of lines) {
    const alias = /^- `([^`]+)`: /.exec(line)?.[1];
    const e = byAlias.get(alias);
    assert.ok(e, `${alias} is an entry of the file`);
    assert.equal(line, directoryLine({ alias: e.alias, description: e.description, freshness: e.freshness }, DIRECTORY_FRESHNESS_LABEL), `${alias}: the line is the file's own`);
  }
  assert.ok(!lines.some((l) => l.startsWith(`- \`${HELD}\``)), 'the held entry is not listed');
});

test("S6 item 2: the synthetic inventories keep the benchmark's loader and its Socrata line", async () => {
  const { session } = await realSession('flat-100');
  const syn = JSON.parse(readFileSync(at('inventories/50.json'), 'utf8'));
  const synSession = await createSession({ inventory: syn, configName: 'flat-50', today: '2026-11-05', routerPackage: ROUTER_PACKAGE });
  const socrataLine = (s) => s.full.system.split('\n').find((l) => l.startsWith('- `socrata`:'));
  assert.ok(socrataLine(synSession) && socrataLine(session), 'both directories list socrata');
  assert.notEqual(socrataLine(synSession), socrataLine(session), "the synthetic line is the frozen copy's, the real one the file's");
  assert.equal(synSession.real, false);
  assert.equal(session.real, true);
});

test('S6 item 16: no search over the real file returns the held alias', async () => {
  const { inventory, session } = await realSession('builder+search-100');
  assert.ok(Array.isArray(session.searchEntries), 'the session names the entries the search indexes');
  assert.equal(session.searchEntries.length, 99);
  const index = createIndex(session.searchEntries);
  // The control: an index over every entry, as the runner built it before,
  // ranks the held entry for "city record".
  assert.ok(createIndex(inventory.entries).search('city record').includes(HELD), 'the control finds the held alias');
  assert.ok(!index.search('city record').includes(HELD));
  const questions = JSON.parse(readFileSync(at('questions/1000.json'), 'utf8')).questions;
  for (const q of questions) assert.ok(!index.search(q.text).includes(HELD), `${q.id}: the search does not return ${HELD}`);
});

test("S6 item 16: the builder's output rule drops the held alias over the real file, and keeps every alias over a synthetic one", async () => {
  const { session } = await realSession('builder-100');
  assert.equal(typeof session.selectable, 'function', 'the session states which aliases the output rule keeps');
  const msg = { tool_calls: [{ function: { name: 'select_sources', arguments: JSON.stringify({ aliases: [HELD, 'socrata', 'not_an_alias'] }) } }] };
  const sel = builderSelection(msg, session.selectable);
  assert.deepEqual(sel.selection, ['socrata']);
  assert.deepEqual(sel.dropped, [HELD, 'not_an_alias']);
  // The control: over a synthetic inventory every entry is an alias the rule keeps.
  const syn = JSON.parse(readFileSync(at('inventories/50.json'), 'utf8'));
  const synSession = await createSession({ inventory: syn, configName: 'builder-50', today: '2026-11-05', routerPackage: ROUTER_PACKAGE });
  for (const e of syn.entries) assert.equal(synSession.selectable(e.alias), true, `${e.alias} is kept over the synthetic 50`);
});
