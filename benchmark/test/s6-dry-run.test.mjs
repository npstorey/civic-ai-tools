// S6 (benchmark/preregistration/s6.md, "The cap" and "The runner work"),
// runner items 6, 12 and 17: the two dry runs the sitting's two checks read,
// read here as the wrapper reads them, with no network.
//
//   - item 6: the probe's dry run (`--probe --dry-run --concurrency 2`) builds
//     the probe's own steps, each with its role, models and selectionFrom,
//     and prints a per-step line for each and the in-flight line at 2;
//   - item 12: the lines the wrapper reads print at cents and parse: the
//     per-step lines, the totals line and the in-flight line. The probe's
//     check (its ceilings before its largest step plus its line at 2) is
//     under $2, and the run's least <CAP> (its floor plus its line at 6 plus
//     the probe's $2) is at most $50. The largest step is the last whose
//     largest row is the in-flight line's;
//   - item 17: the run's dry run prints the start rule's line, `the cap
//     gates: --cap 48`, with a calibration and without one; the probe's does
//     not.
//
// Before the plan exists each fails at an assertion on its absence.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const NO_NETWORK = fileURLToPath(new URL('./fixtures/no-network.mjs', import.meta.url));
const PLAN = 'benchmark/runner/plans/s6.json';
const CAP_LINE = 'the cap gates: --cap 48 (the bound is recorded and does not gate)';

function dry(extra) {
  assert.ok(existsSync(join(REPO, PLAN)), `${PLAN} exists`);
  const r = spawnSync(process.execPath, ['--import', NO_NETWORK, 'benchmark/runner/run.mjs', '--dry-run', '--plan', PLAN, ...extra], { cwd: REPO, encoding: 'utf8', env: { PATH: process.env.PATH } });
  assert.equal(r.status, 0, `the dry run exits 0\n${r.stderr}`);
  return r.stdout;
}

const CENTS = String.raw`\$(\d+\.\d{2})`;
const STEP_LINE = new RegExp(String.raw`^  (\S+)\s+(\S+)\s+rows\s+(\d+)\s+calls ≤\s+(\d+)\s+floor\s+${CENTS}\s+ceiling\s+${CENTS}\s+reserved\s+${CENTS}\s+largest row ${CENTS}$`);
const TOTAL_LINE = new RegExp(String.raw`^  total: calls ≤ (\d+); floor ${CENTS}; ceiling ${CENTS}; hard ceiling ${CENTS}$`);
const INFLIGHT_LINE = new RegExp(String.raw`^  the largest single row's reservation: ${CENTS}; at concurrency (\d+), at most ${CENTS} is held in flight beyond the spend$`);

/** The lines the wrapper reads, parsed as printed. */
function wrapperRead(out) {
  const lines = out.split('\n');
  const steps = lines.map((l) => STEP_LINE.exec(l)).filter(Boolean).map((m) => ({ step: m[1], model: m[2], rows: Number(m[3]), floor: Number(m[5]), ceiling: Number(m[6]), reserved: Number(m[7]), largestRow: Number(m[8]) }));
  const t = lines.map((l) => TOTAL_LINE.exec(l)).find(Boolean);
  const f = lines.map((l) => INFLIGHT_LINE.exec(l)).find(Boolean);
  assert.ok(steps.length, 'per-step lines print');
  assert.ok(t, 'the totals line prints');
  assert.ok(f, 'the in-flight line prints');
  const inflight = { largestRow: Number(f[1]), concurrency: Number(f[2]), line: Number(f[3]) };
  // The largest step: the last step line whose largest row is the in-flight
  // line's; the ceilings of every line before it.
  const lastIndex = steps.map((s) => s.largestRow).lastIndexOf(inflight.largestRow);
  assert.ok(lastIndex >= 0, "some step prints the in-flight line's largest row");
  const largestStep = steps[lastIndex].step;
  const firstOfLargest = steps.findIndex((s) => s.step === largestStep);
  const ceilingBefore = steps.slice(0, firstOfLargest).reduce((s, x) => s + x.ceiling, 0);
  return { steps, total: { floor: Number(t[2]), ceiling: Number(t[3]), hard: Number(t[4]) }, inflight, largestStep, ceilingBefore, capLine: lines.includes(CAP_LINE) };
}

test("S6 items 6 and 12: the probe's dry run at concurrency 2 prints each probe step and the lines its check reads", () => {
  const out = dry(['--probe', '--concurrency', '2']);
  for (const id of ['probe-builder-100-reads-haiku', 'probe-builder-100-reads-mimo', 'probe-flat-100', 'probe-builder+search-100', 'probe-builder+search-100-mimo']) {
    assert.ok(out.includes(`  ${id}`), `the header names ${id}`);
  }
  assert.match(out, /probe-builder\+search-100 .*role main; models anthropic\/claude-haiku-5\.5, z-ai\/glm-5\.3-flash; selectionFrom probe-builder-100-reads-haiku \(selecting model anthropic\/claude-haiku-5\.5\)/);
  assert.match(out, /probe-builder-100-reads-mimo .*role builder; models xiaomi\/mimo-v2\.6-flash/);
  const w = wrapperRead(out);
  // 2 + 2 reads, 6 flat rows and 6 ruled rows, by step and model.
  assert.deepEqual(w.steps.map((s) => [s.step, s.model, s.rows]), [
    ['probe-builder-100-reads-haiku', 'anthropic/claude-haiku-5.5', 2],
    ['probe-builder-100-reads-mimo', 'xiaomi/mimo-v2.6-flash', 2],
    ['probe-flat-100', 'anthropic/claude-haiku-5.5', 2],
    ['probe-flat-100', 'z-ai/glm-5.3-flash', 2],
    ['probe-flat-100', 'xiaomi/mimo-v2.6-flash', 2],
    ['probe-builder+search-100', 'anthropic/claude-haiku-5.5', 2],
    ['probe-builder+search-100', 'z-ai/glm-5.3-flash', 2],
    ['probe-builder+search-100-mimo', 'xiaomi/mimo-v2.6-flash', 2],
  ]);
  assert.equal(w.inflight.concurrency, 2);
  assert.equal(w.largestStep, 'probe-builder+search-100', "the ruled shape's step on Haiku 5.5 holds the largest row");
  assert.ok(w.ceilingBefore + w.inflight.line < 2, `the probe's check: $${w.ceilingBefore.toFixed(2)} + $${w.inflight.line.toFixed(2)} is under $2`);
  assert.equal(w.capLine, false, "the probe's dry run prints no start rule's line");
});

test("S6 items 12 and 17: the run's dry run prints its lines at cents and the start rule's line", () => {
  const w = wrapperRead(dry([]));
  assert.equal(w.steps.length, 12, 'one line per step and model');
  assert.equal(w.steps.reduce((s, x) => s + x.rows, 0), 4768);
  assert.equal(w.inflight.concurrency, 6);
  // The totals line's floor is the per-step floors summed (each printed at cents).
  assert.ok(Math.abs(w.total.floor - w.steps.reduce((s, x) => s + x.floor, 0)) <= 0.005 * w.steps.length, 'the totals floor is the per-step floors summed');
  const leastCap = w.total.floor + w.inflight.line + 2;
  assert.ok(leastCap <= 50, `the run's least <CAP>, $${leastCap.toFixed(2)}, is at most $50`);
  assert.equal(w.capLine, true, `the dry run prints "${CAP_LINE}"`);
});

test("S6 item 17: the calibrated dry run prints the start rule's line too", () => {
  const dir = mkdtempSync(join(tmpdir(), 's6-cal-'));
  try {
    const cal = join(dir, 'calibration.json');
    const m = (charsPerToken, largestCompletion) => ({ charsPerToken, largestCompletion, completionAllowance: Math.min(2 * largestCompletion, 4000) });
    writeFileSync(cal, JSON.stringify({ schema: 'civic-calibration/4', models: { 'anthropic/claude-haiku-5.5': m(1.9523, 1308), 'z-ai/glm-5.3-flash': m(3.2885, 4000), 'xiaomi/mimo-v2.6-flash': m(3.3471, 4000) } }));
    const out = dry(['--open-weight', 'z-ai/glm-5.3-flash', '--calibration', cal]);
    assert.match(out, /the calibrated bound \(benchmark\/preregistration\/s6\.md, "The calibration"\):/);
    assert.equal(out.split('\n').filter((l) => l === CAP_LINE).length, 1, 'the line prints once');
    assert.ok(wrapperRead(out).inflight.concurrency === 6);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
