// The Data Commons entry against the hosted server's v2 tool surface (hub
// issue 255, ruling D1 = A): the router offers three of the server's tools,
// `resolve_entities`, `search_indicators` and `get_observations`, each with
// exactly the arguments the server reads, and the guidance teaches that path.
// `get_variable_metadata`, the server's fourth tool, is not offered.
//
// The server's side is `__fixtures__/data-commons-tools.json`: the three
// tools copied verbatim from a live `tools/list` read on 2026-12-18
// (npstorey/civic-ai-tools-website at dbbc9e87,
// `scripts/fixtures/cv-sources/data-commons/batch-2026-12-18/00-data-commons-tools-list.json`),
// measured equal to datacommonsorg/mixer at f9d6832
// (`internal/server/mcp/v2_types.go`, `instructions/v2/tools/*.md`). The
// fixture is read, never written.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  civicPreambleEntry,
  civicRouter,
  DATA_COMMONS_ENTRY,
  DATA_COMMONS_TOOL_NAMES,
  DATA_COMMONS_TOOLS,
  dataCommonsSkill,
  dataCommonsTools,
} from './index.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const HUB_ROOT = join(HERE, '..', '..', '..');

interface JsonSchema {
  type?: string;
  description?: string;
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  required?: string[];
  additionalProperties?: boolean | JsonSchema;
}
interface ServerTool {
  name: string;
  description: string;
  inputSchema: JsonSchema;
}
const fixture: {
  _meta: {
    source: { repository: string; commit: string; path: string; readOn: string; startedAt: string; sha256: string; listed: string[] };
    upstream: { repository: string; commit: string };
    omitted: string[];
  };
  tools: ServerTool[];
} = JSON.parse(readFileSync(join(HERE, '__fixtures__', 'data-commons-tools.json'), 'utf8'));

const OFFERED = ['resolve_entities', 'search_indicators', 'get_observations'] as const;

const serverTool = (name: string): ServerTool => {
  const tool = fixture.tools.find((t) => t.name === name);
  assert.ok(tool, `the fixture holds ${name}`);
  return tool!;
};
const routerTool = (name: string) => {
  const tool = DATA_COMMONS_TOOLS.find((t) => t.function.name === name);
  assert.ok(tool, `the router's Data Commons entry offers ${name}`);
  return tool!;
};
const routerSchema = (name: string): JsonSchema => routerTool(name).function.parameters as JsonSchema;

/** A schema with every `description` keyword removed, at every depth: what
 *  the server reads, less the words each side writes for the model. */
function shapeOf(schema: JsonSchema): JsonSchema {
  const out: JsonSchema = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === 'description') continue;
    if (key === 'properties') {
      out.properties = Object.fromEntries(Object.entries(value as Record<string, JsonSchema>).map(([k, v]) => [k, shapeOf(v)]));
    } else if ((key === 'items' || key === 'additionalProperties') && value !== null && typeof value === 'object') {
      (out as Record<string, unknown>)[key] = shapeOf(value as JsonSchema);
    } else {
      (out as Record<string, unknown>)[key] = value;
    }
  }
  return out;
}

const sorted = (values: Iterable<string>): string[] => [...values].sort();

// --- The fixture is the 2026-12-18 read ----------------------------------------

test('Data Commons v2: the fixture is the 2026-12-18 tools/list read at website dbbc9e87, agreeing with mixer f9d6832', () => {
  const { source, upstream, omitted } = fixture._meta;
  assert.equal(source.repository, 'npstorey/civic-ai-tools-website');
  assert.equal(source.commit, 'dbbc9e877b01b07792ea1c4b929724002d4956ef');
  assert.equal(source.path, 'scripts/fixtures/cv-sources/data-commons/batch-2026-12-18/00-data-commons-tools-list.json');
  assert.equal(source.readOn, '2026-12-18');
  assert.equal(source.startedAt, '2026-12-18T00:13:36.599Z');
  assert.deepEqual(source.listed, ['get_observations', 'get_variable_metadata', 'resolve_entities', 'search_indicators']);
  assert.equal(upstream.repository, 'datacommonsorg/mixer');
  assert.equal(upstream.commit, 'f9d6832bfd055f3e55b5709f92ff010c44b012e0');
  assert.deepEqual(omitted, ['get_variable_metadata']);
  assert.deepEqual(sorted(fixture.tools.map((t) => t.name)), sorted(OFFERED));
});

// --- Criterion 1: the offered arguments are the server's ------------------------

for (const name of OFFERED) {
  test(`Data Commons v2: ${name} offers exactly the server's arguments, and requires what the server requires`, () => {
    const server = serverTool(name).inputSchema;
    const offered = routerSchema(name);
    const serverProps = Object.keys(server.properties ?? {});
    const offeredProps = Object.keys(offered.properties ?? {});
    assert.deepEqual(
      offeredProps.filter((p) => !serverProps.includes(p)),
      [],
      `${name}: offered arguments the server does not read`,
    );
    assert.deepEqual(
      serverProps.filter((p) => !offeredProps.includes(p)),
      [],
      `${name}: server arguments the router does not offer`,
    );
    assert.deepEqual(sorted(offered.required ?? []), sorted(server.required ?? []), `${name}: required`);
    // Every type, item type, nested object and additionalProperties too.
    assert.deepEqual(shapeOf(offered), shapeOf(server), `${name}: the schema, descriptions aside`);
    // Every argument the router offers is described for the model.
    for (const [prop, schema] of Object.entries(offered.properties ?? {})) {
      assert.ok(typeof schema.description === 'string' && schema.description.length > 0, `${name}.${prop} has a description`);
    }
  });
}

test("Data Commons v2: resolve_entities' entity objects take the server's name and hints, name required", () => {
  const server = serverTool('resolve_entities').inputSchema.properties!.entities!.items!;
  const offered = routerSchema('resolve_entities').properties!.entities!.items!;
  assert.deepEqual(sorted(Object.keys(offered.properties ?? {})), sorted(Object.keys(server.properties ?? {})));
  assert.deepEqual(offered.required, server.required);
  assert.deepEqual(sorted(Object.keys(server.properties ?? {})), ['child_entity_type_hints', 'entity_type_hints', 'name']);
});

// --- Criterion 2: the examples and the words ------------------------------------

/** Every JSON object in `text` that opens with `{ "`, as written. */
function jsonExamples(text: string): string[] {
  const found: string[] = [];
  let from = 0;
  for (;;) {
    const start = text.indexOf('{ "', from);
    if (start < 0) return found;
    let depth = 0;
    let inString = false;
    let end = -1;
    for (let i = start; i < text.length; i++) {
      const c = text[i];
      if (inString) {
        if (c === '\\') i++;
        else if (c === '"') inString = false;
      } else if (c === '"') inString = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) {
        end = i;
        break;
      }
    }
    assert.ok(end > start, `an unclosed example at ${start}: ${text.slice(start, start + 60)}`);
    found.push(text.slice(start, end + 1));
    from = end + 1;
  }
}

for (const name of OFFERED) {
  test(`Data Commons v2: every JSON example in ${name}'s description parses and uses only its server arguments`, () => {
    const server = serverTool(name).inputSchema;
    const examples = jsonExamples(routerTool(name).function.description ?? '');
    assert.ok(examples.length >= 2, `${name} gives at least two examples`);
    for (const text of examples) {
      let value: Record<string, unknown>;
      assert.doesNotThrow(() => (value = JSON.parse(text)), `${name}: the example parses: ${text}`);
      const keys = Object.keys(value!);
      assert.deepEqual(keys.filter((k) => !(k in (server.properties ?? {}))), [], `${name}: ${text} uses only server arguments`);
      for (const required of server.required ?? []) assert.ok(keys.includes(required), `${name}: ${text} carries ${required}`);
      for (const [key, arg] of Object.entries(value!)) {
        const schema = server.properties![key]!;
        if (schema.type === 'array') assert.ok(Array.isArray(arg), `${name}: ${key} is a list in ${text}`);
        if (schema.type === 'string') assert.equal(typeof arg, 'string', `${name}: ${key} is a string in ${text}`);
      }
      if (name === 'resolve_entities') {
        const entityProps = server.properties!.entities!.items!.properties!;
        for (const entity of value!.entities as Record<string, unknown>[]) {
          assert.deepEqual(Object.keys(entity).filter((k) => !(k in entityProps)), [], `resolve_entities: ${JSON.stringify(entity)} uses only the entity's fields`);
          assert.equal(typeof entity.name, 'string');
        }
      }
    }
  });
}

/** The v1 arguments the server no longer reads, as an argument is written:
 *  a JSON key, a code span, `name=`, a `- name:` list item (the form the
 *  descriptions list arguments in), or the word itself where it can only be
 *  an argument (`variable_dcid`, `place_dcid`, `per_search_limit` and
 *  `include_topics` are no English word; `places` is, so it is caught only in
 *  an argument's forms and in the v1 text's "in places is"). */
const OLD_ARGUMENT: { name: string; pattern: RegExp }[] = [
  { name: 'variable_dcid', pattern: /(?<![A-Za-z0-9_])variable_dcid(?![A-Za-z0-9_])/ },
  { name: 'place_dcid', pattern: /(?<![A-Za-z0-9_])place_dcid(?![A-Za-z0-9_])/ },
  { name: 'per_search_limit', pattern: /(?<![A-Za-z0-9_])per_search_limit(?![A-Za-z0-9_])/ },
  { name: 'include_topics', pattern: /(?<![A-Za-z0-9_])include_topics(?![A-Za-z0-9_])/ },
  { name: 'places', pattern: /"places"|'places'|`places`|(?<![A-Za-z0-9_])places\s*=|^\s*-?\s*places:|\bin places is\b|\bplaces argument\b/m },
];

const offeredTexts = (): Record<string, string> => {
  const texts: Record<string, string> = {};
  for (const [label, tools] of [
    ['bare', DATA_COMMONS_TOOLS],
    ['aliased', dataCommonsTools(civicRouter.aliasedView)],
  ] as const) {
    for (const tool of tools) {
      texts[`${label} ${tool.function.name} description`] = tool.function.description ?? '';
      texts[`${label} ${tool.function.name} parameters`] = JSON.stringify(tool.function.parameters);
    }
  }
  texts['the router guidance, bare'] = dataCommonsSkill('records.example.org');
  texts['the router guidance, aliased'] = dataCommonsSkill('records.example.org', civicRouter.aliasedView);
  texts['docs/skills/data-commons.md'] = readFileSync(join(HUB_ROOT, 'docs', 'skills', 'data-commons.md'), 'utf8');
  texts['the preamble entry'] = civicPreambleEntry('data-commons');
  return texts;
};

test('Data Commons v2: no description, schema or guidance names a v1 argument', () => {
  const found: string[] = [];
  for (const [where, text] of Object.entries(offeredTexts())) {
    for (const { name, pattern } of OLD_ARGUMENT) {
      const m = text.match(pattern);
      if (m) found.push(`${where}: ${name} at "${text.slice(Math.max(0, m.index! - 40), m.index! + 40)}"`);
    }
  }
  assert.deepEqual(found, []);
});

test('Data Commons v2: the guidance teaches the v2 path (resolve, then indicators and observations by entity DCID)', () => {
  const docs = readFileSync(join(HUB_ROOT, 'docs', 'skills', 'data-commons.md'), 'utf8');
  for (const [where, text] of [
    ['router', dataCommonsSkill(null)],
    ['docs', docs],
  ] as const) {
    for (const word of [
      'resolve_entities',
      'search_indicators',
      'get_observations',
      'entity_dcids',
      'variable_dcids',
      'child_entity_type_hints',
      'candidate_child_entity_types',
      'child_entity_type_dcid',
      'source_metadata',
      'import_name',
      'provenance_url',
      'Cook County, Illinois, United States',
      // The two phrases the entry's freshnessSource quotes from this text.
      'ACS releases annually',
      'Surface the vintage',
    ]) {
      assert.ok(text.includes(word), `${where}: the guidance names ${word}`);
    }
    assert.doesNotMatch(text, /cannot list a place's children/, `${where}: the v1 limit is gone; the server lists children now`);
    assert.doesNotMatch(text, /get_variable_metadata/, `${where}: names no tool the router does not offer`);
  }
  for (const tool of DATA_COMMONS_TOOLS) {
    assert.doesNotMatch(tool.function.description ?? '', /cannot list a place's children/);
    assert.doesNotMatch(JSON.stringify(tool.function), /get_variable_metadata/, `${tool.function.name} names no tool the router does not offer`);
  }
});

test("Data Commons v2: the router's guidance is docs/skills/data-commons.md, code spans unmarked, the host named", () => {
  const docs = readFileSync(join(HUB_ROOT, 'docs', 'skills', 'data-commons.md'), 'utf8');
  assert.ok(dataCommonsSkill('civicaitools.org') === `\n${docs.replaceAll('`', '')}`, 'the router copy and the source of truth differ');
});

// --- Criterion 3: the routing list and the aliased view --------------------------

test('Data Commons v2: the routing list is the three tools, and the aliased view offers data_commons__resolve_entities', () => {
  assert.deepEqual([...DATA_COMMONS_TOOL_NAMES], ['resolve_entities', 'search_indicators', 'get_observations']);
  assert.deepEqual([...DATA_COMMONS_ENTRY.toolNames], ['resolve_entities', 'search_indicators', 'get_observations']);
  assert.deepEqual(
    DATA_COMMONS_TOOLS.map((t) => t.function.name),
    ['resolve_entities', 'search_indicators', 'get_observations'],
  );
  const aliased = civicRouter.aliasedMcpTools.map((t) => t.function.name);
  for (const name of OFFERED) assert.ok(aliased.includes(`data_commons__${name}`), `the aliased view offers data_commons__${name}`);
  assert.ok(!aliased.includes('data_commons__get_variable_metadata'));
  assert.equal(civicRouter.sourceForAliasedName('data_commons__resolve_entities')?.sourceId, 'data-commons');
  assert.equal(civicRouter.sourceIdForToolName('resolve_entities'), 'data-commons');
  assert.equal(civicPreambleEntry('data-commons').match(/Tools: ([^.]+)\./)?.[1], 'resolve_entities, search_indicators, get_observations');
});
