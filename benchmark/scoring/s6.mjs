// The scorer's S6 section (benchmark/preregistration/s6.md, "The metrics";
// runner items 8, 9 and 10): what a run of a civic-run-plan/3 file adds to
// S1's summary (s1.mjs, unchanged). Pure: no clock, no path, no I/O;
// analyze.mjs reads the files and hands their parsed contents here. A run of
// any other plan gets no such section, so S1's and S3-C's summaries keep
// their bytes.
//
//   - reads (items 8 and 9), per selecting model's read step, over its
//     complete reads: `atCap` (a selection of 25 aliases, as a count and a
//     share), `cutBeyondCap` (the output rule cut a kept alias beyond the
//     25th: the row's `cutAt25` above 0), the size of a selection (largest,
//     median, empty), the selection's filter recall (metrics.mjs), and the
//     read priced from this run's reads: every read row's `costUsd` summed
//     (an error read records 0) and per question, with its prompt and
//     completion tokens and its latency (medians);
//   - byAnsweringModel: per step that reads a selection and per answering
//     model, the same counts over the reads its rows read, and the read's
//     price a question, its selecting model's;
//   - comparisons (item 10), paired by step id, per answering model: each
//     ruled step (`builder+search-N`) with the list shown whole (`flat-N`);
//     a model's two setups (its own selections and another model's) with each
//     other; and each ruled step with its third-shape step (`builder-N` over
//     the same selections). Each gives first-request accuracy on the raw and
//     the offered gold for both steps, and the raw gold's pairs by question
//     and repeat with an exact two-sided McNemar test (round.mjs). No
//     threshold decides anything.

import { CORRECT } from './score.mjs';
import { filterRecall, rate } from './metrics.mjs';
import { rowScores } from './offered.mjs';
import { pairedFirstRequest } from './round.mjs';

/** The plan schema whose runs get this section. */
export const S6_PLAN_SCHEMA = 'civic-run-plan/3';

/** The size a selection may reach (texts.mjs, the tool's maxItems). */
export const SELECTION_CAP = 25;

const num = (v) => (v === null || v === undefined ? 0 : Number(v));
const r4 = (x) => (x === null || x === undefined ? null : Number(x.toFixed(4)));
const r6 = (x) => (x === null || x === undefined ? null : Number(x.toFixed(6)));
const rated = (r) => ({ n: r.n, hits: r.hits, rate: r4(r.rate) });
const median = (xs) => {
  const s = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b);
  if (!s.length) return null;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/** The cap counts and the selection's size over a read step's rows. */
export function capCounts(readRows) {
  const complete = readRows.filter((r) => r.status === 'complete');
  const sizes = complete.map((r) => (r.selection ?? []).length);
  const atCap = sizes.filter((n) => n >= SELECTION_CAP).length;
  return {
    reads: complete.length,
    atCap: { count: atCap, share: complete.length ? r4(atCap / complete.length) : null },
    cutBeyondCap: { count: complete.filter((r) => num(r.cutAt25) > 0).length },
    selectionSize: { largest: sizes.length ? Math.max(...sizes) : null, median: median(sizes), empty: sizes.filter((n) => n === 0).length },
  };
}

/** The read priced from this run's reads: every read row's cost (an error
 *  read records 0), per question, and the complete reads' tokens and latency. */
export function readPrice(readRows) {
  const complete = readRows.filter((r) => r.status === 'complete');
  const total = readRows.reduce((s, r) => s + num(r.costUsd), 0);
  return {
    questions: readRows.length,
    costUsd: r6(total),
    perQuestionUsd: readRows.length ? r6(total / readRows.length) : null,
    promptTokensMedian: median(complete.map((r) => r.request?.usage?.prompt_tokens)),
    completionTokensMedian: median(complete.map((r) => r.request?.usage?.completion_tokens)),
    latencyMsMedian: median(complete.map((r) => r.request?.latencyMs)),
  };
}

/** First-request accuracy over a step's complete rows, on both golds. */
function firstRequest(rows) {
  const complete = rows.filter((r) => r.status === 'complete');
  const correct = (which) => complete.filter((r) => CORRECT.has(rowScores(r)[which].score1)).length;
  const raw = correct('raw');
  const offered = correct('offered');
  return { n: complete.length, raw: { correct: raw, rate: complete.length ? r4(raw / complete.length) : null }, offered: { correct: offered, rate: complete.length ? r4(offered / complete.length) : null } };
}

/** One comparison of two steps for one model. */
function compare(kind, a, b, model, rows) {
  const of = (step) => rows.filter((r) => r.step === step.id && r.role === 'main' && r.model === model);
  const ra = of(a);
  const rb = of(b);
  return { kind, first: a.id, second: b.id, model, firstRequest: { first: firstRequest(ra), second: firstRequest(rb) }, pairedRaw: pairedFirstRequest(ra, rb) };
}

/** The S6 section of a run's summary; null for a run of any other plan. */
export function summarizeS6({ meta, rows }) {
  if (meta.plan?.schema !== S6_PLAN_SCHEMA) return null;
  const steps = meta.steps ?? [];
  const readSteps = steps.filter((s) => s.role === 'builder');
  const readRowsOf = (id) => rows.filter((r) => r.step === id && r.role === 'builder');
  const reads = readSteps.map((s) => {
    const rs = readRowsOf(s.id);
    return { step: s.id, model: s.models?.[0] ?? null, rows: rs.length, errors: rs.filter((r) => r.status === 'error').length, ...capCounts(rs), selectionFilterRecall: rated(rate(rs.filter((r) => r.status === 'complete'), filterRecall)), price: readPrice(rs) };
  });
  const byAnsweringModel = [];
  for (const s of steps.filter((x) => x.selectionFrom)) {
    const rs = readRowsOf(s.selectionFrom);
    const price = readPrice(rs);
    for (const model of s.models ?? []) byAnsweringModel.push({ step: s.id, model, selectingModel: s.selectingModel ?? null, readStep: s.selectionFrom, ...capCounts(rs), readPerQuestionUsd: price.perQuestionUsd });
  }
  const sizeOf = (s) => s.config.slice(s.config.lastIndexOf('-') + 1);
  const ruled = steps.filter((s) => s.config.startsWith('builder+search-'));
  const comparisons = [];
  for (const r of ruled) {
    for (const model of r.models ?? []) {
      const flat = steps.find((s) => s.config === `flat-${sizeOf(r)}` && (s.models ?? []).includes(model));
      if (flat) comparisons.push(compare('ruled-vs-flat', r, flat, model, rows));
      const third = steps.find((s) => s.config === `builder-${sizeOf(r)}` && s.role !== 'builder' && s.selectionFrom === r.selectionFrom && (s.models ?? []).includes(model));
      if (third) comparisons.push(compare('ruled-vs-third', r, third, model, rows));
      // A model's own selections against another model's: once, from the
      // step whose selecting model is the answering model.
      if (r.selectingModel === model) {
        for (const other of ruled.filter((s) => s !== r && s.config === r.config && (s.models ?? []).includes(model) && s.selectingModel !== model)) comparisons.push(compare('setup-vs-setup', r, other, model, rows));
      }
    }
  }
  return { reads, byAnsweringModel, comparisons };
}
