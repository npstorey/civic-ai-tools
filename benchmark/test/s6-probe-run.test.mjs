// S6 (benchmark/preregistration/s6.md), runner items 4, 5, 6, 7 and 16, end
// to end with no key and no network: the plan's probe runs against the
// in-process stub (fixtures/stub-openrouter.mjs) under its perturbation,
// then the calibration's new mode reads it beside the two committed runs.
//
//   - item 6: the probe sends each selecting model's reads and the rows that
//     read them: 4 reads, 6 rows of the list shown whole, 6 of the ruled
//     shape, each step with its own role and models, and each ruled row's
//     directory its selecting model's read of that question;
//   - item 4 (Card P-9): meta.json records each step's role, models,
//     selectionFrom and selecting model, and the rule's text names that
//     model; every row that read a selection records its selecting model,
//     and no other row does;
//   - item 5 (Card P-5): every request to MiMo-V2.6-Flash carries the site's
//     routing, and meta.json records it;
//   - item 16: no search the rows ran returned the held alias;
//   - item 7: `calibration.mjs --s6-probe` writes civic-calibration/4 naming
//     the three models, each the fewer characters a token and the larger
//     completion of this probe and its committed source.
//
// Before the work is built the test fails at an assertion on the plan's
// absence (and, for item 7, on the mode's export).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as calibration from '../runner/calibration.mjs';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const STUB = fileURLToPath(new URL('./fixtures/stub-openrouter.mjs', import.meta.url));
const PLAN = 'benchmark/runner/plans/s6.json';
const HAIKU = 'anthropic/claude-haiku-5.5';
const GLM = 'z-ai/glm-5.3-flash';
const MIMO = 'xiaomi/mimo-v2.6-flash';
const SITE = { max_price: { prompt: 0.15, completion: 0.6 }, require_parameters: true, data_collection: 'deny', only: ['cohere', 'gmicloud', 'xiaomi'] };
const S3C_RUN = 'benchmark/runs/2026-11-17/2026-11-05-run-130812';
const OW_PROBE = 'benchmark/runs/2026-11-05/2026-11-05-ow-probe-181703';
const readRows = (path) => readFileSync(path, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

test('S6 items 4, 5, 6, 7 and 16: the probe runs end to end and the new calibration reads it', () => {
  assert.ok(existsSync(join(REPO, PLAN)), `${PLAN} exists`);
  const out = mkdtempSync(join(tmpdir(), 's6-probe-'));
  try {
    const log = join(out, 'requests.jsonl');
    const r = spawnSync(process.execPath, ['--import', STUB, 'benchmark/runner/run.mjs', '--plan', PLAN, '--probe', '--open-weight', GLM, '--concurrency', '2', '--cap', '2', '--out-dir', out], {
      cwd: REPO,
      encoding: 'utf8',
      env: { PATH: process.env.PATH, OPENROUTER_API_KEY: 'stub-not-a-credential', STUB_PERTURB: '1', STUB_LOG: log },
    });
    assert.equal(r.status, 0, `the probe exits 0\n${r.stderr}\n${r.stdout.slice(-2000)}`);
    const dir = join(out, readdirSync(out).find((d) => d.includes('-probe-')));
    const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'));
    const rows = readRows(join(dir, 'rows.jsonl'));

    // Item 6: the rows, by step, role and model.
    assert.equal(rows.length, 16);
    assert.ok(rows.every((x) => x.status === 'complete'), 'every probe row is complete');
    const by = (step) => rows.filter((x) => x.step === step);
    assert.deepEqual(by('probe-builder-100-reads-haiku').map((x) => [x.role, x.model]), [['builder', HAIKU], ['builder', HAIKU]]);
    assert.deepEqual(by('probe-builder-100-reads-mimo').map((x) => [x.role, x.model]), [['builder', MIMO], ['builder', MIMO]]);
    assert.deepEqual([...new Set(by('probe-flat-100').map((x) => x.model))].sort(), [HAIKU, MIMO, GLM].sort());
    assert.equal(by('probe-flat-100').length, 6);
    assert.equal(by('probe-builder+search-100').length + by('probe-builder+search-100-mimo').length, 6);
    for (const [step, read] of [['probe-builder+search-100', 'probe-builder-100-reads-haiku'], ['probe-builder+search-100-mimo', 'probe-builder-100-reads-mimo']]) {
      for (const x of by(step)) {
        const sel = by(read).find((b) => b.qid === x.qid);
        assert.deepEqual(x.shortlist, sel.selection, `${x.key}: its directory is ${read}'s read of ${x.qid}`);
      }
    }

    // Item 4: meta.json's steps and the rows' selecting model.
    const step = (id) => meta.steps.find((s) => s.id === id);
    assert.equal(meta.plan.schema, 'civic-run-plan/3');
    assert.deepEqual(
      ['role', 'models', 'selectionFrom', 'selectingModel'].map((k) => step('probe-builder+search-100-mimo')[k]),
      ['main', [MIMO], 'probe-builder-100-reads-mimo', MIMO],
    );
    assert.equal(step('probe-builder+search-100').selectingModel, HAIKU);
    assert.equal(step('probe-flat-100').selectingModel, null);
    assert.match(step('probe-builder+search-100-mimo').rule, /^builder selection \(xiaomi\/mimo-v2\.6-flash, once per question\), cap 25, find_source/);
    assert.match(step('probe-builder+search-100').rule, /^builder selection \(anthropic\/claude-haiku-5\.5, once per question\)/);
    for (const x of rows.filter((y) => y.role === 'main')) {
      const s = step(x.step);
      if (s.selectingModel) assert.equal(x.selectingModel, s.selectingModel, `${x.key}: its selecting model`);
      else assert.ok(!('selectingModel' in x), `${x.key}: a row that read no selection records none`);
    }
    // Card P-9: one routing configuration a configuration, whichever model selected.
    assert.deepEqual(Object.keys(meta.configurations).sort(), ['builder+search-100', 'builder-100', 'flat-100']);

    // Item 5: what MiMo-V2.6-Flash was sent.
    const sent = readRows(log);
    const mimo = sent.filter((b) => b.model === MIMO);
    assert.ok(mimo.length >= 6, 'MiMo-V2.6-Flash was sent its reads and its rows');
    for (const b of mimo) assert.deepEqual(b.provider, SITE);
    for (const b of sent.filter((x) => x.model === HAIKU)) assert.ok(!('provider' in b), 'Haiku 5.5 is sent no routing');
    assert.deepEqual(meta.models.find((m) => m.slug === MIMO).requestParameters, { max_tokens: 4000, provider: SITE });

    // Item 16: no search returned the held alias (the control: the rows searched).
    const hits = rows.flatMap((x) => (x.searches ?? []).flatMap((s) => s.hits));
    assert.ok(hits.length > 0, 'the control: the ruled rows ran searches');
    assert.ok(!hits.includes('nyc_record_server'));

    // Item 7: the new calibration mode over this probe and the committed runs.
    assert.equal(typeof calibration.combineS6, 'function', 'calibration.mjs exports the new mode');
    const calPath = join(out, 'calibration.json.s6');
    const c = spawnSync(process.execPath, ['benchmark/runner/calibration.mjs', '--s6-probe', dir, '--s3c-run', S3C_RUN, '--open-weight-probe', OW_PROBE, '--out', calPath], { cwd: REPO, encoding: 'utf8' });
    assert.equal(c.status, 0, c.stderr);
    const cal = JSON.parse(readFileSync(calPath, 'utf8'));
    assert.equal(cal.schema, 'civic-calibration/4');
    assert.deepEqual(Object.keys(cal.models).sort(), [HAIKU, MIMO, GLM].sort());
    assert.deepEqual(Object.keys(cal.models[HAIKU].from), ['s6Probe', 's3cRun']);
    assert.deepEqual(Object.keys(cal.models[MIMO].from), ['s6Probe', 'openWeightProbe']);
    for (const [slug, m] of Object.entries(cal.models)) {
      const figures = Object.values(m.from).filter((f) => f && f.requests > 0);
      assert.equal(m.charsPerToken, Math.min(...figures.map((f) => f.charsPerToken)), `${slug}: the fewer characters a token`);
      assert.equal(m.largestCompletion, Math.max(...Object.values(m.from).map((f) => f?.completions.largest ?? 0)), `${slug}: the larger completion`);
      assert.equal(m.completionAllowance, Math.min(2 * m.largestCompletion, 4000));
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('S6 item 7: the new mode refuses a probe that did not run the three models', () => {
  assert.equal(typeof calibration.combineS6, 'function', 'calibration.mjs exports the new mode');
  const row = (model) => ({ key: model, model, first: { promptChars: 400, usage: { prompt_tokens: 100, completion_tokens: 10 } } });
  const src = (rows) => ({ meta: { runId: 'x' }, rows, rowsSha256: 'x' });
  assert.throws(() => calibration.combineS6({ s6Probe: src([row(HAIKU), row(GLM)]), s3cRun: src([row(HAIKU), row(GLM)]), openWeightProbe: src([row(MIMO)]) }), /must run/);
  const cal = calibration.combineS6({ s6Probe: src([row(HAIKU), row(GLM), row(MIMO)]), s3cRun: src([{ ...row(HAIKU), first: { promptChars: 300, usage: { prompt_tokens: 100, completion_tokens: 900 } } }, row(GLM)]), openWeightProbe: src([row(MIMO)]) });
  // Haiku 5.5: 3 characters a token less 10% from S3-C's run, beside the probe's 4.
  assert.equal(cal.models[HAIKU].charsPerToken, 2.7);
  assert.equal(cal.models[HAIKU].largestCompletion, 900);
  assert.equal(cal.models[HAIKU].completionAllowance, 1800);
  assert.equal(cal.models[MIMO].charsPerToken, 3.6);
});
