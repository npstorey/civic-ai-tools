#!/usr/bin/env node
// Writes `inventory-outputs-<version>.json`: the SHA-256 of every output of a
// PUBLISHED router (`inventory-outputs.mjs`) over each inventory frozen for its
// version (`PUBLISHED_OVER`), as the hub released it and with the invented
// entry of `example-source.mjs` held. `src/unmoved.test.ts` holds this
// package's source to 0.13.2's, `src/nyc-sources.test.ts` to 0.15.0's,
// `src/published-0.16.0.test.ts` to 0.16.0's and
// `src/published-0.17.0.test.ts` to 0.17.0's. From 0.15.0 on, the package is
// given the tools files its inventory names, and more configurations: with
// the U.S. Census server on, and from 0.16.0 on with every source on.
//
//   npm pack @typedstandards/civic-typed-router@<version>   (in an empty directory)
//   tar xzf typedstandards-civic-typed-router-<version>.tgz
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
import { bytesOf, CENSUS_ON, EVERY_SOURCE_ON, outputsOf, PUBLISHED_OVER } from './inventory-outputs.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const [tarball, unpacked, flag, out] = process.argv.slice(2);
if (!tarball || !unpacked || (flag !== undefined && (flag !== '--out' || !out))) {
  console.error('usage: node capture-inventory-outputs.mjs <the .tgz> <the unpacked package/> [--out <file>]');
  process.exit(2);
}

const { name, version } = JSON.parse(readFileSync(join(unpacked, 'package.json'), 'utf8'));
const router = await import(pathToFileURL(resolve(unpacked, 'dist', 'index.js')).href);
if (!Object.hasOwn(PUBLISHED_OVER, version)) throw new Error(`no inventory is frozen for ${version}`);
const MORE = { '0.15.0': CENSUS_ON, '0.16.0': EVERY_SOURCE_ON, '0.17.0': EVERY_SOURCE_ON }[version];
/** The frozen tools files `doc` names, under their paths. */
const toolsFilesOf = (doc) =>
  Object.fromEntries(doc.entries.flatMap(({ toolsRef }) => (toolsRef?.file ? [[toolsRef.file, JSON.parse(readFileSync(join(HERE, 'inventories', toolsRef.file), 'utf8'))]] : [])));
const withMore = (doc) => (MORE ? [router.civicKinds({ toolsFiles: toolsFilesOf(doc) }), MORE] : []);
const hashesOf = async (doc) => Object.fromEntries(Object.entries(await outputsOf(router, doc, ...withMore(doc))).map(([output, value]) => [output, router.sha256Hex(bytesOf(value))]));

const inventories = {};
for (const [inventory, hash] of Object.entries(PUBLISHED_OVER[version])) {
  const doc = JSON.parse(readFileSync(join(HERE, 'inventories', `${inventory}.json`), 'utf8'));
  if (router.sha256Hex(router.canonicalJson(doc)) !== hash) throw new Error(`inventories/${inventory}.json does not hash to ${hash}`);
  inventories[inventory] = { released: await hashesOf(doc), withHeldExample: await hashesOf(withExample(doc, router, exampleHeldEntry(router))) };
}
const captured = { package: name, version, tarballSha1: createHash('sha1').update(readFileSync(tarball)).digest('hex'), inventories };
writeFileSync(out ?? join(HERE, `inventory-outputs-${version}.json`), `${JSON.stringify(captured, null, 1)}\n`);
