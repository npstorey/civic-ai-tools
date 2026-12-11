// S6 (hub #346; benchmark/preregistration/s6.md, "The questions and their
// gold"): benchmark/questions/labelling-s6.md records the real hundred's two
// labellings, and benchmark/questions/labelling-s6/100.json keeps the first
// labelling's file, as the posted tree fixed it.
//
//   - the second labeller's two files, reproduced byte for byte, hash to the
//     sizes and values the record states;
//   - the agreement the record states is the comparison's, and its two
//     disagreements are the comparison's;
//   - the first labelling's file, kept under labelling-s6/, is
//     benchmark/questions/100.json byte for byte: no label changed after the
//     labels were fixed, and its canonicalJson SHA-256 is the one posted;
//   - the kept copy is outside the inputs' hash (a subfolder of
//     benchmark/questions/), and no other file stands beside it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { canonicalJson, sha256Hex } from '@typedstandards/civic-typed-router';
import { coveredPaths } from '../runner/input-hash.mjs';
import { fileURLToPath } from 'node:url';

const at = (rel) => new URL(`../${rel}`, import.meta.url);
const REPO = fileURLToPath(new URL('../../', import.meta.url));
const sha = (s) => createHash('sha256').update(s).digest('hex');
const POSTED = '9ff7b549e9ad320440ccd0fd229f5402c1eea21928eb75123ddfdb131a888cb7';

function record() {
  assert.ok(existsSync(at('questions/labelling-s6.md')), 'benchmark/questions/labelling-s6.md exists');
  return readFileSync(at('questions/labelling-s6.md'), 'utf8');
}

/** A reproduced file: the block after "`name`:", and the size and hash the
 *  record's table states. A file with no final line break is followed by
 *  one added before the fence, which is not part of it. */
function reproduced(text, name) {
  const open = `\`${name}\`:\n\n\`\`\`json\n`;
  const start = text.indexOf(open);
  assert.ok(start >= 0, `the record reproduces ${name}`);
  const from = start + open.length;
  const block = text.slice(from, text.indexOf('```', from));
  const row = new RegExp(`\\| \`${name.replace('.', '\\.')}\` \\|[^|]*\\| (\\d+) \\| \`([0-9a-f]{64})\` \\|`).exec(text);
  assert.ok(row, `the record states ${name}'s size and hash`);
  const [size, hash] = [Number(row[1]), row[2]];
  const bytes = sha(block) === hash ? block : block.slice(0, -1);
  assert.equal(Buffer.byteLength(bytes), size, `${name}: its size`);
  assert.equal(sha(bytes), hash, `${name}: its sha256`);
  return JSON.parse(bytes);
}

test("S6: labelling-s6.md reproduces the second labeller's files byte for byte, and states their agreement", () => {
  const text = record();
  const labels = reproduced(text, 'labels.json');
  const compare = reproduced(text, 'compare.json');
  assert.equal(Object.keys(labels).length, 149);
  assert.equal(compare.compared, 149);
  assert.equal(compare.agree, 147);
  assert.ok(text.includes('**147 of the 149 labels agree**'));
  assert.deepEqual(compare.disagreements.map((d) => d.id), ['q47', 'q49']);
  // The resolutions: the first labeller's labels, which 100.json holds.
  const file = JSON.parse(readFileSync(at('questions/100.json'), 'utf8'));
  for (const d of compare.disagreements) assert.deepEqual(file.questions.find((q) => q.id === d.id).acceptable, d.first, `${d.id}: the first labeller's label`);
  // The comparison's other questions: the two labellings' labels are one label.
  const key = (sets) => JSON.stringify(sets.map((s) => [...s].sort().join(',')).sort());
  const differ = file.questions.filter((q) => key(q.acceptable) !== key(labels[q.id].acceptable)).map((q) => q.id);
  assert.deepEqual(differ, ['q47', 'q49']);
  for (const id of ['q47', 'q49']) assert.ok(text.includes(`| ${id} |`), `the record's table names ${id}`);
});

test("S6: labelling-s6/100.json is the first labelling's file, and 100.json is it byte for byte", () => {
  record();
  assert.ok(existsSync(at('questions/labelling-s6/100.json')), 'benchmark/questions/labelling-s6/100.json exists');
  const kept = readFileSync(at('questions/labelling-s6/100.json'));
  assert.ok(kept.equals(readFileSync(at('questions/100.json'))), 'no label changed after the labels were fixed');
  assert.equal(sha256Hex(canonicalJson(JSON.parse(kept.toString('utf8')))), POSTED, "the canonicalJson SHA-256 posted with the fixed tree");
  assert.deepEqual(readdirSync(at('questions/labelling-s6')), ['100.json']);
  // Outside the inputs' hash: the walk takes the top level of questions/ only.
  const covered = coveredPaths(REPO);
  assert.ok(covered.includes('benchmark/questions/100.json'), 'the control: the gold is hashed');
  assert.ok(!covered.some((p) => p.startsWith('benchmark/questions/labelling-s6/')), 'the kept copy is not');
});
