// The byte-for-byte check against the published 0.16.0 (hub issue 419), over
// inventory version 13 (2026-12-29.1), the last that pins NYC Checkbook at
// 1.6.3: every output a consumer reads from a router built by this source is
// 0.16.0's, but for the outputs named here, each by a stated delta.
//
// `__fixtures__/inventory-outputs-0.16.0.json` holds the published package's
// outputs, by name and SHA-256 (`capture-inventory-outputs.mjs`), with the
// hosted sources' switches off, on, on under a portal lock, on with the U.S.
// Census server, and on with every source.
//
//   1. The loader refuses that inventory as released: it pins 1.6.3, whose
//      tools this package no longer carries.
//   2. With the new pin put in a copy of it, every output is 0.16.0's but for
//      NYC Checkbook's tools, pin and guidance, in the outputs named
//      (`__fixtures__/checkbook-pin.mjs`).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import * as router from './index.ts';
import { atNewPin, checkbookBefore, checkbookMoved } from './__fixtures__/checkbook-pin.mjs';
import { bytesOf, EVERY_SOURCE_ON, outputsOf, PUBLISHED_OVER } from './__fixtures__/inventory-outputs.mjs';

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), '__fixtures__');
const readJson = (...path: string[]) => JSON.parse(readFileSync(join(FIXTURES, ...path), 'utf8'));
type Hashes = Record<string, string>;
const VERSION = '2026-12-29.1';
const PUBLISHED: { version: string; inventories: Record<string, { released: Hashes }> } = readJson('inventory-outputs-0.16.0.json');
const RELEASED = PUBLISHED.inventories[VERSION]!.released;
const FROZEN: router.InventoryDocument = readJson('inventories', `${VERSION}.json`);
const TOOLS = ['us-census', 'nyc-311', 'nyc-council', 'ny-data-registry'].map((id) => `tools/${id}.json`);
const KINDS = router.civicKinds({ toolsFiles: Object.fromEntries(TOOLS.map((path) => [path, readJson('inventories', path)])) });

const ON = ['on', 'locked', 'census on', 'every source on'];
const OFF = ['unset'];

/** Each output's hash with every named text put back into 0.16.0's, and the
 *  outputs that held one, each with the texts it held. */
const readOutputs = (outputs: Record<string, unknown>): { hashes: Hashes; pinned: Record<string, string[]> } => {
  const hashes: Hashes = {};
  const pinned: Record<string, string[]> = {};
  for (const [name, value] of Object.entries(outputs)) {
    const checkbook = checkbookBefore(bytesOf(value), router);
    hashes[name] = router.sha256Hex(checkbook.bytes);
    if (checkbook.places.length > 0) pinned[name] = checkbook.places;
  }
  return { hashes, pinned };
};
/** The names whose value differs, or that one side lacks. */
const differing = (a: Hashes, b: Hashes): string[] => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((name) => a[name] !== b[name]).sort();

test('inventory 2026-12-29.1 as released is refused: it pins NYC Checkbook at 1.6.3', () => {
  assert.equal(PUBLISHED.version, '0.16.0');
  assert.equal(router.sha256Hex(router.canonicalJson(FROZEN)), PUBLISHED_OVER['0.16.0']![VERSION]);
  assert.throws(
    () => router.manifestFromInventory(FROZEN, KINDS),
    (error) => error instanceof router.InventoryLoadError && error.alias === 'nyc_checkbook' && error.field === 'hostings',
  );
});

test("over inventory 2026-12-29.1 with the new pin, every output is the published 0.16.0's, byte for byte, but for NYC Checkbook's tools, pin and guidance", async () => {
  const { hashes, pinned } = readOutputs(await outputsOf(router, atNewPin(FROZEN), KINDS, EVERY_SOURCE_ON));
  assert.ok(Object.keys(hashes).length > 200, 'a control: the outputs were read');
  assert.deepEqual(differing(RELEASED, hashes), []);
  assert.deepEqual(pinned, checkbookMoved({ on: ON, off: OFF }));
});
