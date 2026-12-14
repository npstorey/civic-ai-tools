// S6 round 2 (hub #346; benchmark/preregistration/s6-r2.md, "The records and
// the report"): the round's renderer, benchmark/report/s6-r2-tables.mjs.
//
//   - it fills the two columns S6's renderer leaves unmeasured, Sonnet 5.5
//     and Opus 5.5, in S6's four rows: the first two from each sitting's
//     summary (its `ruled-vs-flat` comparison), the cap of 25 and the read's
//     price from the S6 run's committed summary, which it reads by its
//     SHA-256 and refuses at any other;
//   - a sitting whose summary is not given is marked so, and every number it
//     prints is a value of the summaries it read;
//   - it runs as the sitting's wrapper calls it,
//     `node benchmark/report/s6-r2-tables.mjs <summary.json> --out <file>`,
//     from any directory, and `--check` exits 1 when the file is not what it
//     renders.
//
// Before the renderer exists each test fails at an assertion on its absence.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const RENDERER = new URL('../report/s6-r2-tables.mjs', import.meta.url);
const S6_RENDERER = new URL('../report/s6-tables.mjs', import.meta.url);
const S6_SUMMARY = 'benchmark/runs/2026-12-12/2026-11-05-run-152340/summary.json';
const S6_SUMMARY_SHA256 = '79480a07cce9acc93b9e8dcaa6c88bdffd53377e489090df869b30a7c13d6b8f';
const SONNET = 'anthropic/claude-sonnet-5.5';
const OPUS = 'anthropic/claude-opus-5.5';

const renderer = async () => {
  assert.ok(existsSync(RENDERER), 'benchmark/report/s6-r2-tables.mjs exists');
  return import(RENDERER.href);
};

/** A sitting's summary in the scorer's shape for a run of a round-2 plan:
 *  no reads and no byAnsweringModel (the selections are recorded), one
 *  ruled-vs-flat comparison. */
function sitting(plan, model, short, f) {
  const fr = (n, c, r, oc, or) => ({ n, raw: { correct: c, rate: r }, offered: { correct: oc, rate: or } });
  return {
    runId: `2026-11-05-run-${f.run}`,
    plan: { path: `benchmark/preregistration/plans/${plan}.json`, sha256: f.planSha, id: plan, option: 'A', schema: 'civic-run-plan/3' },
    files: { 'rows.jsonl': f.rowsSha },
    completeRows: f.complete,
    errorRows: f.errors,
    notStarted: f.notStarted,
    expectedRows: 894,
    spentUsd: f.spent,
    stopReason: f.stop,
    groups: [
      { step: `builder+search-100-${short}`, role: 'main', model: `${model}@medium`, rows: 447, complete: f.g1[0], errors: f.g1[1], raw: { firstRequest: f.g1[2] }, offered: { firstRequest: f.g1[3] }, costUsd: f.g1[4] },
      { step: `flat-100-${short}`, role: 'main', model: `${model}@medium`, rows: 447, complete: f.g2[0], errors: f.g2[1], raw: { firstRequest: f.g2[2] }, offered: { firstRequest: f.g2[3] }, costUsd: f.g2[4] },
    ],
    s6: {
      reads: [],
      byAnsweringModel: [],
      comparisons: [{ kind: 'ruled-vs-flat', first: `builder+search-100-${short}`, second: `flat-100-${short}`, model, firstRequest: { first: fr(...f.first), second: fr(...f.second) }, pairedRaw: f.paired }],
    },
  };
}
const SONNET_SUMMARY = sitting('s6-r2-sonnet', SONNET, 'sonnet', {
  run: '101010', planSha: 'a'.repeat(64), rowsSha: 'b'.repeat(64), complete: 880, errors: 14, notStarted: 0, spent: '41.0172', stop: null,
  g1: [440, 7, 0.4614, 0.4891, '6.0412'], g2: [440, 7, 0.0909, 0.1136, '34.976'],
  first: [440, 203, 0.4614, 215, 0.4886], second: [440, 40, 0.0909, 50, 0.1136],
  paired: { pairs: 433, both: 31, onlyFirst: 170, onlySecond: 9, neither: 223, mcnemarP: 0 },
});
const OPUS_SUMMARY = sitting('s6-r2-opus', OPUS, 'opus', {
  run: '202020', planSha: 'c'.repeat(64), rowsSha: 'd'.repeat(64), complete: 620, errors: 0, notStarted: 274, spent: '115.2208', stop: 'cap: the run stopped',
  g1: [447, 0, 0.5213, 0.5481, '12.884'], g2: [173, 0, 0.1272, 0.1445, '102.3368'],
  first: [447, 233, 0.5213, 245, 0.5481], second: [173, 22, 0.1272, 25, 0.1445],
  paired: { pairs: 173, both: 15, onlyFirst: 71, onlySecond: 7, neither: 80, mcnemarP: 0.000041 },
});

/** Every number a value of `x` holds, as text. */
const numbersOf = (x) => (typeof x === 'number' ? [String(x)] : typeof x === 'string' ? (/^\d+(\.\d+)?$/.test(x) ? [x] : []) : x && typeof x === 'object' ? Object.values(x).flatMap(numbersOf) : []);
/** The decision table's rows, header first, split into cells. */
function decisionRows(text) {
  const decision = text.slice(text.indexOf('## 1.'), text.indexOf('## 2.'));
  return decision
    .split('\n')
    .filter((l) => l.startsWith('| ') && !l.startsWith('| ---'))
    .map((l) => l.slice(2, -2).split(' | '));
}

test("S6 round 2: the renderer fills Sonnet 5.5's and Opus 5.5's columns in S6's four rows", async () => {
  const r = await renderer();
  const s6 = await import(S6_RENDERER.href);
  assert.deepEqual(r.DECISION_ROWS, s6.DECISION_ROWS, "S6's four rows, word for word");
  assert.deepEqual(r.COLUMNS.map((c) => [c.name, c.plan, c.model]), [['Sonnet 5.5', 's6-r2-sonnet', SONNET], ['Opus 5.5', 's6-r2-opus', OPUS]]);
  assert.equal(r.S6_SUMMARY.path, S6_SUMMARY);
  assert.equal(r.S6_SUMMARY.sha256, S6_SUMMARY_SHA256);
  const s6Summary = r.readS6Summary();
  const text = r.renderS6R2Tables([SONNET_SUMMARY, OPUS_SUMMARY], s6Summary);
  const rows = decisionRows(text);
  assert.equal(rows.length, 5, 'a header and four rows');
  assert.deepEqual(rows[0], ['', 'Sonnet 5.5', 'Opus 5.5']);
  assert.deepEqual(rows.slice(1).map((c) => c[0]), s6.DECISION_ROWS);
  for (const c of rows.slice(1)) assert.equal(c.length, 3, 'the row name and two columns');
  // The first two rows: each sitting's ruled-vs-flat comparison, both golds.
  assert.equal(rows[1][1], '0.4614; 0.4886 (`builder+search-100-sonnet`)');
  assert.equal(rows[1][2], '0.5213; 0.5481 (`builder+search-100-opus`)');
  assert.equal(rows[2][1], '0.0909; 0.1136');
  assert.equal(rows[2][2], '0.1272; 0.1445');
  // The last two: the S6 run's read of the recorded selections.
  const read = s6Summary.s6.reads.find((x) => x.step === 'builder-100-reads-haiku');
  assert.ok(read, "the S6 run's summary holds the read step");
  for (const col of [1, 2]) {
    assert.equal(rows[3][col], `${read.atCap.count} of ${read.reads}; ${read.cutBeyondCap.count}; ${read.selectionSize.largest}`);
    assert.equal(rows[4][col], `${read.price.perQuestionUsd} (\`builder-100-reads-haiku\`)`);
  }
  assert.equal(rows[3][1], '0 of 149; 0; 23', "the S6 run's figures");
  assert.equal(rows[4][1], '0.002035 (`builder-100-reads-haiku`)');
  // Each sitting's comparison, with its pairs and McNemar p, and each step.
  assert.ok(text.includes('| ruled-vs-flat | `builder+search-100-sonnet` | `flat-100-sonnet` | `anthropic/claude-sonnet-5.5` | 0.4614; 0.0909 | 0.4886; 0.1136 | 433 | 31 | 170 | 9 | 223 | 0 |'));
  assert.ok(text.includes('| ruled-vs-flat | `builder+search-100-opus` | `flat-100-opus` | `anthropic/claude-opus-5.5` | 0.5213; 0.1272 | 0.5481; 0.1445 | 173 | 15 | 71 | 7 | 80 | 0.000041 |'));
  assert.ok(text.includes('| `flat-100-opus` | main | `anthropic/claude-opus-5.5@medium` | 447 | 173 | 0 | 0.1272 | 0.1445 | 102.3368 |'));
  assert.ok(text.includes('stop `cap: the run stopped`'), "the Opus 5.5 sitting's stop");
  // No arithmetic: every number printed (outside code spans) is a value of a summary read.
  const values = new Set([SONNET_SUMMARY, OPUS_SUMMARY, s6Summary].flatMap(numbersOf));
  const printed = text.replace(/`[^`]*`/g, '').replace(/^#.*$/gm, '').match(/\b\d+(?:\.\d+)?\b/g) ?? [];
  assert.ok(printed.length > 20, 'the control: numbers are printed');
  // Labels, not figures: section numbers, the cap, the models' versions and the inventory's size.
  const labels = new Set(['1', '2', '3', '4', '25', '5.5', '100']);
  for (const n of printed) assert.ok(values.has(n) || labels.has(n), `${n} is a value of a summary`);
});

test('S6 round 2: a sitting not given is marked so; the renderer refuses what is not a round-2 sitting', async () => {
  const r = await renderer();
  const s6Summary = r.readS6Summary();
  const rows = decisionRows(r.renderS6R2Tables([SONNET_SUMMARY], s6Summary));
  for (const c of rows.slice(1)) {
    assert.notEqual(c[1], r.NOT_GIVEN);
    assert.equal(c[2], r.NOT_GIVEN, "Opus 5.5's column, with no summary of its sitting");
  }
  assert.equal(decisionRows(r.renderS6R2Tables([OPUS_SUMMARY], s6Summary))[1][1], r.NOT_GIVEN);
  assert.throws(() => r.renderS6R2Tables([{ ...SONNET_SUMMARY, s6: undefined }], s6Summary), /no s6 section/);
  assert.throws(() => r.renderS6R2Tables([{ ...SONNET_SUMMARY, plan: { ...SONNET_SUMMARY.plan, id: 's6' } }], s6Summary), /not a plan of this round/);
  assert.throws(() => r.renderS6R2Tables([SONNET_SUMMARY, SONNET_SUMMARY], s6Summary), /twice/);
  assert.throws(() => r.renderS6R2Tables([], s6Summary), /one or two/);
  // The S6 run's summary is read by its SHA-256: a changed byte is refused.
  const dir = mkdtempSync(join(tmpdir(), 's6-r2-tables-'));
  try {
    const changed = join(dir, 'summary.json');
    writeFileSync(changed, `${readFileSync(join(REPO, S6_SUMMARY), 'utf8')} `);
    assert.throws(() => r.readS6Summary(changed), /SHA-256/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("S6 round 2: the renderer runs as the wrapper calls it, from any directory, and --check finds a changed file", async () => {
  const r = await renderer();
  const dir = mkdtempSync(join(tmpdir(), 's6-r2-tables-'));
  try {
    const summary = join(dir, 'summary.json');
    const out = join(dir, 'tables.out.md');
    writeFileSync(summary, JSON.stringify(SONNET_SUMMARY));
    const node = (cwd, ...args) => spawnSync(process.execPath, [fileURLToPath(RENDERER), ...args], { cwd, encoding: 'utf8', env: { PATH: process.env.PATH } });
    for (const cwd of [REPO, dir]) {
      rmSync(out, { force: true });
      const w = node(cwd, summary, '--out', out);
      assert.equal(w.status, 0, `exit 0 from ${cwd}\n${w.stderr}`);
      assert.equal(readFileSync(out, 'utf8'), r.renderS6R2Tables([SONNET_SUMMARY], r.readS6Summary()), 'the file is what the function renders');
    }
    assert.equal(node(REPO, summary, '--out', out, '--check').status, 0, '--check: rendered byte for byte');
    writeFileSync(out, `${readFileSync(out, 'utf8')}\n`);
    assert.equal(node(REPO, summary, '--out', out, '--check').status, 1, '--check: a changed file exits 1');
    assert.equal(node(REPO).status, 2, 'no summary: a usage error');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
