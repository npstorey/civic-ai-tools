// S6 round 2 (hub #346): benchmark/preregistration/s6-r2.md and the two plan
// files it binds, benchmark/preregistration/plans/s6-r2-sonnet.json and
// s6-r2-opus.json. The round changes no hashed file, so this test holds what
// the preregistration states against what is committed:
//
//   - "The plans": each plan's SHA-256, as the file states it, is the
//     committed file's; each `capLimitUsd` and probe `capUsd` is the one "The
//     cap" states; the ruled-shape step the file quotes is Sonnet 5.5's plan's;
//   - "The selections": every `selectionsFrom` of both plans names the rows
//     file and step the file states, and its `sha256` is the committed rows
//     file's SHA-256;
//   - "The dry runs": each plan's run dry run and probe dry run exits 1, and
//     its roster problems are exactly the one line for the sitting's model;
//     the run's dry run prints its `the cap gates` line once and the probe's
//     prints none (benchmark/runner/run.mjs: the line is printed when the run
//     is not a probe);
//   - "The hash": the inputs' hash is S6's, `8e72116c…`, over 48 files, as the
//     file states it, and neither plan nor the round's renderer is a covered
//     file.
//
// Before the files are committed each test fails at an assertion on their
// absence.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from './load.mjs';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const NO_NETWORK = fileURLToPath(new URL('./fixtures/no-network.mjs', import.meta.url));
const PREREG = 'benchmark/preregistration/s6-r2.md';
const ROWS = 'benchmark/runs/2026-12-12/2026-11-05-run-152340/rows.jsonl';
const SELECTIONS_STEP = 'builder-100-reads-haiku';
const INPUTS_HASH = '8e72116c2594181b2a1b92b0df81ea0db2b2082b56bd2bcef856d82f9f2a59ef';
const OPEN_WEIGHT = 'z-ai/glm-5.3-flash';

/** Each sitting's plan, model and caps, as "The plans" and "The cap" state them. */
const SITTINGS = [
  { sitting: 'first', plan: 'benchmark/preregistration/plans/s6-r2-sonnet.json', id: 's6-r2-sonnet', slug: 'anthropic/claude-sonnet-5.5', capLimitUsd: 72, probeCapUsd: 3 },
  { sitting: 'second', plan: 'benchmark/preregistration/plans/s6-r2-opus.json', id: 's6-r2-opus', slug: 'anthropic/claude-opus-5.5', capLimitUsd: 144, probeCapUsd: 6 },
];

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const read = (rel) => readFileSync(join(REPO, rel), 'utf8');
const exists = (rel) => {
  assert.ok(existsSync(join(REPO, rel)), `${rel} exists`);
  return rel;
};
const prereg = () => read(exists(PREREG));
const planOf = (s) => JSON.parse(read(exists(s.plan)));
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
/** Every step of a plan, the probe's included. */
const allSteps = (p) => [...p.steps, ...p.probe.steps];

test('S6 round 2: each plan is the SHA-256 "The plans" states, with the caps "The cap" states', () => {
  const text = prereg();
  const plans = section(text, '## The plans');
  const stated = plans
    .split('\n')
    .map((l) => /^\| (first|second) \| `([^`]+)` \| `([0-9a-f]{64})` \|$/.exec(l))
    .filter(Boolean)
    .map((m) => ({ sitting: m[1], plan: m[2], sha256: m[3] }));
  assert.deepEqual(stated.map((r) => [r.sitting, r.plan]), SITTINGS.map((s) => [s.sitting, s.plan]), 'one row per sitting, in order');
  for (const r of stated) assert.equal(sha256(readFileSync(join(REPO, exists(r.plan)))), r.sha256, `${r.plan}: the SHA-256 the file states`);
  for (const s of SITTINGS) {
    const p = planOf(s);
    assert.equal(p.schema, 'civic-run-plan/3');
    assert.equal(p.id, s.id);
    assert.equal(p.capLimitUsd, s.capLimitUsd, `${s.id}: capLimitUsd`);
    assert.equal(p.probe.capUsd, s.probeCapUsd, `${s.id}: the probe's capUsd`);
    assert.equal(p.startRule, 'cap');
    assert.deepEqual(p.steps.map((x) => x.config), ['builder+search-100', 'flat-100'], `${s.id}: the ruled shape, then the list shown whole`);
    for (const x of allSteps(p)) assert.deepEqual(x.models, [`${s.slug}@medium`], `${s.id} ${x.id}: the sitting's model at @medium`);
  }
  assert.ok(plans.includes('`capLimitUsd`: `72` and `144`'), '"The plans" states both limits');
  assert.deepEqual(quotedJson(plans, 'The ruled-shape step is, in Sonnet 5.5\'s plan,'), planOf(SITTINGS[0]).steps[0], 'the quoted step is the plan\'s');
});

test('S6 round 2: every selectionsFrom names the committed rows file by its SHA-256, as "The selections" states it', () => {
  const text = prereg();
  const rowsSha = sha256(readFileSync(join(REPO, ROWS)));
  const selections = section(text, '## The selections');
  assert.ok(selections.includes(`| The file | \`${ROWS}\` |`), '"The selections" names the rows file');
  assert.ok(selections.includes(`| Its SHA-256 | \`${rowsSha}\` |`), `"The selections" states the committed rows' SHA-256, ${rowsSha}`);
  assert.ok(selections.includes(`| The step | \`${SELECTIONS_STEP}\` |`), '"The selections" names the step');
  for (const s of SITTINGS) {
    const p = planOf(s);
    const reading = allSteps(p).filter((x) => x.selectionsFrom);
    assert.deepEqual(reading.map((x) => x.id), [p.steps[0].id, p.probe.steps[0].id], `${s.id}: the ruled shape and its probe step read the selections`);
    for (const x of allSteps(p)) assert.ok(!('selectionFrom' in x), `${s.id} ${x.id}: no selectionFrom`);
    for (const x of reading) assert.deepEqual(x.selectionsFrom, { rows: ROWS, sha256: rowsSha, step: SELECTIONS_STEP }, `${s.id} ${x.id}: selectionsFrom`);
  }
});

/** A dry run of a plan, under the no-network preload, with PATH alone. */
function dry(plan, extra) {
  const r = spawnSync(process.execPath, ['--import', NO_NETWORK, 'benchmark/runner/run.mjs', '--dry-run', '--plan', plan, '--open-weight', OPEN_WEIGHT, ...extra], { cwd: REPO, encoding: 'utf8', env: { PATH: process.env.PATH } });
  return { status: r.status, lines: r.stdout.split('\n'), stderr: r.stderr };
}
/** The roster problems a dry run prints: the lines after `roster problems:`. */
function rosterProblems(lines) {
  const at = lines.indexOf('roster problems:');
  if (at < 0) return [];
  const out = [];
  for (const l of lines.slice(at + 1)) {
    if (!l.startsWith('  - ')) break;
    out.push(l);
  }
  return out;
}

for (const s of SITTINGS) {
  test(`S6 round 2: ${s.id}'s dry runs exit 1 on its one roster line; the run's prints its cap line and the probe's none`, () => {
    exists(s.plan);
    const rosterLine = `  - ${s.slug}: its endpoints list was not read`;
    const capLine = `the cap gates: --cap ${s.capLimitUsd} (the bound is recorded and does not gate)`;
    assert.ok(section(prereg(), '## The dry runs').includes(`\n${rosterLine}\n`), `"The dry runs" quotes ${rosterLine.trim()}`);
    const runs = {
      run: dry(s.plan, ['--concurrency', '2']),
      probe: dry(s.plan, ['--probe', '--concurrency', '1', '--cap', String(s.probeCapUsd)]),
    };
    for (const [kind, r] of Object.entries(runs)) {
      assert.equal(r.status, 1, `${s.id} ${kind}: the dry run exits 1\n${r.stderr}`);
      assert.deepEqual(rosterProblems(r.lines), [rosterLine], `${s.id} ${kind}: exactly its roster line`);
      assert.deepEqual(r.lines.filter((l) => l.startsWith('  - ')), [rosterLine], `${s.id} ${kind}: no other line of that form`);
      assert.ok(r.lines.includes('DRY RUN: no network call was made; nothing was written.'), `${s.id} ${kind}: no network call`);
    }
    assert.equal(runs.run.lines.filter((l) => l === capLine).length, 1, `${s.id} run: "${capLine}", once`);
    assert.deepEqual(runs.run.lines.filter((l) => l.startsWith('the cap gates')), [capLine], `${s.id} run: no other cap line`);
    assert.deepEqual(runs.probe.lines.filter((l) => l.includes('the cap gates')), [], `${s.id} probe: no cap line`);
  });
}

test("S6 round 2: the inputs' hash is S6's, as \"The hash\" states it, and covers neither plan nor the renderer", async () => {
  const text = section(prereg(), '## The hash');
  const { inputHash } = await load('runner/input-hash.mjs');
  const h = inputHash(REPO);
  assert.equal(h.hash, INPUTS_HASH, "the inputs' hash is S6's");
  assert.equal(h.files.length, 48);
  assert.ok(text.includes(`\`${h.hash}\`\nover ${h.files.length} files`), `"The hash" states ${h.hash} over ${h.files.length} files`);
  const covered = new Set(h.files.map((f) => f.path));
  for (const rel of [...SITTINGS.map((s) => s.plan), 'benchmark/report/s6-r2-tables.mjs']) {
    exists(rel);
    assert.ok(!covered.has(rel), `${rel} is outside the inputs' hash`);
  }
});
