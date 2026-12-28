// Guard: no published package declares a Node floor below what one of its locked
// runtime dependencies declares, directly or through another package
// (civic-ai-tools#387). Copied from npstorey/typedstandards
// scripts/engines-floor.test.mjs at ce2781f4; only this comment and the premise
// test differ.
// Run: npm run check:engines-floor
//
// WHAT WAS MEASURED. At 7f98cf81 civic-typed-harness declared `>=18`, while its
// locked canonicalize 5.1.0 (through produce-core and verify-core) declares `>=22`
// and the locked @noble packages `>= 20.19.0`. npm reports EBADENGINE for such an
// install, and refuses it under engine-strict. civic-typed-router declares `>=18`
// and has no runtime dependency, so its floor is its own statement.
//
// WHERE THE VALUES COME FROM. A package's own range is its package.json's; its
// dependencies' ranges are package-lock.json's `engines.node`, each dependency
// found the way Node resolves it (the nearest node_modules, then up), links
// followed to the workspace. The walk takes `dependencies`,
// `optionalDependencies` and the `peerDependencies` the lock installed;
// devDependencies are not a consumer's.
//
// WHAT IS COMPARED. Every Node version the package admits, its dependencies must
// admit: a gap inside a range (`20 || >=22` has one at 21) fails as a low floor does.
// A range this file cannot read throws; it is never skipped.
//
// Blind spot, stated: the lock is this repository's. A consumer's own install can
// resolve a newer in-range dependency with a higher floor.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));

// ---------------------------------------------------------------------------
// The readers

const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const NO_UPPER = [Infinity, 0, 0];

/** An engines range as `[from, to)` version intervals. Reads `*`, `>=X`, `^X` and a bare X, joined by `||`. */
export function intervalsOf(range) {
  return range.split('||').map((part) => {
    if (part.trim() === '*') return [[0, 0, 0], NO_UPPER];
    const m = /^\s*(>=|\^|)\s*v?(\d+)(?:\.(\d+))?(?:\.(\d+))?\s*$/.exec(part);
    if (!m) throw new Error(`an engines range this guard does not read: "${range}"`);
    const [major, minor, patch] = [m[2], m[3] ?? 0, m[4] ?? 0].map(Number);
    if (m[1] === '^' && major === 0) throw new Error(`an engines range this guard does not read: "${range}"`);
    let to = NO_UPPER;
    if (m[1] === '^' || (m[1] === '' && m[3] === undefined)) to = [major + 1, 0, 0];
    else if (m[1] === '' && m[4] === undefined) to = [major, minor + 1, 0];
    else if (m[1] === '') to = [major, minor, patch + 1];
    return [[major, minor, patch], to];
  });
}

/** The lowest version `own` admits and `dependency` does not, as a string; null when there is none. */
export function firstUnmet(own, dependency) {
  const admitted = intervalsOf(dependency);
  const unmet = [];
  for (const [from, to] of intervalsOf(own)) {
    let at = from;
    while (compare(at, to) < 0) {
      const covering = admitted.find(([lo, hi]) => compare(lo, at) <= 0 && compare(at, hi) < 0);
      if (!covering) {
        unmet.push(at);
        break;
      }
      at = covering[1];
    }
  }
  return unmet.length ? unmet.sort(compare)[0].join('.') : null;
}

/** The lock key a dependency of the package at `from` resolves to; undefined if the lock holds none. */
export function resolveIn(packages, from, name) {
  for (let base = from; ; base = base.slice(0, Math.max(base.lastIndexOf('/'), 0))) {
    const key = `${base ? `${base}/` : ''}node_modules/${name}`;
    if (packages[key]) return packages[key].link ? packages[key].resolved : key;
    if (base === '') return undefined;
  }
}

/** Every runtime dependency of the package at `start`, at any depth: its lock key, and the names leading to it. */
export function runtimeDependenciesOf(packages, start) {
  const found = new Map();
  const queue = [{ key: start, via: [] }];
  while (queue.length) {
    const { key, via } = queue.shift();
    const { dependencies, optionalDependencies, peerDependencies } = packages[key];
    for (const name of Object.keys({ ...peerDependencies, ...optionalDependencies, ...dependencies })) {
      const target = resolveIn(packages, key, name);
      if (target === undefined) {
        // npm leaves out an optional dependency for another platform, and an optional peer.
        if (dependencies?.[name] && !optionalDependencies?.[name]) throw new Error(`the lock holds no ${name}, a dependency of ${key}`);
        continue;
      }
      if (target === start || found.has(target)) continue;
      found.set(target, [...via, name]);
      queue.push({ key: target, via: [...via, name] });
    }
  }
  return [...found].map(([key, via]) => ({ key, via }));
}

/** The runtime dependencies that refuse a Node version `own` admits, one line each; [] when there is none. */
export function floorProblems(packages, start, own) {
  return runtimeDependenciesOf(packages, start).flatMap(({ key, via }) => {
    const theirs = packages[key].engines?.node;
    const unmet = theirs === undefined ? null : firstUnmet(own, theirs);
    return unmet === null ? [] : [`${via.join(' > ')} ${packages[key].version} declares "${theirs}", which refuses Node ${unmet}`];
  });
}

// ---------------------------------------------------------------------------
// The readers, driven over samples with the answers written out

test('reader: intervalsOf reads the forms the lock uses, and refuses any other', () => {
  assert.deepEqual(intervalsOf('>= 20.19.0'), [[[20, 19, 0], NO_UPPER]]);
  assert.deepEqual(intervalsOf('^20.19 || 22 || 23.1 || >=24'), [
    [[20, 19, 0], [21, 0, 0]],
    [[22, 0, 0], [23, 0, 0]],
    [[23, 1, 0], [23, 2, 0]],
    [[24, 0, 0], NO_UPPER],
  ]);
  assert.deepEqual(intervalsOf('*'), [[[0, 0, 0], NO_UPPER]]);
  for (const range of ['>=18 <23', '~20.1', '18.x', 'lts', '^0.10', '']) assert.throws(() => intervalsOf(range), /does not read/, range);
});

test('reader: firstUnmet names the lowest version admitted by the first range and not by the second', () => {
  assert.equal(firstUnmet('>=18', '>=22'), '18.0.0');
  assert.equal(firstUnmet('>=20.19', '>= 20.19.0'), null);
  assert.equal(firstUnmet('>=22', '>=18'), null);
  assert.equal(firstUnmet('>=20', '18 || 20 || >=22'), '21.0.0');
  assert.equal(firstUnmet('>=22', '18 || 20 || >=22'), null);
  assert.equal(firstUnmet('>=22', '^20.19.0 || ^22.13.0 || >=24'), '22.0.0');
  assert.equal(firstUnmet('>=22', '^22'), '23.0.0');
});

test('reader: floorProblems follows links, nested copies and chains, and leaves devDependencies out', () => {
  const packages = {
    '': { devDependencies: { tool: '1' } },
    'node_modules/@s/a': { resolved: 'packages/a', link: true },
    'node_modules/@s/b': { resolved: 'packages/b', link: true },
    'node_modules/deep': { version: '1.0.0', engines: { node: '>=22' } },
    'node_modules/mid': { version: '2.0.0', dependencies: { deep: '1' } },
    'node_modules/tool': { version: '3.0.0', engines: { node: '>=24' } },
    'packages/a': { version: '0.1.0', dependencies: { '@s/b': '1', mid: '1' }, devDependencies: { tool: '1' }, engines: { node: '>=18' } },
    'packages/a/node_modules/mid': { version: '1.0.0', engines: { node: '>=16' } },
    'packages/b': { version: '0.2.0', dependencies: { mid: '2' }, optionalDependencies: { absent: '1' }, engines: { node: '>=18' } },
  };
  assert.deepEqual(floorProblems(packages, 'packages/a', '>=18'), [
    '@s/b > mid > deep 1.0.0 declares ">=22", which refuses Node 18.0.0',
  ]);
  assert.deepEqual(floorProblems(packages, 'packages/a', '>=22'), []);
  packages['packages/b'].dependencies.gone = '1';
  assert.throws(() => floorProblems(packages, 'packages/a', '>=22'), /the lock holds no gone, a dependency of packages\/b/);
});

// ---------------------------------------------------------------------------
// The real files

const lock = readJson('package-lock.json').packages;
const published = readdirSync(join(ROOT, 'packages'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => ({ path: `packages/${entry.name}`, manifest: readJson(`packages/${entry.name}/package.json`) }))
  .filter(({ manifest }) => !manifest.private);

test('PREMISE: a published package has a runtime dependency that declares a range, and none has only silent ones', () => {
  const compared = published.map(({ path, manifest }) => {
    const found = runtimeDependenciesOf(lock, path);
    const declaring = found.filter(({ key }) => lock[key].engines?.node);
    if (found.length > 0) assert.ok(declaring.length > 0, `${manifest.name}: no runtime dependency declares a range`);
    return declaring.length;
  });
  assert.ok(compared.some((n) => n > 0), 'no published package under packages/ has a runtime dependency to compare against');
});

for (const { path, manifest } of published) {
  test(`${manifest.name} declares no Node version that a locked runtime dependency refuses`, () => {
    const own = manifest.engines?.node;
    assert.ok(own, `${path}/package.json declares no engines.node`);
    assert.equal(lock[path].engines?.node, own, 'package-lock.json holds another range: run npm install --package-lock-only --ignore-scripts');
    assert.deepEqual(floorProblems(lock, path, own), [], `${path}/package.json declares "${own}"`);
  });
}
