// S6 (benchmark/preregistration/s6.md, "The metrics"), runner items 8, 9 and
// 10: the scorer's section for a run of the S6 plan, over rows built here.
//
//   - item 8: per selecting model, `atCap` (25 aliases, a count and a
//     share), `cutBeyondCap` (`cutAt25` above 0), the selection's largest
//     and median size and its empty count; per answering model, the same
//     counts over the reads its rows read;
//   - item 9: the read priced from this run's reads: every read row's
//     `costUsd` summed (an error read records 0), per question, with its
//     prompt and completion tokens and latency (medians); per answering model,
//     its selecting model's price a question;
//   - item 10: the comparisons paired by step id: each ruled step with the
//     list shown whole, a model's two setups with each other, and each ruled
//     step with its third-shape step, with both golds and the raw gold's
//     McNemar pairs; a run of another plan gets no section.
//
// Before the work is built the test fails at an assertion: scoring/s6.mjs is
// absent.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

const MODULE = new URL('../scoring/s6.mjs', import.meta.url);
const HAIKU = 'anthropic/claude-haiku-5.5';
const MIMO = 'xiaomi/mimo-v2.6-flash';

async function s6() {
  assert.ok(existsSync(MODULE), 'benchmark/scoring/s6.mjs exists');
  return import(MODULE.href);
}

const alias = (i) => `a${String(i).padStart(2, '0')}`;
const read = (step, model, qid, selection, extra = {}) => ({ key: `${step}|builder|${qid}`, step, role: 'builder', model, spec: model, qid, acceptable: [['a01']], status: 'complete', selection, shortlist: selection, cutAt25: 0, costUsd: 0.002, request: { usage: { prompt_tokens: 100, completion_tokens: 10 }, latencyMs: 50 }, ...extra });
const main = (step, model, qid, repeat, loaded1, extra = {}) => ({ key: `${step}|${model}|${qid}|${repeat}`, step, role: 'main', model, spec: model, qid, repeat, acceptable: [['a01']], offered: ['a01', 'a02'], loaded1, status: 'complete', ...extra });

const META = {
  plan: { id: 's6', schema: 'civic-run-plan/3' },
  steps: [
    { id: 'reads-haiku', config: 'builder-100', role: 'builder', models: [HAIKU], selectionFrom: null, selectingModel: null },
    { id: 'reads-mimo', config: 'builder-100', role: 'builder', models: [MIMO], selectionFrom: null, selectingModel: null },
    { id: 'ruled', config: 'builder+search-100', role: 'main', models: [HAIKU], selectionFrom: 'reads-haiku', selectingModel: HAIKU },
    { id: 'ruled-mimo', config: 'builder+search-100', role: 'main', models: [MIMO], selectionFrom: 'reads-mimo', selectingModel: MIMO },
    { id: 'flat', config: 'flat-100', role: 'main', models: [HAIKU, MIMO], selectionFrom: null, selectingModel: null },
    { id: 'ruled-mimo-by-haiku', config: 'builder+search-100', role: 'main', models: [MIMO], selectionFrom: 'reads-haiku', selectingModel: HAIKU },
    { id: 'third', config: 'builder-100', role: 'main', models: [HAIKU], selectionFrom: 'reads-haiku', selectingModel: HAIKU },
  ],
};

const ROWS = [
  // Haiku's reads: one at the cap, one cut beyond it, one empty, one error.
  read('reads-haiku', HAIKU, 'q1', Array.from({ length: 25 }, (_, i) => alias(i + 1))),
  read('reads-haiku', HAIKU, 'q2', Array.from({ length: 25 }, (_, i) => alias(i + 1)), { cutAt25: 3 }),
  read('reads-haiku', HAIKU, 'q3', []),
  { ...read('reads-haiku', HAIKU, 'q4', []), status: 'error', costUsd: 0, request: { error: { status: 500 } } },
  // MiMo's reads: small selections.
  read('reads-mimo', MIMO, 'q1', ['a01']),
  read('reads-mimo', MIMO, 'q2', ['a01', 'a02', 'a03'], { costUsd: 0.004, request: { usage: { prompt_tokens: 300, completion_tokens: 30 }, latencyMs: 150 } }),
  // Main rows, two questions, one repeat.
  main('ruled', HAIKU, 'q1', 1, ['a01']),
  main('ruled', HAIKU, 'q2', 1, ['a01']),
  main('flat', HAIKU, 'q1', 1, ['a01']),
  main('flat', HAIKU, 'q2', 1, ['a02']),
  main('third', HAIKU, 'q1', 1, ['a02']),
  main('third', HAIKU, 'q2', 1, ['a02']),
  main('ruled-mimo', MIMO, 'q1', 1, ['a01']),
  main('ruled-mimo', MIMO, 'q2', 1, ['a02']),
  main('ruled-mimo-by-haiku', MIMO, 'q1', 1, ['a02']),
  main('ruled-mimo-by-haiku', MIMO, 'q2', 1, ['a01']),
  main('flat', MIMO, 'q1', 1, ['a01']),
  main('flat', MIMO, 'q2', 1, ['a01']),
];

test('S6 items 8 and 9: the reads, their cap counts and their price', async () => {
  const { summarizeS6 } = await s6();
  const out = summarizeS6({ meta: META, rows: ROWS });
  const haiku = out.reads.find((r) => r.step === 'reads-haiku');
  assert.equal(haiku.model, HAIKU);
  assert.equal(haiku.reads, 3, 'the complete reads');
  assert.deepEqual(haiku.atCap, { count: 2, share: 0.6667 });
  assert.deepEqual(haiku.cutBeyondCap, { count: 1 });
  assert.deepEqual(haiku.selectionSize, { largest: 25, median: 25, empty: 1 });
  // Item 9: every read row's cost, the error read's 0 among them, over four questions.
  assert.equal(haiku.price.costUsd, 0.006);
  assert.equal(haiku.price.perQuestionUsd, 0.0015);
  assert.equal(haiku.price.questions, 4);
  assert.equal(haiku.price.promptTokensMedian, 100);
  assert.equal(haiku.price.completionTokensMedian, 10);
  assert.equal(haiku.price.latencyMsMedian, 50);
  const mimo = out.reads.find((r) => r.step === 'reads-mimo');
  assert.deepEqual(mimo.atCap, { count: 0, share: 0 });
  assert.deepEqual(mimo.selectionSize, { largest: 3, median: 2, empty: 0 });
  assert.equal(mimo.price.promptTokensMedian, 200);
  // Per answering model: the reads its rows read, and its selecting model's price.
  const byHaikuReads = out.byAnsweringModel.find((x) => x.step === 'ruled-mimo-by-haiku');
  assert.deepEqual([byHaikuReads.model, byHaikuReads.selectingModel, byHaikuReads.readStep], [MIMO, HAIKU, 'reads-haiku']);
  assert.deepEqual(byHaikuReads.atCap, haiku.atCap);
  assert.equal(byHaikuReads.readPerQuestionUsd, haiku.price.perQuestionUsd);
  assert.equal(out.byAnsweringModel.find((x) => x.step === 'ruled-mimo').readPerQuestionUsd, mimo.price.perQuestionUsd);
});

test('S6 item 10: the comparisons are paired by step id', async () => {
  const { summarizeS6 } = await s6();
  const out = summarizeS6({ meta: META, rows: ROWS });
  const pairs = out.comparisons.map((c) => [c.kind, c.first, c.second, c.model]);
  assert.deepEqual(pairs, [
    ['ruled-vs-flat', 'ruled', 'flat', HAIKU],
    ['ruled-vs-third', 'ruled', 'third', HAIKU],
    ['ruled-vs-flat', 'ruled-mimo', 'flat', MIMO],
    ['setup-vs-setup', 'ruled-mimo', 'ruled-mimo-by-haiku', MIMO],
    ['ruled-vs-flat', 'ruled-mimo-by-haiku', 'flat', MIMO],
  ]);
  const flatHaiku = out.comparisons[0];
  assert.deepEqual(flatHaiku.firstRequest.first.raw, { correct: 2, rate: 1 });
  assert.deepEqual(flatHaiku.firstRequest.second.raw, { correct: 1, rate: 0.5 });
  assert.deepEqual(flatHaiku.firstRequest.second.offered, { correct: 1, rate: 0.5 });
  assert.deepEqual({ ...flatHaiku.pairedRaw }, { pairs: 2, both: 1, onlyFirst: 1, onlySecond: 0, neither: 0, mcnemarP: 1 });
  const setups = out.comparisons[3];
  assert.deepEqual([setups.pairedRaw.onlyFirst, setups.pairedRaw.onlySecond], [1, 1]);
});

test('S6 item 10: a run of another plan gets no section', async () => {
  const { summarizeS6 } = await s6();
  assert.equal(summarizeS6({ meta: { ...META, plan: { id: 's3c' } }, rows: ROWS }), null);
  assert.equal(summarizeS6({ meta: { steps: META.steps }, rows: ROWS }), null);
});
