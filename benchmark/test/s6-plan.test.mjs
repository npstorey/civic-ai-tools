// S6 (benchmark/preregistration/s6.md), runner items 3, 5 and 11.
//
//   - item 11: the plan file, benchmark/runner/plans/s6.json, holds the
//     fields "The plan file" states: its schema, id, date, models, cap limit,
//     start rule, options, the eight steps in "The rows"' order and the probe
//     with its own steps;
//   - item 3: a `builder+search-N` row whose selection is read in the same
//     run (no recorded selection) is counted as a `builder-N` row is, over
//     the 25 entries whose directory lines are longest, in the floor, the
//     ceiling, the reservation and the largest row;
//   - item 5 (Card P-5): under the S6 plan MiMo-V2.6-Flash is sent the site's
//     routing, with S1's settings; S1's routing is unchanged for S1's and
//     S3-C's runs; and an endpoint outside the routing's providers is not one
//     a request may land on, for the bound and for the roster check.
//
// Before the work is built each fails at an assertion: the plan's absence, a
// bound over the whole directory, or a routing with no provider list.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createSession } from '../runner/session.mjs';
import { rowDirectory, stepBounds } from '../runner/plan.mjs';
import * as models from '../runner/models.mjs';
import { pricingPerMillion } from '../runner/pricing.mjs';
import { checkRoster } from '../runner/roster.mjs';

const at = (rel) => new URL(`../${rel}`, import.meta.url);
const ROUTER_PACKAGE = JSON.parse(readFileSync(new URL('../../packages/civic-typed-router/package.json', import.meta.url), 'utf8'));
const HAIKU = 'anthropic/claude-haiku-5.5';
const GLM = 'z-ai/glm-5.3-flash';
const MIMO = 'xiaomi/mimo-v2.6-flash';
const SITE = { max_price: { prompt: 0.15, completion: 0.6 }, require_parameters: true, data_collection: 'deny', only: ['cohere', 'gmicloud', 'xiaomi'] };

function plan() {
  assert.ok(existsSync(at('runner/plans/s6.json')), 'benchmark/runner/plans/s6.json exists');
  return JSON.parse(readFileSync(at('runner/plans/s6.json'), 'utf8'));
}

test("S6 item 11: the plan file holds what \"The plan file\" states", () => {
  const p = plan();
  assert.equal(p.schema, 'civic-run-plan/3');
  assert.equal(p.id, 's6');
  assert.equal(p.today, '2026-11-05');
  assert.deepEqual(p.models, { main: HAIKU, builder: HAIKU, openWeight: GLM });
  assert.equal(p.capLimitUsd, 48);
  assert.equal(p.startRule, 'cap');
  assert.deepEqual(p.options, { A: {}, B: { repeats: 2 } });
  const INV = 'benchmark/inventories/100.json';
  const QS = 'benchmark/questions/100.json';
  const read = (id, m) => ({ id, config: 'builder-100', role: 'builder', inventory: INV, questions: QS, models: [m], repeats: 1 });
  const main = (id, config, models, selectionFrom) => ({ id, config, ...(selectionFrom ? { selectionFrom } : {}), inventory: INV, questions: QS, models, repeats: 3 });
  assert.deepEqual(p.steps, [
    read('builder-100-reads-haiku', 'builder'),
    read('builder-100-reads-mimo', MIMO),
    main('builder+search-100', 'builder+search-100', ['main', 'openWeight'], 'builder-100-reads-haiku'),
    main('builder+search-100-mimo', 'builder+search-100', [MIMO], 'builder-100-reads-mimo'),
    main('flat-100', 'flat-100', ['main', 'openWeight', MIMO]),
    main('builder+search-100-mimo-by-haiku', 'builder+search-100', [MIMO], 'builder-100-reads-haiku'),
    main('builder-100', 'builder-100', ['main', 'openWeight'], 'builder-100-reads-haiku'),
    main('builder-100-mimo', 'builder-100', [MIMO], 'builder-100-reads-mimo'),
  ]);
  // 4,470 main rows and 298 reads: 4,768 rows.
  const rows = p.steps.reduce((s, x) => s + (x.role === 'builder' ? 149 : 149 * x.repeats * x.models.length), 0);
  assert.equal(rows, 4768);
  for (const s of p.steps) assert.ok(!('transport' in s) && !('selectionsFrom' in s), `${s.id}: no transport and no selectionsFrom`);
  // The probe: q11 and q34, one repeat, its cap read by no code; each step
  // with its own role, models and selectionFrom; ids prefixed `probe-`.
  assert.deepEqual(p.probe.questionIds, { probeIds: 2 });
  assert.equal(p.probe.repeats, 1);
  assert.equal(p.probe.capUsd, 2);
  assert.ok(!('models' in p.probe), 'the probe object has no models list of its own');
  const probe = p.probe.steps.map(({ id, config, role, models: m, selectionFrom }) => ({ id, config, role: role ?? 'main', models: m, selectionFrom: selectionFrom ?? null }));
  assert.deepEqual(probe, [
    { id: 'probe-builder-100-reads-haiku', config: 'builder-100', role: 'builder', models: ['builder'], selectionFrom: null },
    { id: 'probe-builder-100-reads-mimo', config: 'builder-100', role: 'builder', models: [MIMO], selectionFrom: null },
    { id: 'probe-flat-100', config: 'flat-100', role: 'main', models: ['main', 'openWeight', MIMO], selectionFrom: null },
    { id: 'probe-builder+search-100', config: 'builder+search-100', role: 'main', models: ['main', 'openWeight'], selectionFrom: 'probe-builder-100-reads-haiku' },
    { id: 'probe-builder+search-100-mimo', config: 'builder+search-100', role: 'main', models: [MIMO], selectionFrom: 'probe-builder-100-reads-mimo' },
  ]);
  // 4 reads, 6 rows of flat-100, 6 of the ruled shape: 16 rows.
  assert.equal(p.probe.steps.reduce((s, x) => s + 2 * (x.role === 'builder' ? 1 : x.models.length), 0), 16);
});

test("S6 item 3: a same-run builder+search row is counted over the 25 longest lines, as a builder-N row is", async () => {
  const inventory = JSON.parse(readFileSync(at('inventories/50.json'), 'utf8'));
  const questions = JSON.parse(readFileSync(at('questions/50.json'), 'utf8')).questions.slice(0, 3);
  const session = await createSession({ inventory, configName: 'builder+search-50', today: '2026-11-05', routerPackage: ROUTER_PACKAGE });
  const snap = JSON.parse(readFileSync(at('runner/openrouter-models.json'), 'utf8'));
  const row = snap.data.find((x) => x.id === HAIKU);
  const m = models.resolveModel(HAIKU);
  const listPricing = row.pricing.unit ? row.pricing : pricingPerMillion(row.pricing);
  const mi = { m, listPricing, reservationPricings: models.reservationPricings(m, { pricing: listPricing }, snap.endpoints[HAIKU]), cpt: 2, contextLength: row.context_length };
  const sameRun = await stepBounds({ session, kind: 'builder+search', mi, questions, repeats: 3 });
  const over25 = await stepBounds({ session, kind: 'builder+search', mi, questions, repeats: 3, directoryOf: () => null });
  // The 25 longest lines, as a builder-N row reads them.
  const dir25 = await rowDirectory({ session, kind: 'builder', q: questions[0] });
  assert.equal(dir25.ids.length, 25);
  const expected = await stepBounds({ session, kind: 'builder+search', mi, questions, repeats: 3, directoryOf: () => dir25 });
  assert.ok(over25.calls === 0, 'the control: a step whose every selection is missing counts nothing');
  for (const k of ['calls', 'floor', 'ceiling', 'reserved', 'largestRow']) assert.equal(sameRun[k], expected[k], `${k}: over the 25 longest lines`);
  // The control: the whole directory gives a larger reservation.
  const whole = await stepBounds({ session, kind: 'builder+search', mi, questions, repeats: 3, directoryOf: () => session.full });
  assert.ok(whole.largestRow > expected.largestRow, 'the whole directory reserves more');
});

test("S6 item 5 (Card P-5): MiMo-V2.6-Flash is sent the site's routing under the S6 plan, S1's elsewhere", () => {
  assert.equal(models.resolveModel(MIMO).routing, models.OPEN_WEIGHT_ROUTING, "S1's routing, unchanged, by default");
  const site = models.resolveModel(MIMO, { siteRouting: true });
  assert.deepEqual(site.params(4000), { max_tokens: 4000, provider: SITE });
  assert.deepEqual(models.resolveModel(MIMO).params(4000), { max_tokens: 4000, provider: { max_price: { prompt: 0.15, completion: 0.6 }, require_parameters: true } });
  // The other models are sent what S1 and S3-C sent them.
  for (const slug of [HAIKU, GLM]) assert.deepEqual(models.resolveModel(slug, { siteRouting: true }).params(4000), models.resolveModel(slug).params(4000), slug);
});

test("S6 item 5 (Card P-5): an endpoint outside the routing's providers is not one a request may land on", () => {
  const site = models.resolveModel(MIMO, { siteRouting: true });
  const ep = (tag, prompt = '0.14') => ({ tag, status: 0, pricing: { prompt, completion: '0.28' }, supported_parameters: ['max_tokens', 'tool_choice', 'tools'] });
  assert.equal(models.endpointEligible(ep('xiaomi/fp8'), site.routing), true);
  assert.equal(models.endpointEligible(ep('cohere'), site.routing), true);
  assert.equal(models.endpointEligible(ep('deepinfra/fp8'), site.routing), false, 'a provider the site does not allow');
  assert.equal(models.endpointEligible(ep('deepinfra/fp8'), models.OPEN_WEIGHT_ROUTING), true, "the control: S1's routing allows it");
  assert.equal(models.endpointEligible(ep('xiaomi/fp8', '0.2'), site.routing), false, 'above the price ceiling');
  // The bound prices only the allowed providers' endpoints and the ceilings.
  const pricings = models.reservationPricings(site, { pricing: { prompt: '0.14', completion: '0.28' } }, [ep('xiaomi/fp8'), ep('deepinfra/fp8', '0.15')]);
  assert.deepEqual(pricings, [{ prompt: '0.14', completion: '0.28' }, { prompt: '0.15', completion: '0.6' }]);
  // The roster check refuses a model whose only endpoints are outside the list.
  const list = { data: [{ id: MIMO, supported_parameters: ['max_tokens', 'tool_choice', 'tools'] }] };
  assert.deepEqual(checkRoster([site], list, 4000, { [MIMO]: [ep('xiaomi/fp8')] }), []);
  assert.equal(checkRoster([site], list, 4000, { [MIMO]: [ep('deepinfra/fp8')] }).length, 1);
});
