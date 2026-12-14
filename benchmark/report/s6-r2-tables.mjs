#!/usr/bin/env node
// The S6 round 2 report's tables (hub #346; benchmark/preregistration/s6-r2.md,
// "The records and the report"), rendered from the sittings' run summaries so
// no figure in benchmark/reports/s6-r2.md is typed. A sibling of S6's
// `s6-tables.mjs`, which is not edited: it fixes the Sonnet 5.5 and Opus 5.5
// columns as unmeasured.
//
// Usage: node benchmark/report/s6-r2-tables.mjs <summary.json> [<summary.json>] [--out <file>] [--check]
//
//   Each <summary.json> is the scorer's summary of one sitting's run, of the
//   plan `s6-r2-sonnet` or `s6-r2-opus`; one or both may be given. Writes the
//   tables to --out (default: `tables.out.md` beside the first summary). With
//   --check, writes nothing and exits 1 when that file is not what this script
//   renders.
//
// WHAT IT READS: the summaries given, and the S6 run's committed summary
// (S6_SUMMARY), read by its SHA-256 and refused at any other, because the
// round's selections are that run's reads. Never `rows.jsonl`, `meta.json` or
// any other file.
//
// WHAT IT PRINTS: every number is a value of a summary it read, printed as the
// summary holds it; the script does no arithmetic on a figure. Identifiers (a
// step, a model, a run id) are in code spans.
//
//   1. The decision table: S6's four rows (`s6-tables.mjs`'s DECISION_ROWS)
//      and one column each for Sonnet 5.5 and Opus 5.5. The first two rows
//      are the sitting's `ruled-vs-flat` comparison; the cap of 25 and the
//      read's price are the S6 run's read step that made the selections. A
//      sitting whose summary is not given is marked so.
//   2. The comparisons, paired by step id (each sitting's `s6.comparisons`).
//   3. The read the selections come from (the S6 run's `s6.reads` entry).
//   4. Every step and model (each sitting's `groups`).
//
// Not under benchmark/runner/ or benchmark/scoring/, so it is outside the
// inputs' hash (benchmark/preregistration/s6-r2.md, "The hash").

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DECISION_ROWS } from './s6-tables.mjs';

export { DECISION_ROWS };

/** The S6 run's summary: the round's selections are that run's reads. */
export const S6_SUMMARY = Object.freeze({
  path: 'benchmark/runs/2026-12-12/2026-11-05-run-152340/summary.json',
  sha256: '79480a07cce9acc93b9e8dcaa6c88bdffd53377e489090df869b30a7c13d6b8f',
});

/** The read step of the S6 run whose selections both plans read. */
export const SELECTIONS_STEP = 'builder-100-reads-haiku';

/** The decision table's columns: a name, the sitting's plan id and its answering model. */
export const COLUMNS = Object.freeze([
  { name: 'Sonnet 5.5', plan: 's6-r2-sonnet', model: 'anthropic/claude-sonnet-5.5' },
  { name: 'Opus 5.5', plan: 's6-r2-opus', model: 'anthropic/claude-opus-5.5' },
]);

/** A column whose sitting's summary is not given. */
export const NOT_GIVEN = 'no summary of this sitting was given';

const code = (s) => `\`${s}\``;
const v = (x) => (x === null || x === undefined ? 'n/a' : String(x));
const row = (cells) => `| ${cells.join(' | ')} |`;
const table = (head, rows) => [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n');

/** The S6 run's summary, parsed, after checking its SHA-256. With no path,
 *  the committed file: beside this script's repository, else under the
 *  working directory. */
export function readS6Summary(path) {
  let file = path;
  if (!file) {
    const here = fileURLToPath(new URL(`../../${S6_SUMMARY.path}`, import.meta.url));
    file = existsSync(here) ? here : resolve(S6_SUMMARY.path);
  }
  const bytes = readFileSync(file);
  const sha = createHash('sha256').update(bytes).digest('hex');
  if (sha !== S6_SUMMARY.sha256) throw new Error(`${file}: its SHA-256 ${sha} is not the S6 run's summary's (${S6_SUMMARY.sha256})`);
  return JSON.parse(bytes.toString('utf8'));
}

/** The tables, from the sittings' parsed summaries and the S6 run's. */
export function renderS6R2Tables(summaries, s6Summary) {
  if (!Array.isArray(summaries) || summaries.length < 1 || summaries.length > 2) throw new Error('one or two sittings\' summaries are rendered');
  const byPlan = new Map();
  for (const s of summaries) {
    if (!s.s6) throw new Error(`the summary of run ${s.runId} has no s6 section: it is not a run of a civic-run-plan/3 file`);
    const id = s.plan?.id;
    if (!COLUMNS.some((c) => c.plan === id)) throw new Error(`the summary of run ${s.runId} is of plan ${id}, not a plan of this round (${COLUMNS.map((c) => c.plan).join(', ')})`);
    if (byPlan.has(id)) throw new Error(`plan ${id}'s sitting is given twice`);
    byPlan.set(id, s);
  }
  const read = s6Summary?.s6?.reads?.find((r) => r.step === SELECTIONS_STEP);
  if (!read) throw new Error(`the S6 run's summary has no read step ${SELECTIONS_STEP}`);
  const given = COLUMNS.filter((c) => byPlan.has(c.plan)).map((c) => ({ ...c, summary: byPlan.get(c.plan) }));

  const cell = (c, i) => {
    const s = byPlan.get(c.plan);
    if (!s) return NOT_GIVEN;
    if (i === 2) return `${v(read.atCap.count)} of ${v(read.reads)}; ${v(read.cutBeyondCap.count)}; ${v(read.selectionSize.largest)}`;
    if (i === 3) return `${v(read.price.perQuestionUsd)} (${code(read.step)})`;
    const cmp = s.s6.comparisons.find((x) => x.kind === 'ruled-vs-flat' && x.model === c.model);
    if (!cmp) return 'n/a';
    if (i === 0) return `${v(cmp.firstRequest.first.raw.rate)}; ${v(cmp.firstRequest.first.offered.rate)} (${code(cmp.first)})`;
    return `${v(cmp.firstRequest.second.raw.rate)}; ${v(cmp.firstRequest.second.offered.rate)}`;
  };
  const decision = table(['', ...COLUMNS.map((c) => c.name)], DECISION_ROWS.map((name, i) => [name, ...COLUMNS.map((c) => cell(c, i))]));
  const comparisons = table(
    ['Comparison', 'First step', 'Second step', 'Model', 'Raw (first; second)', 'Offered (first; second)', 'Pairs', 'Both', 'First only', 'Second only', 'Neither', 'McNemar p'],
    given.flatMap(({ summary }) => summary.s6.comparisons.map((c) => [c.kind, code(c.first), code(c.second), code(c.model), `${v(c.firstRequest.first.raw.rate)}; ${v(c.firstRequest.second.raw.rate)}`, `${v(c.firstRequest.first.offered.rate)}; ${v(c.firstRequest.second.offered.rate)}`, v(c.pairedRaw.pairs), v(c.pairedRaw.both), v(c.pairedRaw.onlyFirst), v(c.pairedRaw.onlySecond), v(c.pairedRaw.neither), v(c.pairedRaw.mcnemarP)])),
  );
  const reads = table(
    ['Read step', 'Selecting model', 'Reads', 'Errors', 'At the cap (count; share)', 'Cut beyond it', 'Selection (largest; median; empty)', 'Filter recall', 'Cost (USD)', 'Per question (USD)', 'Prompt tokens (median)', 'Completion tokens (median)', 'Latency ms (median)'],
    [[code(read.step), code(read.model), v(read.reads), v(read.errors), `${v(read.atCap.count)}; ${v(read.atCap.share)}`, v(read.cutBeyondCap.count), `${v(read.selectionSize.largest)}; ${v(read.selectionSize.median)}; ${v(read.selectionSize.empty)}`, v(read.selectionFilterRecall.rate), v(read.price.costUsd), v(read.price.perQuestionUsd), v(read.price.promptTokensMedian), v(read.price.completionTokensMedian), v(read.price.latencyMsMedian)]],
  );
  const steps = table(
    ['Step', 'Role', 'Model', 'Rows', 'Complete', 'Errors', 'First request (raw)', 'First request (offered)', 'Cost (USD)'],
    given.flatMap(({ summary }) => summary.groups.map((g) => [code(g.step), g.role, g.model ? code(g.model) : 'n/a', v(g.rows), v(g.complete), v(g.errors), v(g.raw?.firstRequest), v(g.offered?.firstRequest), v(g.costUsd)])),
  );
  const runLine = (c) => {
    const s = byPlan.get(c.plan);
    if (!s) return `- ${c.name}: ${NOT_GIVEN}.`;
    return `- ${c.name}: run ${code(s.runId)} of plan ${code(s.plan.id)} (sha256 ${code(s.plan.sha256)}), rows ${code(s.files['rows.jsonl'])}. Rows: ${v(s.completeRows)} complete, ${v(s.errorRows)} error, ${v(s.notStarted)} not started, of ${v(s.expectedRows)}; spent ${v(s.spentUsd)} USD; stop ${s.stopReason ? code(s.stopReason) : 'none'}.`;
  };
  return [
    '# Tables for S6 round 2',
    '',
    `Rendered by ${code('benchmark/report/s6-r2-tables.mjs')} from the sittings' summaries alone, and from the S6 run's summary (${code(S6_SUMMARY.path)}, sha256 ${code(S6_SUMMARY.sha256)}, run ${code(s6Summary.runId)}) for the read that made the selections.`,
    '',
    ...COLUMNS.map(runLine),
    '',
    '## 1. The decision table',
    '',
    decision,
    '',
    `The third and fourth rows are the S6 run's read step ${code(read.step)}, whose recorded selections both models answered over.`,
    '',
    '## 2. The comparisons, paired by step id (raw gold for the pairs)',
    '',
    comparisons,
    '',
    "## 3. The read the selections come from (the S6 run's)",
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
  const paths = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--out');
  if (paths.length < 1 || paths.length > 2 || (args.includes('--out') && !args[args.indexOf('--out') + 1])) {
    console.error('usage: node benchmark/report/s6-r2-tables.mjs <summary.json> [<summary.json>] [--out <file>] [--check]');
    process.exit(2);
  }
  const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(dirname(paths[0]), 'tables.out.md');
  const text = renderS6R2Tables(paths.map((p) => JSON.parse(readFileSync(p, 'utf8'))), readS6Summary());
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
