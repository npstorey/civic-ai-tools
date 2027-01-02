// Row 5: what the workflow file may do, and the committed list of accepted findings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { checkAccepted } from './lib.mjs';

const at = (path) => new URL(`../../${path}`, import.meta.url);
const file = at('.github/workflows/source-checks.yml');
const text = existsSync(file) ? readFileSync(file, 'utf8') : '';
const code = text.split('\n').filter((l) => l.trim() && !/^\s*#/.test(l)).join('\n');

/** The blocks that start at one depth of indentation, by their key. */
const blocks = (yaml, depth) => Object.fromEntries(
  yaml.split(new RegExp(`^(?= {${depth}}[\\w-])`, 'm')).filter((b) => b.trim())
    .map((b) => [b.trim().split(':')[0], b.trimEnd()]));
const top = blocks(code, 0);
const jobs = blocks((top.jobs ?? '').replace(/^jobs:\n/, ''), 2);
const part = (job, key) => blocks((jobs[job] ?? '').split('\n').slice(1).join('\n'), 4)[key];

test('row 5: it starts on the daily schedule or by hand, and on nothing else', () => {
  assert.equal(top.on, "on:\n  schedule:\n    - cron: '17 13 * * *'\n  workflow_dispatch:");
});

test('row 5: no permission at the top, contents: read in one job and issues: write in the other', () => {
  assert.equal(top.permissions, 'permissions: {}');
  assert.deepEqual(Object.keys(jobs), ['read', 'report']);
  assert.equal(part('read', 'permissions'), '    permissions:\n      contents: read');
  assert.equal(part('report', 'permissions'), '    permissions:\n      issues: write');
  assert.equal(code.match(/permissions:/g).length, 3);
});

test('row 5: no secret, no npm command, no stored credential, and the token on one step only', () => {
  assert.ok(code, 'the workflow exists');
  assert.doesNotMatch(text, /secrets|pull_request/);
  assert.doesNotMatch(code, /\b(npm|npx|yarn|pnpm|corepack)\b/);
  assert.deepEqual(code.match(/uses: .*/g), ['uses: actions/checkout@v7']);
  assert.match(jobs.read, /uses: actions\/checkout@v7\n\s+with:\n\s+persist-credentials: false/);
  assert.equal(code.match(/github\.token|GITHUB_TOKEN|GH_TOKEN/g).length, 2, 'GH_TOKEN: ${{ github.token }}, once');
  assert.match(jobs.report.split(/^ {6}- /m).at(-1), /GH_TOKEN: \$\{\{ github\.token \}\}/);
});

test('row 5: an expression never stands in a shell command, and both jobs run in this repository only', () => {
  const commands = code.split(/^ +(?:- )?run: /m).slice(1).map((c) => c.split(/^ {6}- |^ {2}\w/m)[0]);
  assert.ok(commands.length >= 3);
  for (const c of commands) assert.doesNotMatch(c.split(/^ {8}\w+:/m)[0], /\$\{\{/);
  for (const job of ['read', 'report']) {
    assert.equal(part(job, 'if'), "    if: github.repository == 'npstorey/civic-ai-tools'");
    assert.match(part(job, 'timeout-minutes') ?? '', /\d/);
  }
  assert.match(top.concurrency ?? '', /cancel-in-progress: false/);
});

test('the committed list of accepted findings has the right form', () => {
  assert.ok(Array.isArray(checkAccepted(readFileSync(at('scripts/source-checks/accepted.json'), 'utf8'))));
  const good = { finding: 'correction|a_b|1.0.0|1', reason: 'Read by hand.', date: '2027-01-01' };
  assert.equal(checkAccepted(JSON.stringify([good])).length, 1);
  const bad = [
    { ...good, through: '1.0.0' }, { ...good, finding: 'hand|a_b' }, { ...good, finding: 'hand|a_b|1.0.0', through: '1.0.0' },
    { ...good, date: '2027-02-30' }, { ...good, reason: '' }, { ...good, reason: 'see @x' }, { ...good, more: 1 }, { ...good, finding: 'x|a_b' },
  ];
  for (const b of bad) assert.throws(() => checkAccepted(JSON.stringify([b])), JSON.stringify(b));
  for (const t of ['{}', '', JSON.stringify([good, good])]) assert.throws(() => checkAccepted(t), t);
});
