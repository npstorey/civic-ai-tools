// S6 (benchmark/preregistration/s6.md, "The questions and their gold"),
// runner item 13: benchmark/questions/100.json, labelled against the real
// inventory's own entries, in the form of S1's four files.
//
//   - S1's 149 questions with S1's ids, texts, kinds, strata and probeIds,
//     in order (the 1,000-entry file's);
//   - every alias of every label an entry of benchmark/inventories/100.json,
//     each set's aliases in ascending order, no set twice, and the held entry
//     in no label;
//   - the file names its inventory by path, id, version and canonical hash,
//     and its `.sha256` is the router's canonicalJson SHA-256 of the parsed
//     file; build.mjs --check rebuilds it byte for byte;
//   - every question that needs a record and has no source carries a note,
//     and so does every label under rule 10;
//   - README.md holds the section "The real hundred";
//   - apart, so it can be read alone: the file validates against
//     questions/schema.json.
//
// Before the file is labelled each test fails at an assertion on its absence.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import { canonicalJson, sha256Hex } from '@typedstandards/civic-typed-router';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const at = (rel) => new URL(`../${rel}`, import.meta.url);
const readJson = (rel) => JSON.parse(readFileSync(at(rel), 'utf8'));
const HELD = 'nyc_record_server';

function file() {
  assert.ok(existsSync(at('questions/100.json')), 'benchmark/questions/100.json exists');
  assert.ok(existsSync(at('inventories/100.json')), 'benchmark/inventories/100.json exists');
  return readJson('questions/100.json');
}

test("S6 item 13: 100.json holds S1's questions, labelled against the real hundred's own entries", () => {
  const f = file();
  const s1 = readJson('questions/1000.json');
  const shape = (x) => x.questions.map(({ id, kind, text, strata }) => ({ id, kind, text, strata }));
  assert.deepEqual(shape(f), shape(s1));
  assert.equal(f.questions.length, 149);
  assert.deepEqual(f.probeIds, s1.probeIds);
  const inv = readJson('inventories/100.json');
  const aliases = new Set(inv.entries.map((e) => e.alias));
  assert.ok(aliases.has(HELD), 'the control: the held entry is an entry of the inventory');
  for (const q of f.questions) {
    const keys = q.acceptable.map((s) => s.join(','));
    assert.equal(new Set(keys).size, keys.length, `${q.id}: no set twice`);
    for (const set of q.acceptable) {
      assert.deepEqual(set, [...set].sort(), `${q.id}: ascending`);
      for (const a of set) assert.ok(aliases.has(a), `${q.id}: ${a} is an entry of inventories/100.json`);
      assert.ok(!set.includes(HELD), `${q.id}: the held entry is in no label`);
    }
    const noSource = q.acceptable.length === 1 && q.acceptable[0].length === 0;
    if (noSource && q.kind !== 'none') assert.ok(q.note, `${q.id}: no source in this inventory, so a note says what is missing`);
    if (q.acceptable.length > 1 && q.acceptable.some((s) => s.length === 0)) assert.ok(q.note, `${q.id}: a rule 10 label carries a note`);
  }
  // The control on the absence: the held alias is nowhere in the file's text.
  const text = readFileSync(at('questions/100.json'), 'utf8');
  assert.ok(text.includes('"nyc_record"'), 'the control: the pack nyc_record is named');
  assert.ok(!text.includes(HELD));
});

test('S6 item 13: 100.json names its inventory, its hash is canonical, and build.mjs rebuilds it', () => {
  const f = file();
  const inv = readJson('inventories/100.json');
  assert.deepEqual(f.inventory, { path: 'benchmark/inventories/100.json', id: inv.id, version: inv.version, canonicalSha256: readFileSync(at('inventories/100.json.sha256'), 'utf8').trim() });
  assert.equal(f.inventory.version, '2026-12-10.2');
  assert.equal(f.inventory.canonicalSha256, '46c80c9a71c58559b4f390b5894f20f259155614bcb8d0f3e71345db30017934');
  const recorded = readFileSync(at('questions/100.json.sha256'), 'utf8');
  assert.match(recorded, /^[0-9a-f]{64}\n$/);
  assert.equal(recorded.trim(), sha256Hex(canonicalJson(f)));
  const run = spawnSync(process.execPath, ['benchmark/questions/build.mjs', '--check'], { cwd: REPO, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /\b100\.json, 100\.json\.sha256\b/);
  const readme = readFileSync(at('questions/README.md'), 'utf8');
  assert.ok(readme.includes('\n## The real hundred\n'), 'README.md holds "The real hundred"');
});

test('S6 item 13: 100.json validates against questions/schema.json', () => {
  const f = file();
  const validate = new Ajv({ allErrors: true }).compile(readJson('questions/schema.json'));
  assert.equal(validate(f), true, JSON.stringify(validate.errors?.slice(0, 3)));
});
