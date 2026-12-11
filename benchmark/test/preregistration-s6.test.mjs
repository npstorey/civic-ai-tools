// S6 (hub #346), runner item 14: benchmark/preregistration/s6.md, as S3-C's
// preregistration has its test (preregistration-s3c.test.mjs).
//
//   - "The texts, one place each": the builder's system prompt, its tool and
//     its output rule, quoted once, word for word, are the runner's;
//   - "The plan file": benchmark/runner/plans/s6.json holds each field the
//     file states, its two quoted steps byte for byte as JSON, its steps in
//     "The rows"' order with "The rows"' row counts, and its probe object's
//     members;
//   - "The per-configuration hashes": each configuration's routing
//     configuration and hash are the runner's, the first request's harness
//     definition is the same in every configuration and is bound again at the
//     run's commit, and no placeholder is left but the calibrated bound's;
//   - "Inputs": the question file's canonicalJson SHA-256 is its `.sha256`;
//     "The one move": tree 2's inputs' hash and its file count are this
//     tree's.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { canonicalJson, sha256Hex } from '@typedstandards/civic-typed-router';
import { load } from './load.mjs';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const read = (rel) => readFileSync(join(REPO, rel), 'utf8');
const PREREG = 'benchmark/preregistration/s6.md';
const prereg = () => {
  assert.ok(existsSync(join(REPO, PREREG)), `${PREREG} exists`);
  return read(PREREG);
};
const plan = () => JSON.parse(read('benchmark/runner/plans/s6.json'));
/** The text of a section, from its heading to the next of the same level. */
function section(text, heading) {
  const level = heading.match(/^#+/)[0];
  const at = text.indexOf(`\n${heading}\n`);
  assert.ok(at >= 0, `the section ${heading}`);
  const next = text.slice(at + heading.length + 2).search(new RegExp(`\\n${level} `));
  return next < 0 ? text.slice(at) : text.slice(at, at + heading.length + 2 + next);
}
/** The one backticked JSON after `label` in `text`, parsed. */
function quotedJson(text, label) {
  const at = text.indexOf(label);
  assert.ok(at >= 0, `the text names ${label}`);
  const m = /`(\{[^`]*\})`/.exec(text.slice(at));
  assert.ok(m, `a quoted object after ${label}`);
  return JSON.parse(m[1]);
}

test("S6 item 14: the builder's texts, quoted once, word for word, are the runner's", async () => {
  const text = section(prereg(), '## The texts, one place each');
  const t = await load('runner/texts.mjs');
  for (const quoted of [t.BUILDER_SYSTEM, t.BUILDER_OUTPUT_RULE]) assert.equal(text.split(`\n> ${quoted}\n`).length - 1, 1, `quoted once: ${quoted.slice(0, 50)}`);
  assert.equal(text.split(`\`\`\`json\n${JSON.stringify(t.SELECT_SOURCES_TOOL, null, 2)}\n\`\`\``).length - 1, 1, 'select_sources, once');
  for (const name of ['BUILDER_SYSTEM', 'SELECT_SOURCES_TOOL', 'BUILDER_OUTPUT_RULE']) assert.ok(text.includes(`(\`${name}\`)`), name);
});

test('S6 item 14: the plan is "The plan file"', () => {
  const text = prereg();
  const pf = section(text, '### The plan file');
  const p = plan();
  assert.ok(pf.includes('`benchmark/runner/plans/s6.json`'));
  // The schema: the next number, since the phase adds fields the runner reads.
  assert.ok(/`schema`: `"civic-run-plan\/2"`, S3-C's, if the phase adds no field the runner must read; the next number if it\s+does\./.test(pf));
  assert.equal(p.schema, 'civic-run-plan/3');
  assert.ok(pf.includes('`id`: `"s6"`') && p.id === 's6');
  assert.ok(pf.includes('`today`: `"2026-11-05"`') && p.today === '2026-11-05');
  assert.deepEqual(quotedJson(pf, '`models`:'), p.models);
  assert.ok(pf.includes('`capLimitUsd`: `48`') && p.capLimitUsd === 48);
  assert.ok(pf.includes('`startRule`: `"cap"`') && p.startRule === 'cap');
  assert.deepEqual(quotedJson(pf, '`options`:'), p.options);
  assert.deepEqual(quotedJson(pf, 'A read step is'), p.steps[0]);
  assert.deepEqual(quotedJson(pf, 'S1\'s field `selectionFrom`, as'), p.steps.find((s) => s.id === 'builder+search-100-mimo-by-haiku'));
  const probe = quotedJson(pf.replace('"steps": [...]', '"steps": []'), '`probe`:');
  assert.deepEqual({ ...probe, steps: undefined }, { ...p.probe, steps: undefined });
  for (const s of p.probe.steps) assert.ok(s.id.startsWith('probe-'), s.id);
  // "The rows": the steps in order, each with its row count.
  const rows = section(text, '## The run')
    .split('\n')
    .map((l) => /^\| `([^`]+)` \| `([^`]+)`.*\| ([\d,]+) \|$/.exec(l))
    .filter(Boolean)
    .map((m) => [m[1], m[2], Number(m[3].replace(/,/g, ''))]);
  const count = (s) => (s.role === 'builder' ? 149 : 149 * s.repeats * s.models.length);
  assert.deepEqual(rows, p.steps.map((s) => [s.id, s.config, count(s)]));
});

test("S6 item 14: the question file's hash and tree 2's inputs' hash, as the file binds them, are this tree's", async () => {
  const text = prereg();
  const recorded = read('benchmark/questions/100.json.sha256').trim();
  assert.ok(text.includes(`| \`benchmark/questions/100.json\` | \`${recorded}\` |`), `"Inputs" names the question file's hash, ${recorded}`);
  const { inputHash } = await load('runner/input-hash.mjs');
  const h = inputHash(REPO);
  const row = section(text, '## The hash and the tag').split('\n').find((l) => l.startsWith('| **tree 2, the named commit** |'));
  assert.ok(row, "the tree-2 row of \"The one move\"");
  assert.ok(row.endsWith(`| \`${h.hash}\`, over ${h.files.length} files |`), `tree 2's inputs' hash, ${h.hash}, over ${h.files.length} files`);
});

test('S6 item 14: the per-configuration hashes and the first request’s harness definition are the runner’s', async () => {
  const text = prereg();
  const hashes = section(text, '## The per-configuration hashes');
  const { createSession } = await load('runner/session.mjs');
  const router = JSON.parse(read('packages/civic-typed-router/package.json'));
  const p = plan();
  const inventory = JSON.parse(read('benchmark/inventories/100.json'));
  let first = null;
  for (const config of [...new Set(p.steps.map((s) => s.config))]) {
    const h = (await createSession({ inventory, configName: config, today: p.today, routerPackage: router, inventoryHash: sha256Hex(canonicalJson(inventory)) })).hashes();
    const row = hashes.split('\n').find((l) => l.startsWith(`| \`${config}\` |`));
    assert.ok(row, config);
    assert.ok(row.includes(`\`${canonicalJson(h.routingConfiguration)}\``), `${config}: its routing configuration`);
    assert.ok(row.includes(`\`${h.routingConfigurationHash}\``), `${config}: ${h.routingConfigurationHash}`);
    first ??= h.firstRequestDefinitionHash;
    assert.equal(h.firstRequestDefinitionHash, first, 'the same first-request definition in every configuration');
  }
  // The first request's harness definition reads the router's version, which
  // is outside the inputs' hash: the file states it at the tree it was
  // measured at and that the run's commit binds it again; the run's meta.json
  // records the run's.
  assert.ok(/the hash is `[0-9a-f]{64}`; it is bound again at the run's\s+commit/.test(hashes), "the first request's definition is bound again at the run's commit");
  // One placeholder is left: the calibrated bound's, which the sitting's dry run fills.
  const left = text.split('\n').filter((l) => l.includes('[placeholder]'));
  assert.equal(left.length, 1, left.join('\n'));
  assert.ok(text.includes('The figures are a **[placeholder]**\n  until the dry run prints them.'), "the calibrated bound's placeholder");
});
