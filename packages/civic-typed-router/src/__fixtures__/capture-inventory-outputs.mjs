#!/usr/bin/env node
// Writes `inventory-outputs-<version>.json`: the SHA-256 of every output of a
// PUBLISHED router (`inventory-outputs.mjs`) over each frozen inventory, as
// the hub released it and with the invented entry of `example-source.mjs`
// held. `src/unmoved.test.ts` holds this package's source to them.
//
//   npm pack @typedstandards/civic-typed-router@0.13.2   (in an empty directory)
//   tar xzf typedstandards-civic-typed-router-0.13.2.tgz
//   node capture-inventory-outputs.mjs <the .tgz> <the unpacked package/> [--out <file>]
//
// It imports the package at the path given and reads this directory; no
// network, no clock. The same package gives the same bytes.

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { exampleHeldEntry, withExample } from './example-source.mjs';
import { bytesOf, FROZEN_INVENTORIES, outputsOf } from './inventory-outputs.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const [tarball, unpacked, flag, out] = process.argv.slice(2);
if (!tarball || !unpacked || (flag !== undefined && (flag !== '--out' || !out))) {
  console.error('usage: node capture-inventory-outputs.mjs <the .tgz> <the unpacked package/> [--out <file>]');
  process.exit(2);
}

const { name, version } = JSON.parse(readFileSync(join(unpacked, 'package.json'), 'utf8'));
const router = await import(pathToFileURL(resolve(unpacked, 'dist', 'index.js')).href);
const hashesOf = async (doc) => Object.fromEntries(Object.entries(await outputsOf(router, doc)).map(([output, value]) => [output, router.sha256Hex(bytesOf(value))]));

const inventories = {};
for (const [inventory, hash] of Object.entries(FROZEN_INVENTORIES)) {
  const doc = JSON.parse(readFileSync(join(HERE, 'inventories', `${inventory}.json`), 'utf8'));
  if (router.sha256Hex(router.canonicalJson(doc)) !== hash) throw new Error(`inventories/${inventory}.json does not hash to ${hash}`);
  inventories[inventory] = { released: await hashesOf(doc), withHeldExample: await hashesOf(withExample(doc, router, exampleHeldEntry(router))) };
}
const captured = { package: name, version, tarballSha1: createHash('sha1').update(readFileSync(tarball)).digest('hex'), inventories };
writeFileSync(out ?? join(HERE, `inventory-outputs-${version}.json`), `${JSON.stringify(captured, null, 1)}\n`);
