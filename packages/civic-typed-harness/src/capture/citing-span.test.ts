// The citing span (ADR-0033 amendment 7; sprint anchor
// civic-ai-tools-website#837, CV-1 phase CV1b-H, with the seat's ruling
// CV1a-10 = A: the citing step is recorded as a span with an operation type
// of its own).
//
// A `cite_values` call is the site's own step in a run that offers it: the
// model names where each value it will cite stands, as a list of locations
// (`{ citations: [ { call, row, column } ] }`: a call by the number the site
// showed at the start of its result, a row by the number the site showed
// beside it, and a column), and the site answers the call itself. It reads
// each value from the whole result the named call returned, gives it a
// citation number, and refuses a location it cannot read. It is a tool span
// like any other (`mcp_tool_call`), with `tool.operation_type: cite_values`
// and one outcome attribute, `tool.cite_outcome`: `accepted` (the site read a
// value at every location the call named), `partly-accepted` (at least one,
// and refused at least one) or `refused` (none: every location was refused,
// or the call named none the site could read). The locations, the accepted
// and the refused alike, are in `tool.arguments`, as every call's arguments
// are. No source sees the call, so it is read as a load span, a search span
// and a present span are read: no source agent, no data-response entity, no
// `dataSources[]` entry, its position in the walk kept; its activity is
// associated with the platform agent, states no `civic:sourceId`, and states
// `civic:citeOutcome`, last. A citing span with no outcome, an outcome outside
// the three, or carrying `error: true`, `mcp.source`, `mcp.server.id`,
// `mcp.alias`, `mcp.pack_id` or `tool.upstream_name` is refused before any
// node is built: no source, server or pack took part in it.
//
// Every name above (the operation type, the outcome attribute and its three
// values, the term) is RULED: the seat ruled them as drafted at its GO
// (anchor comment 7398226809, ADR-0033 amendment 7), and ruled the tool the
// citing step offers the model `cite_values`, the operation type's own name,
// a bare name (comment 7464358204). The guidance bundle's revision 6 states
// them (hub ADR-0038's amendment of 2026-12-08).
//
// THE BASE (harness 0.16.0, hub 119f5114). No attribute of the step is read,
// and a `cite_values` span is resolved to a source like any other tool span:
// its `mcp.source` tag, else the resolver over its tool name, else the
// fallback `unknown` (capture/provenance.ts:350-355, :400, :656). So an
// untagged step mints the agent `urn:civic-record:mcp-server:unknown` and its
// activity states `civic:sourceId: "unknown"`: a statement, in signed bytes,
// that a data source answered the site's own step. A step tagged with an
// aggregate source mints that source's `dataSources[]` entry.
//
// THE SHAPE THAT CAN FAIL. An untagged step mints no `dataSources[]` entry at
// the base either (the resolver knows no `cite_values`, and `unknown` is in
// no registry), so a dataSources assertion over an untagged step could only
// ever pass. The dataSources tests below drive a step tagged with an
// aggregate source, which the base credits with an entry; the graph refuses
// that tag, and the dataSources walk skips the step without reading it, as it
// skips a present span. Each read-apart assertion has a decoy: the same span
// with `tool.operation_type` `get_data` does mint the agent or the entry.
//
// The names the fix adds are read from the modules by name, so this file
// type-checks on a tree that does not declare them; a missing name fails an
// assertion, not the import.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildProvenanceGraph, CIVICAITOOLS_PROVENANCE_CONFIG } from '../civic/provenance.ts';
import { CIVIC_URN_PREFIX } from '../format/vocabulary.ts';
import { buildDataSources } from '../civic/data-sources.ts';
import * as harnessEntry from '../index.ts';
import * as vocabularyModule from '../format/vocabulary.ts';

interface SpanStub {
  name: string;
  spanId?: string;
  startTimeUnixNano?: string;
  endTimeUnixNano?: string;
  attributes: Array<{ key: string; value: { stringValue?: string; intValue?: string; boolValue?: boolean } }>;
}

type GraphNode = { '@id': string; [k: string]: unknown };

function traceOf(spans: SpanStub[]): Record<string, unknown> {
  return { resourceSpans: [{ scopeSpans: [{ spans }] }] };
}

function attrs(map: Record<string, string>): SpanStub['attributes'] {
  return Object.entries(map).map(([key, stringValue]) => ({ key, value: { stringValue } }));
}

// Fixture convention: synthetic timestamps stay under 13 digits.
const BASE_INPUT = {
  packageId: 'pkg-citing',
  promptHash: 'abc123',
  outputText: 'hello world',
  model: 'openai/gpt-4o',
};

/** The step's arguments: locations only, a call by its number, a row by its
 *  number and a column. The second location names a call the run does not
 *  have, so a step that read these would accept one and refuse one. */
const CITING_ARGUMENTS = {
  citations: [
    { call: 2, row: 1, column: 'count' },
    { call: 9, row: 1, column: 'count' },
  ],
};

/** The three outcomes, as drafted, in their order. */
const CITE_OUTCOME_VALUES = ['accepted', 'partly-accepted', 'refused'];

const vocabulary = vocabularyModule as Record<string, unknown>;
const entry = harnessEntry as Record<string, unknown>;
const CITE_OUTCOME_TERM = 'civic:citeOutcome';
const PRESENT_OUTCOME_TERM = 'civic:presentOutcome';

/** A citing span of outcome `partly-accepted`; `extra` adds or overrides
 *  attributes, and `omit` drops the named ones. */
function citingSpan(spanId: string, extra: Record<string, string> = {}, omit: string[] = []): SpanStub {
  const map: Record<string, string> = {
    'tool.name': 'cite_values',
    'tool.operation_type': 'cite_values',
    'tool.arguments': JSON.stringify(CITING_ARGUMENTS),
    'tool.cite_outcome': 'partly-accepted',
    ...extra,
  };
  for (const key of omit) delete map[key];
  return {
    name: 'mcp_tool_call',
    spanId,
    startTimeUnixNano: '1400000000',
    endTimeUnixNano: '1410000000',
    attributes: attrs(map),
  };
}

/** A span with one attribute written in another OTel value shape. */
function withValue(span: SpanStub, key: string, value: SpanStub['attributes'][number]['value']): SpanStub {
  return { ...span, attributes: [...span.attributes.filter((a) => a.key !== key), { key, value }] };
}

function socrataDataSpan(spanId: string): SpanStub {
  return {
    name: 'mcp_tool_call',
    spanId,
    startTimeUnixNano: '1200000000',
    endTimeUnixNano: '1300000000',
    attributes: attrs({
      'mcp.source': 'socrata',
      'tool.name': 'get_data',
      'tool.operation_type': 'query',
      'tool.arguments': '{"type":"query","portal":"data.cityofnewyork.us","dataset_id":"erm2-nwe9"}',
      'tool.dataset_id': 'erm2-nwe9',
      'tool.portal_domain': 'data.cityofnewyork.us',
      'tool.response_hash': 'a0b1c2',
    }),
  };
}

function mcpAgents(nodes: GraphNode[]): string[] {
  return nodes.filter((n) => n['@id'].startsWith(`${CIVIC_URN_PREFIX}:mcp-server:`)).map((n) => n['@id']);
}

function activityForSpan(nodes: GraphNode[], spanId: string): GraphNode {
  const urn = `${CIVIC_URN_PREFIX}:${BASE_INPUT.packageId}:tool-call:${spanId}`;
  const node = nodes.find((n) => n['@id'] === urn);
  assert.ok(node, `${urn}: the tool-call activity must be on the graph`);
  return node!;
}

function hasKey(node: GraphNode, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(node, key);
}

function nodesOf(trace: Record<string, unknown>): GraphNode[] {
  return buildProvenanceGraph(trace, BASE_INPUT, CIVICAITOOLS_PROVENANCE_CONFIG)['@graph'] as GraphNode[];
}

const PLATFORM_URN = `${CIVIC_URN_PREFIX}:platform:${CIVICAITOOLS_PROVENANCE_CONFIG.platformAgent.id}`;
const NOW = '2026-12-04T00:00:00.000Z';
const SOCRATA_CALL = { name: 'get_data', args: { type: 'query', portal: 'data.cityofnewyork.us', dataset_id: 'erm2-nwe9' } };
const CITING_CALL = { name: 'cite_values', args: { ...CITING_ARGUMENTS } };

// --- Criterion 1: no source agent and no data response for a citing span -------------------

test('CV1b-1 citing span: the term and the three outcomes are declared', () => {
  assert.equal(vocabulary.CIVIC_TERM_CITE_OUTCOME, CITE_OUTCOME_TERM);
  assert.deepEqual(vocabulary.CITE_OUTCOMES, CITE_OUTCOME_VALUES);
});

test('CV1b-1 citing span: an untagged step beside a Socrata call mints one server agent, socrata, and no unknown agent', () => {
  const nodes = nodesOf(traceOf([socrataDataSpan('span-data'), citingSpan('span-citing')]));
  assert.deepEqual(mcpAgents(nodes), [`${CIVIC_URN_PREFIX}:mcp-server:socrata`]);
  assert.equal(JSON.stringify(nodes).includes('"civic:sourceId":"unknown"'), false, 'no node states the source unknown');
});

test('CV1b-1 citing span (decoy): the same span with tool.operation_type get_data mints the unknown agent', () => {
  const nodes = nodesOf(traceOf([socrataDataSpan('span-data'), citingSpan('span-citing', { 'tool.operation_type': 'get_data' })]));
  assert.deepEqual(mcpAgents(nodes), [
    `${CIVIC_URN_PREFIX}:mcp-server:socrata`,
    `${CIVIC_URN_PREFIX}:mcp-server:unknown`,
  ]);
  assert.equal(activityForSpan(nodes, 'span-citing')['civic:sourceId'], 'unknown');
});

test('CV1b-1 citing span: its activity is associated with the platform agent, states no civic:sourceId, and states the outcome, last', () => {
  for (const outcome of CITE_OUTCOME_VALUES) {
    const nodes = nodesOf(traceOf([citingSpan('span-citing', { 'tool.cite_outcome': outcome, 'tool.duration_ms': '2' })]));
    const activity = activityForSpan(nodes, 'span-citing');
    assert.deepEqual(Object.keys(activity), [
      '@id',
      '@type',
      'dcterms:description',
      'prov:used',
      'prov:wasAssociatedWith',
      'prov:startedAtTime',
      'prov:endedAtTime',
      'civic:durationMs',
      CITE_OUTCOME_TERM,
    ], outcome);
    assert.deepEqual(activity['prov:wasAssociatedWith'], { '@id': PLATFORM_URN }, outcome);
    assert.equal(hasKey(activity, 'civic:sourceId'), false, outcome);
    assert.equal(activity[CITE_OUTCOME_TERM], outcome);
    assert.equal(activity['dcterms:description'], 'MCP tool call: cite_values (cite_values)');
    assert.deepEqual(mcpAgents(nodes), [], outcome);
    // The query entity is as for any tool span: it hashes the arguments and names the tool.
    const query = nodes.find((n) => n['@id'].includes(':query:'))!;
    assert.deepEqual(Object.keys(query), ['@id', '@type', 'civic:contentHash', 'civic:toolName', 'civic:operationType', 'dcterms:description']);
    assert.equal(query['civic:operationType'], 'cite_values');
  }
});

test('CV1b-1 citing span: no data-response entity, even when the span carries tool.response_hash', () => {
  const nodes = nodesOf(traceOf([citingSpan('span-citing', { 'tool.response_hash': 'a0c0e0', 'tool.response_rows': '12' })]));
  assert.equal(nodes.some((n) => n['@id'].includes(':data:')), false);
  assert.equal(JSON.stringify(nodes).includes('prov:wasDerivedFrom'), false);
  assert.equal(JSON.stringify(nodes).includes('civic:responseRows'), false);
});

test('CV1b-1 citing span: a load, a search, a present step and a citing step in one run mint no agent among them, and keep their own outcomes', () => {
  const load: SpanStub = {
    name: 'mcp_tool_call',
    spanId: 'span-load',
    startTimeUnixNano: '1100000000',
    endTimeUnixNano: '1110000000',
    attributes: attrs({ 'tool.name': 'load_source', 'tool.operation_type': 'load_source', 'tool.arguments': '{"alias":"socrata"}', 'tool.load_outcome': 'loaded' }),
  };
  const search: SpanStub = {
    name: 'mcp_tool_call',
    spanId: 'span-search',
    startTimeUnixNano: '1050000000',
    endTimeUnixNano: '1060000000',
    attributes: attrs({
      'tool.name': 'find_source',
      'tool.operation_type': 'find_source',
      'tool.arguments': '{"query":"street trees"}',
      'tool.search_outcome': 'searched',
      'tool.search_query': 'street trees',
      'tool.search_hits': '["socrata"]',
    }),
  };
  const present: SpanStub = {
    name: 'mcp_tool_call',
    spanId: 'span-present',
    startTimeUnixNano: '1500000000',
    endTimeUnixNano: '1510000000',
    attributes: attrs({
      'tool.name': 'present_result',
      'tool.operation_type': 'present_result',
      'tool.arguments': '{"result":3,"label":"street_name"}',
      'tool.present_outcome': 'accepted',
    }),
  };
  const nodes = nodesOf(traceOf([search, load, socrataDataSpan('span-data'), citingSpan('span-citing'), present]));
  assert.deepEqual(mcpAgents(nodes), [`${CIVIC_URN_PREFIX}:mcp-server:socrata`]);
  assert.equal(activityForSpan(nodes, 'span-load')['civic:loadOutcome'], 'loaded');
  assert.equal(activityForSpan(nodes, 'span-search')['civic:searchOutcome'], 'searched');
  assert.equal(activityForSpan(nodes, 'span-present')[PRESENT_OUTCOME_TERM], 'accepted');
  assert.equal(activityForSpan(nodes, 'span-citing')[CITE_OUTCOME_TERM], 'partly-accepted');
  for (const id of ['span-load', 'span-search', 'span-present', 'span-citing']) {
    assert.deepEqual(activityForSpan(nodes, id)['prov:wasAssociatedWith'], { '@id': PLATFORM_URN }, id);
  }
  // Each step's term is on its own activity alone.
  assert.equal(nodes.filter((n) => hasKey(n, CITE_OUTCOME_TERM)).length, 1);
  assert.equal(nodes.filter((n) => hasKey(n, PRESENT_OUTCOME_TERM)).length, 1);
  assert.equal(hasKey(activityForSpan(nodes, 'span-citing'), PRESENT_OUTCOME_TERM), false);
  assert.equal(hasKey(activityForSpan(nodes, 'span-present'), CITE_OUTCOME_TERM), false);
});

// --- Criterion 2: the data-source list skips a citing span in place ------------------------

test('CV1b-2 citing span: a step tagged with an aggregate source mints no dataSources entry', () => {
  // The dataSources walk does not check a citing span (as it does not check a
  // present span); the graph refuses the tag (criterion 3).
  const entries = buildDataSources(
    [SOCRATA_CALL, CITING_CALL],
    traceOf([socrataDataSpan('span-data'), citingSpan('span-citing', { 'mcp.source': 'data-commons' })]),
    undefined,
    NOW,
  );
  assert.deepEqual(entries.map((e) => `${e.sourceId}/${e.datasetId ?? ''}`), ['socrata/erm2-nwe9']);
});

test('CV1b-2 citing span (decoy): the same tagged span with tool.operation_type get_data mints the aggregate source\'s entry', () => {
  const entries = buildDataSources(
    [SOCRATA_CALL, CITING_CALL],
    traceOf([socrataDataSpan('span-data'), citingSpan('span-citing', { 'mcp.source': 'data-commons', 'tool.operation_type': 'get_data' })]),
    undefined,
    NOW,
  );
  assert.deepEqual(entries.map((e) => `${e.sourceId}/${e.datasetId ?? ''}`), ['socrata/erm2-nwe9', 'data-commons/']);
});

test('CV1b-2 citing span: a step between two data calls is skipped in place — the call after it still pairs with its own span', () => {
  // The citing span names an aggregate source, so a step read as a data call
  // would mark that source accessed. The third call's tool name resolves to
  // nothing, so its source comes from its own span alone: a walk that dropped
  // the step would pair it with the citing span instead.
  const entries = buildDataSources(
    [SOCRATA_CALL, CITING_CALL, { name: 'boston__search_datasets', args: { query: 'permits' } }],
    traceOf([
      socrataDataSpan('span-data'),
      citingSpan('span-citing', { 'mcp.source': 'data-commons' }),
      { name: 'mcp_tool_call', attributes: attrs({ 'mcp.source': 'boston-opencontext', 'tool.name': 'boston__search_datasets' }) },
    ]),
    undefined,
    NOW,
  );
  assert.deepEqual(
    entries.map((e) => `${e.sourceId}/${e.datasetId ?? ''}`),
    ['socrata/erm2-nwe9', 'boston-opencontext/'],
    'no entry for the step, and the call after it keeps its own span',
  );
});

// --- Criterion 3: a step that does not say how it ended, or names a participant, is refused --

function refusedWith(spanId: string, attribute: string) {
  return (e: unknown) => {
    const err = e as { name?: unknown; spanId?: unknown; attribute?: unknown };
    return e instanceof Error
      && err.name === 'CitingSpanError'
      && err.spanId === spanId
      && err.attribute === attribute
      && (typeof entry.CitingSpanError !== 'function' || e instanceof (entry.CitingSpanError as new (...a: never[]) => Error));
  };
}

function assertRefused(span: SpanStub, attribute: string, label: string): void {
  assert.throws(
    () => buildProvenanceGraph(traceOf([socrataDataSpan('span-data'), span]), BASE_INPUT, CIVICAITOOLS_PROVENANCE_CONFIG),
    refusedWith(span.spanId!, attribute),
    `${label} was not refused`,
  );
}

test('CV1b-3 citing span: CitingSpanError is exported from the package entry', () => {
  assert.equal(typeof entry.CitingSpanError, 'function');
  assert.equal((entry.CitingSpanError as { name?: string }).name, 'CitingSpanError');
});

test('CV1b-3 citing span: an outcome that is absent, or not one of the three, is refused', () => {
  assertRefused(citingSpan('span-citing', {}, ['tool.cite_outcome']), 'tool.cite_outcome', 'outcome absent');
  for (const outcome of ['', 'Accepted', 'partly_accepted', 'partial', 'cited', 'loaded', 'searched', 'not-offered']) {
    assertRefused(citingSpan('span-citing', { 'tool.cite_outcome': outcome }), 'tool.cite_outcome', `outcome ${JSON.stringify(outcome)}`);
  }
  assertRefused(withValue(citingSpan('span-citing'), 'tool.cite_outcome', { intValue: '1' }), 'tool.cite_outcome', 'outcome an intValue');
  assertRefused(withValue(citingSpan('span-citing'), 'tool.cite_outcome', { boolValue: true }), 'tool.cite_outcome', 'outcome a boolValue');
  assertRefused(withValue(citingSpan('span-citing'), 'tool.cite_outcome', {}), 'tool.cite_outcome', 'outcome with no value');
});

test('CV1b-3 citing span: an outcome stated under the present step\'s attribute is not a citing outcome, and is refused as absent', () => {
  // The CV0 harness ran the citing step as the loop's present step; a producer
  // that kept that span's outcome attribute states no citing outcome.
  assertRefused(
    citingSpan('span-citing', { 'tool.present_outcome': 'accepted' }, ['tool.cite_outcome']),
    'tool.cite_outcome',
    'outcome under tool.present_outcome',
  );
});

test('CV1b-3 citing span: error: true, mcp.source, mcp.server.id, mcp.alias, mcp.pack_id and tool.upstream_name are each refused, on every outcome', () => {
  for (const outcome of CITE_OUTCOME_VALUES) {
    assertRefused(withValue(citingSpan('span-citing', { 'tool.cite_outcome': outcome }), 'error', { boolValue: true }), 'error', `${outcome}: error: true`);
    for (const key of ['mcp.source', 'mcp.server.id', 'mcp.alias', 'mcp.pack_id', 'tool.upstream_name']) {
      const span = citingSpan('span-citing', { 'tool.cite_outcome': outcome });
      span.attributes.push({ key, value: { stringValue: key === 'tool.upstream_name' ? 'cite_values' : 'socrata' } });
      assertRefused(span, key, `${outcome}: ${key}`);
    }
  }
});

test('CV1b-3 citing span: refused before any node is built — a graph is never returned for the trace', () => {
  let built: unknown;
  assert.throws(() => {
    built = buildProvenanceGraph(
      traceOf([citingSpan('span-citing', {}, ['tool.cite_outcome']), socrataDataSpan('span-data')]),
      BASE_INPUT,
      CIVICAITOOLS_PROVENANCE_CONFIG,
    );
  }, refusedWith('span-citing', 'tool.cite_outcome'));
  assert.equal(built, undefined);
});

test('CV1b-3 citing span: error: false is not a failure and is not refused; the activity states no civic:failed (decoy)', () => {
  const nodes = nodesOf(traceOf([withValue(citingSpan('span-citing'), 'error', { boolValue: false })]));
  const activity = activityForSpan(nodes, 'span-citing');
  assert.equal(hasKey(activity, 'civic:failed'), false);
  assert.equal(activity[CITE_OUTCOME_TERM], 'partly-accepted');
});

test('CV1b-3 citing span: a span of another operation type carrying tool.cite_outcome is not read as a step (decoy)', () => {
  const span = citingSpan('span-other', { 'tool.operation_type': 'query', 'mcp.source': 'socrata', 'tool.cite_outcome': 'other' });
  const nodes = nodesOf(traceOf([span]));
  const activity = activityForSpan(nodes, 'span-other');
  assert.equal(activity['civic:sourceId'], 'socrata');
  assert.equal(hasKey(activity, CITE_OUTCOME_TERM), false);
});

test('CV1b-3 citing span (decoy): a present span is not a citing span — it carries no tool.cite_outcome and builds', () => {
  const present: SpanStub = {
    name: 'mcp_tool_call',
    spanId: 'span-present',
    startTimeUnixNano: '1500000000',
    endTimeUnixNano: '1510000000',
    attributes: attrs({
      'tool.name': 'present_result',
      'tool.operation_type': 'present_result',
      'tool.arguments': '{"result":1,"label":"street_name"}',
      'tool.present_outcome': 'refused',
    }),
  };
  const activity = activityForSpan(nodesOf(traceOf([socrataDataSpan('span-data'), present])), 'span-present');
  assert.equal(activity[PRESENT_OUTCOME_TERM], 'refused');
  assert.equal(hasKey(activity, CITE_OUTCOME_TERM), false);
});
