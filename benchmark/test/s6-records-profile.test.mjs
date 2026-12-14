// S6 (hub #346), GA3's rulings carried into the records' kit
// (benchmark/records/s6-records.mjs) and the profile's page
// (docs/profiles/scripted-recomputation/routing-yardstick/profile.md):
//
//   - the page holds D6's adopted text whole: its quoted block is 22 lines
//     whose SHA-256 is the adopted text's, and its header says what the page
//     is and is not;
//   - the page's Source sentence cites the conformance check by the two
//     public comments on hub #346 that reported and adopted it, not by the
//     hash of a file the hub does not hold;
//   - each record's `summary` string is pinned: record 1's names meta.json's
//     spentUsd, which it pins, and states no figure; record 2's names the two
//     files the scorer reads;
//   - the run command keeps its preregistered placeholders, which the adopted
//     text describes.
//
// Before the work is built each test fails at an assertion: the page is
// absent, and neither summary string is the one pinned here.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const KIT = new URL('../records/s6-records.mjs', import.meta.url);
const PAGE = new URL('../../docs/profiles/scripted-recomputation/routing-yardstick/profile.md', import.meta.url);

/** D6's adopted text (GA3, hub #346 comment 7680714690): its 22 lines, each
 *  ending in a newline, hash to this. */
const ADOPTED_TEXT_SHA256 = 'f3da01ea603999d23a9e9529dd7346fc3718d3c22c6f497a73ec5d16c34058f7';

const RUN_SUMMARY =
  "The run record of the S6 benchmark round: it fingerprints the round's rows.jsonl, byte for byte, and pins the plan, the calibration file, meta.json, the contact ledger and the preregistration by SHA-256. A rerun sends new requests and returns other bytes. What the run spent is meta.json's spentUsd, which this record pins by SHA-256.";
const RECOMPUTATION_SUMMARY =
  "The recomputation record of the S6 benchmark round: it fingerprints the scorer's summary of the run's rows; running the scorer's command over rows.jsonl and meta.json recomputes it byte for byte.";

const files = {
  rows: Buffer.from('{"key":"a"}\n'),
  meta: Buffer.from('{"runId":"x","openWeight":"z-ai/glm-5.3-flash","spentUsd":"1.25","startedAt":"2026-12-12T15:23:42.707Z"}\n'),
  ledger: Buffer.from('# ledger\n'),
  summary: Buffer.from('{"runId":"x"}\n'),
  plan: Buffer.from('{}\n'),
  calibration: Buffer.from('{}\n'),
  preregistration: Buffer.from('# S6\n'),
};

test("GA3 D6: the profile's page holds the adopted text byte for byte", () => {
  assert.ok(existsSync(PAGE), 'docs/profiles/scripted-recomputation/routing-yardstick/profile.md exists');
  const lines = readFileSync(PAGE, 'utf8').split('\n');
  const first = lines.findIndex((l) => l.startsWith('>'));
  assert.ok(first > 0, 'the page has a header above a quoted block');
  let end = first;
  while (end < lines.length && lines[end].startsWith('>')) end += 1;
  const block = lines.slice(first, end);
  assert.equal(block.length, 22, 'the quoted block is 22 lines');
  assert.ok(lines.slice(end).every((l) => !l.startsWith('>')), 'the page has one quoted block');
  const text = `${block.join('\n')}\n`;
  assert.equal(createHash('sha256').update(text).digest('hex'), ADOPTED_TEXT_SHA256);
  // The control: one changed byte gives another hash.
  assert.notEqual(createHash('sha256').update(text.replace('byte for byte', 'byte-for-byte')).digest('hex'), ADOPTED_TEXT_SHA256);
  const header = lines.slice(0, first).join('\n');
  assert.match(header, /describes the hub's records of the S6 round under this subtype name, adopted at GA3 \(hub #346 comment\s+7680714690\); it is not a subtype registered in the specification or in verify-core, and it adds no specification rule\./);
  assert.ok(header.includes('benchmark/runs/2026-12-12/records/'), 'the header names where the packages are kept (D3 = A)');
  assert.ok(header.includes('`script-run`'), 'the header names the capture label (D2 = A)');
});

/** A sentence as a pattern that holds however the page wraps its lines. */
const wrapped = (sentence) =>
  new RegExp(sentence.split(' ').map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'));

const SOURCE_SENTENCE =
  "**Source.** The text below is GA3's ruling D6 = B, adopted whole: the preregistration's draft of the profile's text (`benchmark/preregistration/s6.md`, \"The two signed records\") with the changes the conformance check of the records' kit proposed (reported on hub #346, comment 7680552439; adopted at GA3, comment 7680714690), the judgment call included.";

test("GA3 D6: the page's Source sentence cites the conformance check by its public comments", () => {
  const page = readFileSync(PAGE, 'utf8');
  assert.match(page, wrapped(SOURCE_SENTENCE));
  assert.ok(!page.includes('0ce18bff'), 'the page cites no hash of a file the hub does not hold');
});

test("GA3: each record's summary string, pinned", async () => {
  const kit = await import(KIT.href);
  const records = kit.buildRecords({ ...files, commit: 'a'.repeat(40), inputsHash: 'b'.repeat(64) });
  assert.equal(records.run.summary, RUN_SUMMARY);
  assert.equal(records.recomputation.summary, RECOMPUTATION_SUMMARY);
  // Record 1 names where the spend is and states no figure, though meta.json holds one.
  assert.ok(!/\d+\.\d+/.test(records.run.summary), 'no figure in record 1');
  assert.ok('meta.json' in records.run.queries[0].arguments.sha256, 'record 1 pins meta.json');
  // Record 2 names the two files it pins.
  assert.deepEqual(Object.keys(records.recomputation.queries[0].arguments.sha256), ['rows.jsonl', 'meta.json']);
  // The run command keeps its preregistered placeholders (the adopted text: "written as placeholders").
  assert.equal(records.run.prompt, 'node benchmark/runner/run.mjs --plan benchmark/runner/plans/s6.json --open-weight z-ai/glm-5.3-flash --calibration <file> --cap <CAP minus 2>');
  assert.equal(records.run.captureMethod, 'script-run', 'D2 = A: the default');
});
