#!/usr/bin/env node
// The S6 report's tables (hub #346; benchmark/preregistration/s6.md, "The
// records the run writes" and runner item 15), rendered from the round's run
// summary so no figure in benchmark/reports/s6.md is typed. A sibling of
// S1's `tables.mjs` and S3-C's `round-tables.mjs`, neither edited.
//
// Usage: node benchmark/report/s6-tables.mjs <summary.json> [--out <file>] [--check]
//
//   Writes the tables to --out (default: `tables.out.md` beside the summary).
//   With --check, writes nothing and exits 1 when that file is not what this
//   script renders.
//
// WHAT IT READS: only the run's `summary.json`, the scorer's output for a run
// of the S6 plan (mode `evaluations`, with the section `s6`,
// benchmark/scoring/s6.mjs). Never `rows.jsonl`, `meta.json` or any other
// file.
//
// WHAT IT PRINTS: every number is a value of the summary, printed as the
// summary holds it; the script does no arithmetic on a figure. Identifiers
// (a step, a model, a run id) are in code spans.
//
//   1. The decision table: one row for each thing the anchor's A3 names
//      (whether the ruled rule holds on real entries, how the list shown
//      whole does, the cap of 25, the fast model's read priced at a hundred)
//      and one column each for Haiku 5.5, GLM-5.3-Flash, MiMo-V2.6-Flash over
//      its own selections, MiMo-V2.6-Flash over Haiku 5.5's, Sonnet 5.5 and
//      Opus 5.5, the last two marked unmeasured: no request is sent to either.
//   2. The comparisons, paired by step id (`s6.comparisons`).
//   3. The reads (`s6.reads`).
//   4. Every step and model (`groups`).
//
// Not under benchmark/runner/ or benchmark/scoring/, so it is outside the
// inputs' hash (benchmark/preregistration/s6.md, "One move means one").

import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HAIKU = 'anthropic/claude-haiku-5.5';
const GLM = 'z-ai/glm-5.3-flash';
const MIMO = 'xiaomi/mimo-v2.6-flash';
export const UNMEASURED = 'unmeasured: no request was sent';

/** The decision table's columns: a name and, for a measured column, the
 *  answering model and its selecting model. */
export const DECISION_COLUMNS = Object.freeze([
  { name: 'Haiku 5.5', model: HAIKU, selectingModel: HAIKU },
  { name: 'GLM-5.3-Flash', model: GLM, selectingModel: HAIKU },
  { name: 'MiMo-V2.6-Flash, its own selections', model: MIMO, selectingModel: MIMO },
  { name: "MiMo-V2.6-Flash, Haiku 5.5's selections", model: MIMO, selectingModel: HAIKU },
  { name: 'Sonnet 5.5', model: null },
  { name: 'Opus 5.5', model: null },
]);

/** The decision table's rows. */
export const DECISION_ROWS = Object.freeze([
  'Whether the ruled rule holds on real entries: the ruled shape, first-request accuracy (raw; offered)',
  'How the list shown whole does: `flat-100`, first-request accuracy (raw; offered)',
  'The cap of 25: reads at the cap; reads cut beyond it; the largest selection',
  "The fast model's read priced at a hundred: the selecting model's read, per question (USD)",
]);

const code = (s) => `\`${s}\``;
const v = (x) => (x === null || x === undefined ? 'n/a' : String(x));
const row = (cells) => `| ${cells.join(' | ')} |`;
const table = (head, rows) => [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n');

/** The tables, from a parsed summary. */
export function renderS6Tables(summary) {
  const s6 = summary.s6;
  if (!s6) throw new Error('the summary has no s6 section: it is not a run of the S6 plan');
  const ruledFor = (c) => s6.byAnsweringModel.find((b) => b.model === c.model && b.selectingModel === c.selectingModel && s6.comparisons.some((x) => x.kind === 'ruled-vs-flat' && x.first === b.step && x.model === c.model));
  const cell = (c, i) => {
    if (!c.model) return UNMEASURED;
    const b = ruledFor(c);
    if (!b) return 'n/a';
    const cmp = s6.comparisons.find((x) => x.kind === 'ruled-vs-flat' && x.first === b.step && x.model === c.model);
    if (i === 0) return `${v(cmp.firstRequest.first.raw.rate)}; ${v(cmp.firstRequest.first.offered.rate)} (${code(b.step)})`;
    if (i === 1) return `${v(cmp.firstRequest.second.raw.rate)}; ${v(cmp.firstRequest.second.offered.rate)}`;
    if (i === 2) return `${v(b.atCap.count)} of ${v(b.reads)}; ${v(b.cutBeyondCap.count)}; ${v(b.selectionSize.largest)}`;
    return `${v(b.readPerQuestionUsd)} (${code(b.readStep)})`;
  };
  const decision = table(['', ...DECISION_COLUMNS.map((c) => c.name)], DECISION_ROWS.map((name, i) => [name, ...DECISION_COLUMNS.map((c) => cell(c, i))]));
  const comparisons = table(
    ['Comparison', 'First step', 'Second step', 'Model', 'Raw (first; second)', 'Offered (first; second)', 'Pairs', 'Both', 'First only', 'Second only', 'Neither', 'McNemar p'],
    s6.comparisons.map((c) => [c.kind, code(c.first), code(c.second), code(c.model), `${v(c.firstRequest.first.raw.rate)}; ${v(c.firstRequest.second.raw.rate)}`, `${v(c.firstRequest.first.offered.rate)}; ${v(c.firstRequest.second.offered.rate)}`, v(c.pairedRaw.pairs), v(c.pairedRaw.both), v(c.pairedRaw.onlyFirst), v(c.pairedRaw.onlySecond), v(c.pairedRaw.neither), v(c.pairedRaw.mcnemarP)]),
  );
  const reads = table(
    ['Read step', 'Selecting model', 'Reads', 'Errors', 'At the cap (count; share)', 'Cut beyond it', 'Selection (largest; median; empty)', 'Filter recall', 'Cost (USD)', 'Per question (USD)', 'Prompt tokens (median)', 'Completion tokens (median)', 'Latency ms (median)'],
    s6.reads.map((r) => [code(r.step), code(r.model), v(r.reads), v(r.errors), `${v(r.atCap.count)}; ${v(r.atCap.share)}`, v(r.cutBeyondCap.count), `${v(r.selectionSize.largest)}; ${v(r.selectionSize.median)}; ${v(r.selectionSize.empty)}`, v(r.selectionFilterRecall.rate), v(r.price.costUsd), v(r.price.perQuestionUsd), v(r.price.promptTokensMedian), v(r.price.completionTokensMedian), v(r.price.latencyMsMedian)]),
  );
  const steps = table(
    ['Step', 'Role', 'Model', 'Rows', 'Complete', 'Errors', 'First request (raw)', 'First request (offered)', 'Cost (USD)'],
    summary.groups.map((g) => [code(g.step), g.role, g.model ? code(g.model) : 'n/a', v(g.rows), v(g.complete), v(g.errors), v(g.raw?.firstRequest), v(g.offered?.firstRequest), v(g.costUsd)]),
  );
  return [
    `# Tables for run ${code(summary.runId)}`,
    '',
    `Rendered by ${code('benchmark/report/s6-tables.mjs')} from the scorer's summary alone (${code('summary.json')}, rows ${code(summary.files['rows.jsonl'])}). Rows: ${v(summary.completeRows)} complete, ${v(summary.errorRows)} error, ${v(summary.notStarted)} not started, of ${v(summary.expectedRows)}; spent ${v(summary.spentUsd)} USD; stop ${summary.stopReason ? code(summary.stopReason) : 'none'}.`,
    '',
    '## 1. The decision table',
    '',
    decision,
    '',
    '## 2. The comparisons, paired by step id (raw gold for the pairs)',
    '',
    comparisons,
    '',
    '## 3. The reads',
    '',
    reads,
    '',
    '## 4. Every step and model',
    '',
    steps,
    '',
  ].join('\n');
}

function main() {
  const args = process.argv.slice(2);
  const path = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--out');
  if (!path) {
    console.error('usage: node benchmark/report/s6-tables.mjs <summary.json> [--out <file>] [--check]');
    process.exit(2);
  }
  const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(dirname(path), 'tables.out.md');
  const text = renderS6Tables(JSON.parse(readFileSync(path, 'utf8')));
  if (args.includes('--check')) {
    const same = existsSync(out) && readFileSync(out, 'utf8') === text;
    console.log(same ? `${out}: rendered byte for byte` : `${out}: not what this script renders`);
    process.exit(same ? 0 : 1);
  }
  writeFileSync(out, text);
  console.log(`wrote ${out}`);
}

const invokedDirectly = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (invokedDirectly) main();
