// S6 (hub #346; benchmark/preregistration/s6.md), runner item 15: the
// report's renderer (benchmark/report/s6-tables.mjs) and the kit that
// packages the two records (benchmark/records/s6-records.mjs).
//
//   - the renderer writes the tables from a run summary alone: the decision
//     table's six columns, Sonnet 5.5 and Opus 5.5 marked unmeasured, and its
//     four rows; every number it prints is a value of the summary;
//   - the kit writes both records' content in the profile's shape, the
//     capture label a parameter held at `script-run`, and checks them against
//     the files they name: a changed byte of rows.jsonl or summary.json is
//     found. It imports only Node's own modules, so it can make no call but
//     the ones Node itself offers, and it signs nothing.
//
// Before the work is built each test fails at an assertion on the module's
// absence.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const RENDERER = new URL('../report/s6-tables.mjs', import.meta.url);
const KIT = new URL('../records/s6-records.mjs', import.meta.url);
const HAIKU = 'anthropic/claude-haiku-5.5';
const GLM = 'z-ai/glm-5.3-flash';
const MIMO = 'xiaomi/mimo-v2.6-flash';

const cmp = (kind, first, second, model, a, b, ao = 0.4444, bo = 0.2222) => ({ kind, first, second, model, firstRequest: { first: { n: 9, raw: { correct: 3, rate: a }, offered: { correct: 4, rate: ao } }, second: { n: 9, raw: { correct: 2, rate: b }, offered: { correct: 2, rate: bo } } }, pairedRaw: { pairs: 9, both: 1, onlyFirst: 2, onlySecond: 1, neither: 5, mcnemarP: 0.6171 } });
const by = (step, model, selectingModel, readStep, price) => ({ step, model, selectingModel, readStep, reads: 141, atCap: { count: 7, share: 0.0496 }, cutBeyondCap: { count: 1 }, selectionSize: { largest: 25, median: 4, empty: 3 }, readPerQuestionUsd: price });
const SUMMARY = {
  runId: '2026-11-05-run-000000',
  files: { 'rows.jsonl': 'f'.repeat(64) },
  completeRows: 4600,
  errorRows: 0,
  notStarted: 168,
  expectedRows: 4768,
  spentUsd: '11.3619',
  stopReason: null,
  groups: [{ step: 'flat-100', role: 'main', model: HAIKU, rows: 447, complete: 440, errors: 7, raw: { firstRequest: 0.0752 }, offered: { firstRequest: 0.0753 }, costUsd: '1.2345' }],
  s6: {
    reads: [{ step: 'builder-100-reads-haiku', model: HAIKU, rows: 149, errors: 8, reads: 141, atCap: { count: 7, share: 0.0496 }, cutBeyondCap: { count: 1 }, selectionSize: { largest: 25, median: 4, empty: 3 }, selectionFilterRecall: { n: 141, hits: 109, rate: 0.773 }, price: { questions: 149, costUsd: '0.286159', perQuestionUsd: '0.001921', promptTokensMedian: 13887.5, completionTokensMedian: 161.5, latencyMsMedian: 812 } }],
    byAnsweringModel: [by('builder+search-100', HAIKU, HAIKU, 'builder-100-reads-haiku', '0.001921'), by('builder+search-100', GLM, HAIKU, 'builder-100-reads-haiku', '0.001921'), by('builder+search-100-mimo', MIMO, MIMO, 'builder-100-reads-mimo', '0.002032'), by('builder+search-100-mimo-by-haiku', MIMO, HAIKU, 'builder-100-reads-haiku', '0.001921')],
    comparisons: [cmp('ruled-vs-flat', 'builder+search-100', 'flat-100', HAIKU, 0.3308, 0.0752), cmp('ruled-vs-flat', 'builder+search-100', 'flat-100', GLM, 0.3412, 0.0811), cmp('ruled-vs-flat', 'builder+search-100-mimo', 'flat-100', MIMO, 0.2913, 0.0612), cmp('setup-vs-setup', 'builder+search-100-mimo', 'builder+search-100-mimo-by-haiku', MIMO, 0.2913, 0.3014), cmp('ruled-vs-flat', 'builder+search-100-mimo-by-haiku', 'flat-100', MIMO, 0.3014, 0.0612)],
  },
};

/** Every number a value of `x` holds, as text. */
const numbersOf = (x) => (typeof x === 'number' ? [String(x)] : typeof x === 'string' ? (/^\d+(\.\d+)?$/.test(x) ? [x] : []) : x && typeof x === 'object' ? Object.values(x).flatMap(numbersOf) : []);

test('S6 item 15: the renderer writes the decision table from the summary alone', async () => {
  assert.ok(existsSync(RENDERER), 'benchmark/report/s6-tables.mjs exists');
  const { renderS6Tables, DECISION_COLUMNS, DECISION_ROWS, UNMEASURED } = await import(RENDERER.href);
  assert.deepEqual(DECISION_COLUMNS.map((c) => c.name), ['Haiku 5.5', 'GLM-5.3-Flash', 'MiMo-V2.6-Flash, its own selections', "MiMo-V2.6-Flash, Haiku 5.5's selections", 'Sonnet 5.5', 'Opus 5.5']);
  assert.equal(DECISION_ROWS.length, 4);
  const text = renderS6Tables(SUMMARY);
  const decision = text.slice(text.indexOf('## 1.'), text.indexOf('## 2.'));
  const lines = decision.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| ---'));
  assert.equal(lines.length, 5, 'a header and four rows');
  for (const l of lines.slice(1)) {
    const cells = l.split(' | ');
    assert.equal(cells.length, 7, 'the row name and six columns');
    assert.ok(cells[5] === UNMEASURED && cells[6].startsWith(UNMEASURED), 'Sonnet 5.5 and Opus 5.5 are unmeasured');
  }
  assert.ok(lines[1].includes('0.3308; 0.4444 (`builder+search-100`)'), "Haiku 5.5's ruled shape, both golds");
  assert.ok(lines[2].includes('0.0752; 0.2222'), "the list shown whole, both golds");
  assert.ok(lines[1].includes('(`builder+search-100-mimo-by-haiku`)'), "MiMo-V2.6-Flash over Haiku 5.5's selections");
  assert.ok(lines[4].includes('0.002032 (`builder-100-reads-mimo`)'));
  // No arithmetic: every number printed (outside code spans) is a value of the summary.
  const values = new Set(numbersOf(SUMMARY));
  const printed = text.replace(/`[^`]*`/g, '').replace(/^#.*$/gm, '').match(/\b\d+(?:\.\d+)?\b/g) ?? [];
  // Labels, not figures: section numbers, the cap, the models' versions
  // ("5.5", "5.3", and the "6" of "V2.6") and the inventory's size.
  const labels = new Set(['1', '2', '3', '4', '6', '25', '5.5', '5.3', '100']);
  for (const n of printed) assert.ok(values.has(n) || labels.has(n), `${n} is a value of the summary`);
  assert.throws(() => renderS6Tables({ ...SUMMARY, s6: undefined }), /no s6 section/);
});

test('S6 item 15: the kit writes both records and finds a changed byte', async () => {
  assert.ok(existsSync(KIT), 'benchmark/records/s6-records.mjs exists');
  const kit = await import(KIT.href);
  const files = {
    rows: Buffer.from('{"key":"a"}\n{"key":"b"}\n'),
    meta: Buffer.from('{"runId":"x","openWeight":"z-ai/glm-5.3-flash"}\n'),
    ledger: Buffer.from('# ledger\n'),
    summary: Buffer.from('{"runId":"x"}\n'),
    plan: Buffer.from('{}\n'),
    calibration: Buffer.from('{}\n'),
    preregistration: Buffer.from('# S6\n'),
  };
  const records = kit.buildRecords({ ...files, commit: 'a'.repeat(40), inputsHash: 'b'.repeat(64) });
  assert.equal(records.run.producerProfile, 'scripted-recomputation/routing-yardstick');
  assert.equal(records.run.contentCanonicalization, 'https://typedstandards.org/canonicalization/raw-bytes/v1');
  assert.equal(records.run.metadata.captureMethod, 'script-run', 'the capture label is held at script-run');
  assert.deepEqual(records.run.cost, { model: 'none' });
  assert.equal(records.run.output.size, files.rows.length);
  assert.equal(records.recomputation.output, files.summary.toString('utf8'));
  assert.deepEqual(Object.keys(records.run.queries[0].arguments.sha256), ['plan', 'calibration', 'meta.json', 'contact-ledger.md', 'preregistration']);
  assert.ok(!('lineage' in records.run), 'record 1 has no lineage');
  assert.equal(records.recomputation.lineage['prov:wasDerivedFrom'].contentHash.sha256, records.run.contentHash.sha256);
  assert.deepEqual(kit.checkRecords(records, files), []);
  assert.ok(kit.checkRecords(records, { ...files, rows: Buffer.from('{"key":"a"}\n{"key":"c"}\n') }).length > 0, 'a changed byte of rows.jsonl is found');
  assert.ok(kit.checkRecords(records, { ...files, summary: Buffer.from('{"runId":"y"}\n') }).length > 0, 'a changed byte of summary.json is found');
  assert.equal(kit.buildRecords({ ...files, commit: 'a'.repeat(40), inputsHash: 'b'.repeat(64), captureMethod: 'tool-emitted' }).run.metadata.captureMethod, 'tool-emitted');
  assert.throws(() => kit.buildRecords({ ...files, commit: 'a'.repeat(40), inputsHash: 'b'.repeat(64), captureMethod: 'model-written' }), /capture method/);
  // It imports Node's own modules only: no package, no network client, no signer.
  const imports = [...readFileSync(KIT, 'utf8').matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]);
  assert.ok(imports.length > 0, 'the control: the kit has imports');
  assert.deepEqual(imports.filter((m) => !m.startsWith('node:')), []);
  assert.ok(!/\bfetch\(/.test(readFileSync(KIT, 'utf8')), 'no fetch');
});
