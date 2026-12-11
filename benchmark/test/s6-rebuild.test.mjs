// S6 (hub #346; benchmark/preregistration/s6.md, runner item 2, "The
// rebuild"): the round's requests rebuild byte for byte at the commit under
// test.
//
// The router, which composes every request, is outside the inputs' hash, so
// the digests of the requests that do not depend on the run's own selections
// are committed as fixtures/s6-request-digests.json, built at the round's
// tree with the plan's date (S3-C's method, s1-rebuild.test.mjs: a body's
// digest is the SHA-256 of its JSON): each question's read by each selecting
// model (steps `builder-100-reads-haiku` and `builder-100-reads-mimo`), and
// each question's first request of `flat-100` by each of its three models.
// The ruled and third-shape rows' first requests carry the run's own
// selections, so they are not known before the run. This test rebuilds the
// same requests here, with no network, and holds each digest equal to the
// fixture's.
//
// THE CONTROL. Run directly with another date,
//   node benchmark/test/s6-rebuild.test.mjs --today 2026-11-17
// every digest differs from the fixture's while each body's length is
// unchanged: the digests carry the date. With --write the rebuild writes the
// fixture.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { canonicalJson, sha256Hex } from '@typedstandards/civic-typed-router';
import { load } from './load.mjs';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const FIXTURE = 'benchmark/test/fixtures/s6-request-digests.json';
const PLAN = 'benchmark/runner/plans/s6.json';
const at = process.argv.indexOf('--today');
const plan = JSON.parse(readFileSync(join(REPO, PLAN), 'utf8'));
const TODAY = at === -1 ? plan.today : process.argv[at + 1];
const sha = (s) => createHash('sha256').update(s).digest('hex');

/** The digests and lengths of the requests the fixture keys, rebuilt with `today`. */
async function rebuild(today) {
  const { createSession } = await load('runner/session.mjs');
  const { selectionBody, builderBody } = await load('runner/requests.mjs');
  const { resolveModel, HAIKU_SLUG } = await load('runner/models.mjs');
  const routerPackage = JSON.parse(readFileSync(join(REPO, 'packages/civic-typed-router/package.json'), 'utf8'));
  const role = (x) => (x === 'main' || x === 'builder' ? HAIKU_SLUG : x === 'openWeight' ? plan.models.openWeight : x);
  const digests = {};
  const lengths = {};
  for (const step of plan.steps.filter((s) => s.role === 'builder' || s.config === 'flat-100')) {
    const inventory = JSON.parse(readFileSync(join(REPO, step.inventory), 'utf8'));
    const questions = JSON.parse(readFileSync(join(REPO, step.questions), 'utf8')).questions;
    const session = await createSession({ inventory, configName: step.config, today, routerPackage, inventoryHash: sha256Hex(canonicalJson(inventory)) });
    for (const spec of step.models) {
      const m = resolveModel(role(spec), { siteRouting: true });
      for (const q of questions) {
        const body = step.role === 'builder' ? builderBody(session.full, m, q) : selectionBody(session.full, m, q);
        const json = JSON.stringify(body);
        const key = `${step.id}|${m.slug}|${q.id}|${step.role === 'builder' ? 'read' : 'first'}`;
        digests[key] = sha(json);
        lengths[key] = json.length;
      }
    }
  }
  return { digests, lengths };
}

if (process.argv.includes('--write')) {
  const { digests } = await rebuild(TODAY);
  const sorted = Object.fromEntries(Object.keys(digests).sort().map((k) => [k, digests[k]]));
  writeFileSync(join(REPO, FIXTURE), `${JSON.stringify(sorted, null, 2)}\n`);
  console.log(`wrote ${FIXTURE}: ${Object.keys(sorted).length} digests`);
} else {
  test(`S6 item 2: the round's reads and flat-100's first requests rebuild at this commit${TODAY === plan.today ? ' byte for byte, with the plan’s date' : `, with ${TODAY}: the control`}`, async () => {
    const fixture = JSON.parse(readFileSync(join(REPO, FIXTURE), 'utf8'));
    const keys = Object.keys(fixture);
    // 149 reads by each of two selecting models, and 149 first requests by each of three models.
    assert.equal(keys.length, 745);
    assert.equal(keys.filter((k) => k.endsWith('|read')).length, 298);
    assert.equal(keys.filter((k) => k.endsWith('|first')).length, 447);
    const { digests, lengths } = await rebuild(TODAY);
    assert.deepEqual(Object.keys(digests).sort(), [...keys].sort(), 'the same requests are rebuilt');
    if (TODAY === plan.today) {
      assert.deepEqual(keys.filter((k) => digests[k] !== fixture[k]), [], 'each digest equals the fixture’s');
    } else {
      const { lengths: base } = await rebuild(plan.today);
      assert.deepEqual(keys.filter((k) => digests[k] === fixture[k]), [], `with ${TODAY}, every digest differs from the fixture's`);
      assert.deepEqual(keys.filter((k) => lengths[k] !== base[k]), [], "each body's length is unchanged");
      console.log(`# control: ${TODAY}: ${keys.length} of ${keys.length} digests differ; every length equal`);
    }
  });
}
