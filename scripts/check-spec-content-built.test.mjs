// Self-test for scripts/check-spec-content-built.mjs.
//
// The three statements of the built `content/*` list are pinned here verbatim
// from the hub commit this revision branched from, so the check is shown on
// the text the specification carried before `content/host/v1` was ratified:
//
//   git show 8b4349f:docs/architecture/typed-standards-specification.md | sed -n '205p;262p;374p'
//
// specDoc() places them under the headings they sit under (§6.2, §7.1 inside
// its mermaid fence, §7.4), and rewrites them where a test needs a different
// list, so each failure mode is driven in isolation.
//
// Run: node --test scripts/check-spec-content-built.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  EXPECTED_BUILT,
  SPEC_PATH,
  STATEMENTS,
  checkContentBuilt,
  parseDiagram,
  parseMarkedList,
  runContentBuiltCheck,
} from './check-spec-content-built.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..');

/** VERBATIM: 8b4349f line 205. */
const BASE_LINE_205 = "- **`content/*` namespace** *(normative)*: The top-level type family for **standalone assertions** — nodes whose payloads do NOT carry `targetNodeId`. Sub-types include `content/analysis/v1` (built; the content type of the AI-Assisted Analysis Producer Profile's output and of the `scripted-recomputation` Producer Profile's output, §8.7.5), `content/layout/v1` (built; §8.14), `content/claim/v1`, `content/question/v1`, `content/evidence/v1`, `content/host/v1`, `content/hostPolicy/v1`, `content/hostTermsOfUse/v1`, `content/tool/v1` (reserved name-only).";

/** VERBATIM: 8b4349f line 262. */
const BASE_LINE_262 = " CONTENT[\"content/* family<br/>(standalone assertions —<br/>no targetNodeId on payload;<br/>'content/analysis/v1' and 'content/layout/v1' = built;<br/>typed-content sub-types — claim / question / evidence — reserved;<br/>host / hostPolicy / hostTermsOfUse / tool sub-types reserved per Q22)\"]:::partial";

/** VERBATIM: 8b4349f line 374. */
const BASE_LINE_374 = "**Q36 ratified sub-type table.** The v0.1 attestation sub-type table — `attestation/withdraws/v1`, `attestation/reinstates/v1`, `attestation/supersedes/v1`, `attestation/revises/v1`, `attestation/publishes/v1`, `attestation/locatedAt/v1`, `attestation/corroborates/v1`, `attestation/contradicts/v1`, `attestation/endorses/v1`, `attestation/wasDerivedFrom/v1`, `attestation/answersQuestion/v1`, `attestation/supportedBy/v1`, `attestation/opposedBy/v1`, `attestation/certifies/v1`, `attestation/evaluates/v1`, `attestation/conforms/v1` — is ratified with three explicit refinements: `extractsTo` merges into `wasDerivedFrom` (with `AnalyticalDerivation` as the content-shape variant when source is untyped and target is typed); `endorses` and `corroborates` stay distinct sub-types (peer attestation vs. institutional endorsement carries meaningfully different signal); and Q38 resolves with `locatedAt` suffices, no `copyOf` sub-type. Each sub-type declares its authorization rule (`publisher-only`, `any-with-binding`, or `specific-role-required`) and its payload shape; the full table lives in §8.12 of this specification. Corresponding ratified `content/*` sub-types are `content/analysis/v1` (built — the legacy and datHere content shapes both map to it), `content/layout/v1` (built — a page layout, §8.14), `content/claim/v1` / `content/question/v1` / `content/evidence/v1` (reserved name-only — promotion gated on first typed-content producer), `content/host/v1` / `content/hostPolicy/v1` / `content/hostTermsOfUse/v1` (reserved name-only per [Q22](open-questions.md#q22--host-as-typeable-subject--host-self-attestation-shape)), and `content/tool/v1` (reserved name-only).";

const TWO = ['content/analysis/v1', 'content/layout/v1'];

/** The three base lines, with `content/host/v1` marked built in each, as a revision would write them. */
const HOST_205 = BASE_LINE_205.replace(
  '`content/evidence/v1`, `content/host/v1`, ',
  '`content/evidence/v1`, `content/host/v1` (built; §8.15), ',
);
const HOST_262 = BASE_LINE_262.replace(
  "'content/analysis/v1' and 'content/layout/v1' = built;",
  "'content/analysis/v1', 'content/layout/v1' and 'content/host/v1' = built;",
);
const HOST_374 = BASE_LINE_374.replace(
  '`content/host/v1` / `content/hostPolicy/v1` / `content/hostTermsOfUse/v1` (reserved',
  '`content/host/v1` (built — a host declaring itself, §8.15), `content/hostPolicy/v1` / `content/hostTermsOfUse/v1` (reserved',
);

/** A document holding the three statements under their headings. */
function specDoc({ g = BASE_LINE_205, d = BASE_LINE_262, q = BASE_LINE_374, extra = '' } = {}) {
  return [
    '# Typed Standards Specification',
    '',
    '### 6.2 Glossary',
    '',
    g,
    '',
    '### 6.3 Disambiguated terms',
    '',
    '### 7.1 Layered shape',
    '',
    '```mermaid',
    'flowchart TB',
    d,
    '```',
    '',
    '### 7.4 Two-family taxonomy — one structural primitive, content/* and attestation/*',
    '',
    q,
    extra,
    '',
    '### 7.5 The QEC sub-ontology within content/*',
    '',
  ].join('\n');
}

const kinds = (r) => r.violations.map((v) => v.kind).sort();

test('the pinned base lines: each statement marks the same two sub-types as built', () => {
  const r = checkContentBuilt(specDoc(), TWO);
  assert.deepEqual(r.violations, []);
  assert.deepEqual(r.statements.map((s) => s.id), STATEMENTS.map((s) => s.id));
  for (const s of r.statements) assert.deepEqual(s.built, TWO, s.label);
});

test('RED ON THE BASE: the pinned base lines fail against EXPECTED_BUILT, naming content/host/v1', () => {
  assert.deepEqual(EXPECTED_BUILT, ['content/analysis/v1', 'content/layout/v1', 'content/host/v1']);
  const r = checkContentBuilt(specDoc());
  assert.deepEqual(kinds(r), ['expected-mismatch']);
  assert.match(r.violations[0].message, /marks 2 sub-types as built, expected 3; not marked built: content\/host\/v1/);
});

test('GREEN: all three statements marking content/host/v1 built pass', () => {
  const r = checkContentBuilt(specDoc({ g: HOST_205, d: HOST_262, q: HOST_374 }));
  assert.deepEqual(r.violations, []);
  for (const s of r.statements) assert.deepEqual([...s.built].sort(), [...EXPECTED_BUILT].sort(), s.label);
});

test('A STATEMENT LEFT BEHIND FAILS — the diagram, then the Q36 paragraph', () => {
  const d = checkContentBuilt(specDoc({ g: HOST_205, q: HOST_374 }));
  assert.deepEqual(kinds(d), ['statements-disagree']);
  assert.equal(d.violations[0].statement, 'diagram');
  const q = checkContentBuilt(specDoc({ g: HOST_205, d: HOST_262 }));
  assert.deepEqual(kinds(q), ['statements-disagree']);
  assert.equal(q.violations[0].statement, 'q36');
});

test('the glossary alone moved: both other statements disagree, and the expectation holds', () => {
  const r = checkContentBuilt(specDoc({ g: HOST_205 }));
  assert.deepEqual(kinds(r), ['statements-disagree', 'statements-disagree']);
});

test('a sub-type marked built that the expectation does not name fails', () => {
  const g = HOST_205.replace('`content/claim/v1`, ', '`content/claim/v1` (built; §8.11), ');
  const q = HOST_374.replace('`content/claim/v1` / `content/question/v1` / `content/evidence/v1` (reserved', '`content/claim/v1` (built — a claim), `content/question/v1` / `content/evidence/v1` (reserved');
  const d = HOST_262.replace("and 'content/host/v1' = built", "'content/host/v1' and 'content/claim/v1' = built");
  const r = checkContentBuilt(specDoc({ g, d, q }));
  assert.deepEqual(kinds(r), ['expected-mismatch']);
  assert.match(r.violations[0].message, /marked built, not expected: content\/claim\/v1/);
});

test('parseMarkedList: " / " groups share the marker written after the last member', () => {
  const p = parseMarkedList('`content/a/v1` / `content/b/v1` (built; x), `content/c/v1` (reserved), and `content/d/v1` (built — y).');
  assert.equal(p.ok, true);
  assert.deepEqual(p.all, ['content/a/v1', 'content/b/v1', 'content/c/v1', 'content/d/v1']);
  assert.deepEqual(p.built, ['content/a/v1', 'content/b/v1', 'content/d/v1']);
  const base = parseMarkedList(BASE_LINE_374.slice(BASE_LINE_374.indexOf('Corresponding ratified')));
  assert.deepEqual(base.built, TWO);
  assert.equal(base.all.length, 9);
});

test('parseDiagram reads the one clause that ends "= built", and refuses none or two', () => {
  assert.deepEqual(parseDiagram(BASE_LINE_262).built, TWO);
  assert.equal(parseDiagram(BASE_LINE_262.replace(' = built;', ';')).ok, false);
  assert.equal(parseDiagram(BASE_LINE_262.replace('reserved;', '= built;')).ok, false);
});

test('A STATEMENT THE CHECK EXPECTS BUT CANNOT FIND FAILS', () => {
  const noMarker = checkContentBuilt(specDoc({ q: BASE_LINE_374.replace('**Q36 ratified sub-type table.**', '**The Q36 table.**') }), TWO);
  assert.deepEqual(kinds(noMarker), ['statement-not-found']);
  const noOpen = checkContentBuilt(specDoc({ g: BASE_LINE_205.replace('Sub-types include ', 'They are ') }), TWO);
  assert.deepEqual(kinds(noOpen), ['statement-unparseable']);
  const noSection = checkContentBuilt(specDoc().replace('### 7.1 Layered shape', '### 7.1 Shape'), TWO);
  assert.deepEqual(kinds(noSection), ['section-not-found']);
  const twice = checkContentBuilt(specDoc({ extra: `\n${BASE_LINE_374}` }), TWO);
  assert.deepEqual(kinds(twice), ['statement-ambiguous']);
});

test('a duplicated entry fails', () => {
  const g = BASE_LINE_205.replace('`content/claim/v1`, ', '`content/claim/v1`, `content/claim/v1`, ');
  assert.deepEqual(kinds(checkContentBuilt(specDoc({ g }), TWO)), ['duplicate']);
});

test('the live specification: every statement is found and parses', () => {
  const source = readFileSync(join(repoRoot, SPEC_PATH), 'utf8');
  const r = checkContentBuilt(source);
  const structural = r.violations.filter((v) => !['statements-disagree', 'expected-mismatch'].includes(v.kind));
  assert.deepEqual(structural, []);
  assert.equal(r.statements.length, STATEMENTS.length);
});

test('an unreadable target fails rather than passing quietly', () => {
  const r = runContentBuiltCheck(repoRoot, 'docs/architecture/does-not-exist.md');
  assert.equal(r.ok, false);
  assert.deepEqual(kinds(r), ['unreadable']);
});
