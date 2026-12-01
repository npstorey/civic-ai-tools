#!/usr/bin/env node
/**
 * check-spec-content-built.mjs — zero-dependency check of which `content/*`
 * sub-types the Typed Standards Specification marks as built, and that every
 * statement of that list agrees.
 *
 * WHY THIS EXISTS. The specification states its built `content/*` sub-types
 * in three places: the §6.2 glossary's `content/*` namespace entry, the §7.1
 * diagram's `content/*` node, and the §7.4 "Q36 ratified sub-type table"
 * paragraph. A sub-type moves from reserved to built by a revision that
 * changes all three (the v0.1.12 revision did it for `content/layout/v1`).
 * The hub's other specification checks read the `attestation/*` table only
 * (scripts/check-spec-subtype-table.mjs) and the installed verifier's
 * `attestation/*` set (scripts/check-verifier-subtype-set.mjs); nothing read
 * the `content/*` list. This script is the instrument for the revision that
 * ratifies `content/host/v1` (ADR-0040, specification v0.1.18).
 *
 * WHAT IT CHECKS.
 *  (a) Each statement is located by its section heading and the words that
 *      open it, and must be found exactly once. A missing, repeated or
 *      unparseable statement fails.
 *  (b) The §6.2 list is the reference. Every other statement's built list
 *      must equal it.
 *  (c) The §6.2 list must equal EXPECTED_BUILT, the built list this revision
 *      ratifies. This is the one list the file names, and the part that is red
 *      on a specification that has not yet ratified a sub-type the list names.
 *      A later revision that builds another sub-type changes EXPECTED_BUILT in
 *      the same change.
 *
 * HOW "BUILT" IS READ. In the glossary entry and the Q36 paragraph, a URI is
 * built when the text after it opens with " (built". URIs joined by " / "
 * share the marker written after the last of them. In the diagram, the built
 * URIs are the quoted ones in the clause that ends "= built".
 *
 * BLIND SPOTS, STATED. Order is not compared, only membership. A restatement
 * of the list elsewhere in the document is not found. Whether a built
 * sub-type has its own section, and whether a verifier registers it, are not
 * checked here.
 *
 * Zero dependencies: Node built-ins only.
 * Run: node scripts/check-spec-content-built.mjs [--root <dir>] [--file <path>]
 * Self-test: node --test scripts/check-spec-content-built.test.mjs
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import process from 'node:process';

/** The one document this check governs, relative to the repo root. */
export const SPEC_PATH = 'docs/architecture/typed-standards-specification.md';

/** The built `content/*` sub-types this revision of the specification ratifies. */
export const EXPECTED_BUILT = ['content/analysis/v1', 'content/layout/v1', 'content/host/v1'];

/**
 * Where each statement of the built list lives. `section` is a heading's level
 * and the start of its text; `marker` is how the statement's line begins once
 * leading spaces are removed; `open`, when given, is where the list starts
 * within that line. The first entry is the reference.
 */
export const STATEMENTS = [
  {
    id: 'glossary',
    label: '§6.2 glossary, `content/*` namespace entry',
    section: { level: 3, title: '6.2 Glossary' },
    marker: '- **`content/*` namespace**',
    form: 'marked-list',
    open: 'Sub-types include ',
  },
  {
    id: 'diagram',
    label: '§7.1 diagram, `content/*` family node',
    section: { level: 3, title: '7.1 Layered shape' },
    marker: 'CONTENT["content/* family',
    form: 'diagram',
  },
  {
    id: 'q36',
    label: '§7.4 "Q36 ratified sub-type table" paragraph',
    section: { level: 3, title: '7.4 Two-family taxonomy' },
    marker: '**Q36 ratified sub-type table.**',
    form: 'marked-list',
    open: 'Corresponding ratified `content/*` sub-types are ',
  },
];

const HEADING_RE = /^(#{1,6}) (.+)$/;
const FENCE_RE = /^\s*(```|~~~)/;
const URI_RE = /`(content\/[A-Za-z]+\/v\d+)`/g;
const QUOTED_URI_RE = /'(content\/[A-Za-z]+\/v\d+)'/g;

/** Split a document into lines, marking which sit inside a fenced code block. */
export function scanLines(source) {
  const text = source.charCodeAt(0) === 0xfeff ? source.slice(1) : source;
  let fenced = false;
  return text.split('\n').map((raw, i) => {
    const isFence = FENCE_RE.test(raw);
    const inFence = fenced || isFence;
    if (isFence) fenced = !fenced;
    return { text: raw.replace(/\r$/, ''), line: i + 1, inFence };
  });
}

/**
 * The line range [start, end) of the one section whose heading (outside code
 * fences) has this level and begins with this title; the section ends at the
 * next heading of the same or a higher level.
 */
export function findSection(lines, { level, title }) {
  const heads = [];
  lines.forEach((l, index) => {
    if (l.inFence) return;
    const m = HEADING_RE.exec(l.text);
    if (m) heads.push({ level: m[1].length, title: m[2].trim(), index });
  });
  const want = `${'#'.repeat(level)} ${title}`;
  const hits = heads.filter((h) => h.level === level && h.title.startsWith(title));
  if (hits.length !== 1) {
    return {
      ok: false,
      kind: hits.length === 0 ? 'section-not-found' : 'section-ambiguous',
      message: hits.length === 0 ? `no heading "${want}…" found` : `${hits.length} headings match "${want}…"`,
    };
  }
  const start = hits[0].index;
  const next = heads.find((h) => h.index > start && h.level <= level);
  return { ok: true, start, end: next ? next.index : lines.length };
}

/**
 * Built URIs from a list that marks each entry: a URI is built when the text
 * after it opens with " (built"; URIs joined by " / " take the marker of the
 * last URI in their group. Returns { ok, all, built } or { ok: false, message }.
 */
export function parseMarkedList(text) {
  const matches = [...text.matchAll(URI_RE)];
  if (matches.length === 0) return { ok: false, message: 'no `content/<noun>/v<N>` URI found in the list' };
  const after = matches.map((m, i) => {
    const from = m.index + m[0].length;
    const to = i + 1 < matches.length ? matches[i + 1].index : text.length;
    return text.slice(from, to);
  });
  const built = new Array(matches.length).fill(false);
  for (let i = matches.length - 1; i >= 0; i -= 1) {
    if (after[i].startsWith(' (built')) built[i] = true;
    else if (/^\s*\/\s*$/.test(after[i]) && i + 1 < matches.length) built[i] = built[i + 1];
  }
  const all = matches.map((m) => m[1]);
  return { ok: true, all, built: all.filter((_, i) => built[i]) };
}

/** Built URIs from the diagram's node: the quoted URIs of the clause that ends "= built". */
export function parseDiagram(text) {
  const clauses = text.split(/<br\/>|;/).filter((c) => /= built\s*$/.test(c.trim()));
  if (clauses.length !== 1) {
    return { ok: false, message: `expected one clause ending "= built", found ${clauses.length}` };
  }
  const built = [...clauses[0].matchAll(QUOTED_URI_RE)].map((m) => m[1]);
  if (built.length === 0) return { ok: false, message: 'the "= built" clause names no quoted `content/*` URI' };
  return { ok: true, all: built, built };
}

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const dupes = (a) => a.filter((x, i) => a.indexOf(x) !== i);

/**
 * Check the specification's text. Returns { statements, violations }, where each
 * statement is { id, label, line, built } once located and parsed.
 */
export function checkContentBuilt(source, expected = EXPECTED_BUILT) {
  const lines = scanLines(source);
  const statements = [];
  const violations = [];

  for (const spec of STATEMENTS) {
    const section = findSection(lines, spec.section);
    if (!section.ok) {
      violations.push({ kind: section.kind, statement: spec.id, message: `${spec.label}: ${section.message}` });
      continue;
    }
    const hits = lines.slice(section.start, section.end).filter((l) => l.text.trimStart().startsWith(spec.marker));
    if (hits.length !== 1) {
      violations.push({
        kind: hits.length === 0 ? 'statement-not-found' : 'statement-ambiguous',
        statement: spec.id,
        message: `${spec.label}: ${hits.length} lines in its section open with ${JSON.stringify(spec.marker)}`,
      });
      continue;
    }
    const { text, line } = hits[0];
    let body = text;
    if (spec.open) {
      const at = text.indexOf(spec.open);
      if (at < 0) {
        violations.push({
          kind: 'statement-unparseable',
          statement: spec.id,
          message: `${spec.label} (line ${line}): no ${JSON.stringify(spec.open)}`,
        });
        continue;
      }
      body = text.slice(at + spec.open.length);
    }
    const parsed = spec.form === 'diagram' ? parseDiagram(body) : parseMarkedList(body);
    if (!parsed.ok) {
      violations.push({ kind: 'statement-unparseable', statement: spec.id, message: `${spec.label} (line ${line}): ${parsed.message}` });
      continue;
    }
    const repeated = dupes(parsed.all);
    if (repeated.length > 0) {
      violations.push({
        kind: 'duplicate',
        statement: spec.id,
        message: `${spec.label} (line ${line}) names ${[...new Set(repeated)].join(', ')} more than once`,
      });
    }
    statements.push({ id: spec.id, label: spec.label, line, built: parsed.built });
  }

  const ref = statements.find((s) => s.id === STATEMENTS[0].id);
  if (ref) {
    for (const s of statements) {
      if (s === ref || sameSet(s.built, ref.built)) continue;
      violations.push({
        kind: 'statements-disagree',
        statement: s.id,
        message:
          `${s.label} (line ${s.line}) marks [${s.built.join(', ')}] as built; ` +
          `${ref.label} (line ${ref.line}) marks [${ref.built.join(', ')}]`,
      });
    }
    if (!sameSet(ref.built, expected)) {
      const missing = expected.filter((x) => !ref.built.includes(x));
      const extra = ref.built.filter((x) => !expected.includes(x));
      violations.push({
        kind: 'expected-mismatch',
        statement: ref.id,
        message:
          `${ref.label} (line ${ref.line}) marks ${ref.built.length} sub-types as built, expected ${expected.length}` +
          (missing.length ? `; not marked built: ${missing.join(', ')}` : '') +
          (extra.length ? `; marked built, not expected: ${extra.join(', ')}` : ''),
      });
    }
  }
  return { statements, violations };
}

/** Run the check over the specification. Returns { relPath, statements, violations, ok }. */
export function runContentBuiltCheck(repoRoot, relPath = SPEC_PATH, expected = EXPECTED_BUILT) {
  let source;
  try {
    source = readFileSync(resolve(repoRoot, relPath), 'utf8');
  } catch (err) {
    return {
      relPath,
      statements: [],
      violations: [{ kind: 'unreadable', message: `cannot read ${relPath}: ${err.message}` }],
      ok: false,
    };
  }
  const { statements, violations } = checkContentBuilt(source, expected);
  return { relPath, statements, violations, ok: violations.length === 0 };
}

function main() {
  const args = process.argv.slice(2);
  let repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  let file = SPEC_PATH;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--root' && args[i + 1]) repoRoot = resolve(args[(i += 1)]);
    else if (args[i] === '--file' && args[i + 1]) file = args[(i += 1)];
    else {
      console.error('usage: check-spec-content-built.mjs [--root <dir>] [--file <path>]');
      process.exit(2);
    }
  }

  const { relPath, statements, violations, ok } = runContentBuiltCheck(repoRoot, file);
  console.log(relPath);
  const failing = new Set(violations.map((v) => v.statement).filter(Boolean));
  for (const s of statements) {
    console.log(`  ${failing.has(s.id) ? 'FAIL' : 'OK  '} ${s.label} (line ${s.line}): ${s.built.length} built — ${s.built.join(', ')}`);
  }
  console.log(`  expected: ${EXPECTED_BUILT.length} built — ${EXPECTED_BUILT.join(', ')}`);
  for (const v of violations) console.log(`  [${v.kind}] ${v.message}`);
  if (!ok) {
    console.error(
      '\nSpec-content-built check FAILED. The §6.2, §7.1 and §7.4 statements of the built ' +
        '`content/*` sub-types must agree, and must name the sub-types EXPECTED_BUILT lists. ' +
        'See scripts/check-spec-content-built.mjs for the rules.',
    );
    process.exit(1);
  }
  console.log('\nSpec-content-built check passed.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main();
}
