// The civicaitools-v2 guidance bundle (hub ADR-0041): the hub file
// `docs/profiles/ai-assisted-analysis/civicaitools-v2/bundle.json`, read from
// this repository beside the civicaitools-v1 bundle it starts from.
//
// WHAT IT PINS (sprint anchor civic-ai-tools#346).
//   - The header: subtype civicaitools-v2, revision 1, its URL at the
//     specification tag the merge kit sets, and ADR-0041 as its decision
//     record. Its version rule and producer are its own; the rest of the
//     header is v1's.
//   - The difference from v1: one entry added, for the trace's
//     `source_selection` span, and eight entries whose text moved (the
//     sources offered, the components, the chooser sentence, `considered`'s
//     values and words, the routing configuration's values and absence
//     rule, the load span's two sentences that named a v1 group, and the
//     search span's absence rule). Every other entry is v1's byte for byte.
//   - The never-carried list: v1's entries in v1's order, with one rule
//     changed, `consent.perSourceStates`'s, where the sentence on the reason
//     values is replaced and the sentences before and after it are v1's.
//     Every other never-carried entry is v1's byte for byte.
//   - No v1 sentence that is false of a v2 record is carried.
//   - The narrowing step: the span's entry names the model that made it,
//     `considered` has words for the rule `fast-model-selection`, version 1,
//     and the cap sentence holds for a capped run. No entry names a
//     `routing.step` attribute.
//   - v1 does not move: its bytes stay at revision 6's digest.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const PROFILES = join(REPO_ROOT, 'docs', 'profiles', 'ai-assisted-analysis');
const V1_PATH = join(PROFILES, 'civicaitools-v1', 'bundle.json');
const V2_PATH = join(PROFILES, 'civicaitools-v2', 'bundle.json');
const V2_MD_PATH = join(PROFILES, 'civicaitools-v2', 'bundle.md');
const ADR_FILE = '0041-civicaitools-v2-producer-profile-subtype.md';
const ADR_README_PATH = join(REPO_ROOT, 'docs', 'adr', 'README.md');
const SPEC_PATH = join(REPO_ROOT, 'docs', 'architecture', 'typed-standards-specification.md');

// --- The revision -------------------------------------------------------------------------

const SUBTYPE = 'ai-assisted-analysis/civicaitools-v2';
const REVISION = 1;
const REVISION_DATE = '2026-12-20';
const SPEC_TAG = 'v0.1.20-typed-standards-spec';
const REVISION_URL = `https://raw.githubusercontent.com/npstorey/civic-ai-tools/${SPEC_TAG}/docs/profiles/ai-assisted-analysis/civicaitools-v2/bundle.json`;
const DECISION_RECORD = `https://github.com/npstorey/civic-ai-tools/blob/main/docs/adr/${ADR_FILE}`;
const V1_SHA256 = 'e1f6ddf5255f7cc9b172ac9077457df93624f37c2224b7a0a61d82fc0f128a19';

const SELECTION_ID = 'trace.selectionSpan.requestModel';

/** The entries whose text moved from v1, and the members that moved in each. */
const MOVED: Record<string, string[]> = {
  'composition.sourcesOffered': ['values', 'absent', 'sentence'],
  'composition.components': ['values'],
  'composition.routing': ['sentence'],
  'composition.considered': ['values', 'sentence'],
  'composition.routingConfiguration': ['values', 'absent'],
  'trace.loadSpan.operationType': ['sentence'],
  'trace.loadSpan.loadOutcome': ['sentence'],
  'trace.searchSpan.operationType': ['absent'],
};

/** The never-carried entries whose text moved from v1, and the members that moved in each. */
const NEVER_CARRIED_MOVED: Record<string, string[]> = {
  'consent.perSourceStates': ['rule'],
};

/** The header members v2 states for itself; every other header member is v1's. */
const OWN_HEADER = ['subtype', 'displayName', 'revision', 'date', 'decisionRecord', 'url', 'versionRule', 'producer'];

/** v1 phrases that are false of a v2 record; none is carried into v2. */
const NOT_CARRIED = [
  'Requested, not loaded',
  'when this revision was written',
  'the manifest\'s, not the inventory\'s',
  'this site has no words for',
  'stays v1',
  '(reader-off, not-consented)',
];

// --- Readers ------------------------------------------------------------------------------

interface BundleField {
  id: string;
  path: string;
  values: string;
  absent: string;
  carriedBy: string;
  sentence: string;
  class: 'shows' | 'may-show' | 'never-invents';
}

interface Bundle {
  subtype: string;
  displayName: string;
  revision: number;
  date: string;
  decisionRecord: string;
  url: string;
  fields: BundleField[];
  neverCarried: Array<{ id: string; fact: string; rule: string }>;
  [member: string]: unknown;
}

function read(path: string): Bundle {
  return JSON.parse(readFileSync(path, 'utf8')) as Bundle;
}

function field(bundle: Bundle, id: string): BundleField {
  const entry = bundle.fields.find((f) => f.id === id);
  assert.ok(entry, `the bundle has an entry ${id}`);
  return entry;
}

/** A row of `bundle.md`'s header table: `| <label> | <value> |`. */
function bundleMdRow(label: string): string {
  const row = readFileSync(V2_MD_PATH, 'utf8')
    .split('\n')
    .find((line) => line.startsWith(`| ${label} |`));
  assert.ok(row, `bundle.md has a "${label}" row`);
  return row.slice(`| ${label} |`.length).replace(/\|\s*$/, '').trim();
}

/**
 * The difference between v1 and v2, entry by entry: v2's entries are v1's in v1's order with
 * the selection span's entry before the load span's; the moved entries differ in exactly the
 * listed members; every other entry is v1's. The never-carried list has v1's ids in v1's order;
 * the moved never-carried entries differ in exactly the listed members, and every other
 * never-carried entry is v1's.
 */
function assertDifference(v1: Bundle, v2: Bundle): void {
  const v1Ids = v1.fields.map((f) => f.id);
  const v2Ids = v2.fields.map((f) => f.id);
  assert.deepEqual(v2Ids.filter((id) => !v1Ids.includes(id)), [SELECTION_ID], 'added');
  assert.deepEqual(v1Ids.filter((id) => !v2Ids.includes(id)), [], 'removed');
  const expectedOrder = [...v1Ids];
  expectedOrder.splice(v1Ids.indexOf('trace.loadSpan.operationType'), 0, SELECTION_ID);
  assert.deepEqual(v2Ids, expectedOrder, 'order');
  const moved: Record<string, string[]> = {};
  for (const before of v1.fields) {
    const after = field(v2, before.id);
    const members = (Object.keys(before) as Array<keyof BundleField>).filter((k) => before[k] !== after[k]);
    assert.deepEqual(Object.keys(after), Object.keys(before), `${before.id}: members`);
    if (members.length > 0) moved[before.id] = members;
  }
  assert.deepEqual(moved, MOVED, 'moved');
  assert.deepEqual(v2.neverCarried.map((e) => e.id), v1.neverCarried.map((e) => e.id), 'neverCarried ids');
  const neverCarriedMoved: Record<string, string[]> = {};
  for (const before of v1.neverCarried) {
    const after = v2.neverCarried.find((e) => e.id === before.id);
    assert.ok(after, `neverCarried ${before.id}`);
    assert.deepEqual(Object.keys(after), Object.keys(before), `neverCarried ${before.id}: members`);
    const members = (Object.keys(before) as Array<keyof typeof before>).filter((k) => before[k] !== after[k]);
    if (members.length > 0) neverCarriedMoved[before.id] = members;
  }
  assert.deepEqual(neverCarriedMoved, NEVER_CARRIED_MOVED, 'neverCarried moved');
}

/** The number of times each phrase occurs in the text. */
function phraseCounts(text: string, phrases: string[]): Record<string, number> {
  return Object.fromEntries(phrases.map((p) => [p, text.split(p).length - 1]));
}

// --- The header ---------------------------------------------------------------------------

test('civicaitools-v2 bundle: the header states the subtype, revision 1, its URL at the v0.1.20 spec tag and ADR-0041', () => {
  const v2 = read(V2_PATH);
  assert.equal(v2.subtype, SUBTYPE);
  assert.equal(v2.displayName, 'Civic AI Tools profile, v2');
  assert.equal(v2.revision, REVISION);
  assert.equal(v2.date, REVISION_DATE);
  assert.equal(v2.url, REVISION_URL);
  assert.equal(v2.decisionRecord, DECISION_RECORD);
  assert.ok(existsSync(join(REPO_ROOT, 'docs', 'adr', ADR_FILE)), 'ADR-0041 exists');
});

test('civicaitools-v2 bundle: every other header member is v1\'s', () => {
  const v1 = read(V1_PATH);
  const v2 = read(V2_PATH);
  assert.deepEqual(Object.keys(v2), Object.keys(v1));
  for (const member of Object.keys(v1)) {
    if (OWN_HEADER.includes(member) || member === 'fields' || member === 'neverCarried') continue;
    assert.deepEqual(v2[member], v1[member], member);
  }
  assert.deepEqual((v2.contentProfiles as { admits: string[] }).admits, ['datHere', 'default']);
});

test('civicaitools-v2 bundle: the version rule and the producer are v2\'s own, and name ADR-0041', () => {
  const v1 = read(V1_PATH);
  const v2 = read(V2_PATH);
  const versionRule = v2.versionRule as string;
  const producer = v2.producer as string;
  assert.notEqual(versionRule, v1.versionRule);
  assert.notEqual(producer, v1.producer);
  assert.ok(versionRule.startsWith('The subtype name carries the major: this subtype is named civicaitools-v2 because'));
  assert.ok(versionRule.includes('stays v2 and moves the digest'));
  assert.ok(versionRule.includes('(ADR-0041; ADR-0038 section 2)'));
  assert.ok(producer.includes('As planned for this producer, every new record of it, full-text or hash-only, declares this subtype'));
  assert.ok(producer.includes('no record is re-labelled'));
  assert.ok(!producer.includes('Every new record of this producer'), 'v1\'s unconditional sentence is not carried');
});

// --- The difference from v1 ---------------------------------------------------------------

test('civicaitools-v2 bundle: v2 is v1 with the selection span\'s entry added, eight entries moved and one never-carried rule moved', () => {
  const v1 = read(V1_PATH);
  const v2 = read(V2_PATH);
  assert.equal(v1.fields.length, 60);
  assert.equal(v2.fields.length, 61);
  assert.equal(v1.neverCarried.length, 8);
  assert.equal(v2.neverCarried.length, 8);
  assertDifference(v1, v2);
});

test('civicaitools-v2 bundle: the difference assertion fails on an entry left out, one added, a carried entry changed, and a carried never-carried entry changed (decoy)', () => {
  const v1 = read(V1_PATH);
  const v2 = read(V2_PATH);
  const fewer = { ...v2, fields: v2.fields.filter((f) => f.id !== SELECTION_ID) };
  const more = { ...v2, fields: [...v2.fields, { ...v2.fields[0]!, id: 'composition.extra' }] };
  const changed = {
    ...v2,
    fields: v2.fields.map((f) => (f.id === 'civic.packId' ? { ...f, sentence: `${f.sentence} ` } : f)),
  };
  const neverCarriedChanged = {
    ...v2,
    neverCarried: v2.neverCarried.map((e) => (e.id === 'consent.account' ? { ...e, rule: `${e.rule} ` } : e)),
  };
  const neverCarriedUnmoved = {
    ...v2,
    neverCarried: v2.neverCarried.map((e) => v1.neverCarried.find((b) => b.id === e.id)!),
  };
  assert.throws(() => assertDifference(v1, fewer), assert.AssertionError);
  assert.throws(() => assertDifference(v1, more), assert.AssertionError);
  assert.throws(() => assertDifference(v1, changed), assert.AssertionError);
  assert.throws(() => assertDifference(v1, neverCarriedChanged), assert.AssertionError);
  assert.throws(() => assertDifference(v1, neverCarriedUnmoved), assert.AssertionError);
});

test('civicaitools-v2 bundle: consent.perSourceStates\'s never-carried rule replaces only v1\'s sentence on the reason values', () => {
  const before = read(V1_PATH).neverCarried.find((e) => e.id === 'consent.perSourceStates')!.rule;
  const after = read(V2_PATH).neverCarried.find((e) => e.id === 'consent.perSourceStates')!.rule;
  // v1's rule is: its first sentence, the sentence on the reason values, then the sentences on
  // the notebook text. v2 keeps the first and the last part byte for byte.
  const head = 'Never enters a record as a field. ';
  const tail = before.slice(before.indexOf('A record\'s notebook text'));
  assert.ok(before.startsWith(head) && tail.length > 0);
  assert.ok(after.startsWith(head), 'the first sentence is v1\'s');
  assert.ok(after.endsWith(` ${tail}`), 'the notebook sentences are v1\'s');
  const replaced = after.slice(head.length, after.length - tail.length - 1);
  assert.ok(!replaced.includes('(reader-off, not-consented)'));
  assert.ok(replaced.startsWith('For a source the AI was shown or loaded, sourcesOffered[].reason states the state\'s effect on the run (not-consented)'));
  assert.ok(replaced.includes('a source the reader had turned off when the run began is neither shown to the AI nor loaded'));
  assert.ok(replaced.endsWith('reason still admits the value reader-off; no run of this producer states it on a record of this subtype.'));
});

test('civicaitools-v2 bundle: carries none of the v1 phrases that are false of a v2 record, each of which v1 holds (decoy)', () => {
  const v1Counts = phraseCounts(readFileSync(V1_PATH, 'utf8'), NOT_CARRIED);
  for (const phrase of NOT_CARRIED) assert.ok(v1Counts[phrase]! > 0, `v1 holds "${phrase}"`);
  assert.equal(v1Counts['(reader-off, not-consented)'], 1, 'v1 holds the reason phrase once, in the never-carried list');
  const v2Counts = phraseCounts(readFileSync(V2_PATH, 'utf8'), NOT_CARRIED);
  assert.deepEqual(v2Counts, Object.fromEntries(NOT_CARRIED.map((p) => [p, 0])));
});

test('civicaitools-v2 bundle: sourcesOffered\'s values state listedBy\'s three values and what each means', () => {
  const values = field(read(V2_PATH), 'composition.sourcesOffered').values;
  assert.ok(values.includes('{ sourceId, alias, reason, listedBy }'));
  assert.ok(values.includes('one of shortlist, search, builder.'));
  assert.ok(values.includes('shortlist: the source was on the first list, and a rule that calls no model listed it'));
  assert.ok(values.includes('a first list shown whole, with no narrowing step, is all shortlist.'));
  assert.ok(values.includes('builder: the source was on the first list because a narrowing step, a model\'s, kept it there; for this producer that step is the rule fast-model-selection'));
  assert.ok(values.includes('search: the source was not on the first list, and a find_source call returned it.'));
  assert.ok(field(read(V2_PATH), 'composition.sourcesOffered').absent.includes('An entry with no listedBy says nothing about what listed its source'));
});

// --- The narrowing step -------------------------------------------------------------------

test('civicaitools-v2 bundle: the source_selection span\'s entry names the model that made the narrowing step', () => {
  const entry = field(read(V2_PATH), SELECTION_ID);
  assert.equal(entry.path, 'trace.resourceSpans[].scopeSpans[].spans[name="source_selection"].attributes[key="gen_ai.request.model"]');
  assert.equal(entry.class, 'shows');
  assert.ok(entry.sentence.includes('\'Narrowed the list of sources shown to the AI: {model}\''));
  assert.ok(entry.sentence.includes('\'from a source list that {model} narrowed, given by {router component id} {version}\''));
  assert.ok(entry.sentence.includes('\'Tried to narrow the list of sources shown to the AI, and did not: {model}\''));
  assert.ok(entry.values.includes('one of selected, failed.'));
  assert.ok(entry.values.includes('The span is not an llm_inference span'));
  assert.ok(entry.absent.includes('the record does not name the model that made that step'));
  assert.equal(entry.carriedBy, `No fixture or published record carries it at ${REVISION_DATE}.`);
});

test('civicaitools-v2 bundle: considered has words for fast-model-selection, version 1, and its phrase names the cap', () => {
  const sentence = field(read(V2_PATH), 'composition.considered').sentence;
  assert.ok(sentence.includes('For fast-model-selection, version 1: \'A first step narrowed the list before the AI began. The AI could search for the other sources set up on the site that ran this question, less any turned off for it.\''));
  assert.ok(sentence.includes('For fast-model-selection, version 1: \'a first step that narrowed the list to {cap} sources at most, before the AI began\''));
  assert.ok(sentence.includes('\'a first step that narrowed the list before the AI began\''), 'the phrase with no number cap');
  const values = field(read(V2_PATH), 'composition.considered').values;
  assert.ok(values.includes('fast-model-selection is the sources a narrowing step kept'));
  assert.ok(values.includes('directory-set\'s is 1, reader-picked\'s is 1 and fast-model-selection\'s is 1.'));
  assert.ok(values.includes('the model is named on the trace\'s source_selection span (see trace.selectionSpan.requestModel)'));
});

test('civicaitools-v2 bundle: a capped run\'s cap sentence is true of it, and the routing configuration names the rule that cuts the list', () => {
  const entry = field(read(V2_PATH), 'composition.routingConfiguration');
  assert.ok(!entry.values.includes('no rule of the router cuts the list'));
  assert.ok(entry.values.includes('As planned for this producer: rule fast-model-selection, version 1, on a run whose list a narrowing step shortened, with cap the most sources the step could keep, a positive whole number'));
  assert.ok(entry.values.includes('Under that rule cap is the most the first list could hold, not the number it held: that number is considered.listed.'));
  assert.ok(entry.sentence.includes('for a number: \'The first list of sources was limited to {cap}.\''));
  // Read the cap phrase from the bundle and fill it for a run capped at 25: it reads cap and no
  // other key, so it states the most the list could hold and never the number it held.
  const phrase = /for a number: '([^']*)'/.exec(entry.sentence);
  assert.ok(phrase, 'the sentence has words for a number cap');
  assert.equal(entry.sentence.split('for a number: ').length - 1, 1, 'one phrase for a number cap');
  assert.deepEqual(phrase[1]!.match(/\{[^}]*\}/g), ['{cap}'], 'the phrase reads cap and no other key');
  assert.equal(phrase[1]!.replace('{cap}', '25'), 'The first list of sources was limited to 25.');
});

test('civicaitools-v2 bundle: no entry names a routing.step attribute', () => {
  const bytes = readFileSync(V2_PATH, 'utf8');
  assert.equal(bytes.split('routing.step').length - 1, 0);
});

// --- The files that name it ---------------------------------------------------------------

test('civicaitools-v2 bundle: bundle.md and specification Appendices E and G name the file\'s own SHA-256, and the specification and ADR index name the subtype', () => {
  const v2 = read(V2_PATH);
  const digest = createHash('sha256').update(readFileSync(V2_PATH)).digest('hex');
  assert.equal(bundleMdRow('SHA-256 of `bundle.json`'), `\`${digest}\``);
  assert.equal(bundleMdRow('URL'), `\`${v2.url}\``);
  assert.ok(bundleMdRow('Revision').startsWith(`${v2.revision}, dated ${v2.date}`), bundleMdRow('Revision'));
  const spec = readFileSync(SPEC_PATH, 'utf8');
  assert.ok(spec.includes(`\n- **2026-12-20** — Producer-profile subtype patch revision (v0.1.20; decision record [ADR-0041](../adr/${ADR_FILE})`), 'Appendix G records the revision at the tag the URL names');
  assert.ok(spec.includes(`(SHA-256 \`${digest}\`)`), 'Appendix E records the digest');
  assert.ok(spec.includes(`is at revision 1, at this revision's tag, SHA-256 \`${digest}\`. It has sixty-one entries:`), 'Appendix G records the digest and the count');
  assert.equal(spec.split(digest).length - 1, 2, 'the digest is stated twice in the specification');
  assert.ok(spec.includes('| `ai-assisted-analysis/civicaitools-v2` | `"datHere"`, `"default"` |'), 'the 8.6 row');
  assert.ok(readFileSync(ADR_README_PATH, 'utf8').includes(`| [0041](${ADR_FILE}) |`), 'the ADR index row');
});

test('civicaitools-v2 bundle: the civicaitools-v1 bundle stays at revision 6\'s bytes', () => {
  assert.equal(createHash('sha256').update(readFileSync(V1_PATH)).digest('hex'), V1_SHA256);
});
