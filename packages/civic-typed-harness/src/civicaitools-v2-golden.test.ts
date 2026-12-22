// The civicaitools-v2 golden (hub ADR-0041): one packaged record that
// declares the Producer Profile subtype `ai-assisted-analysis/civicaitools-v2`,
// of an in-loop run whose list of sources a narrowing step shortened, held
// byte for byte, and the subtype constant the reference host passes.
//
// WHAT IT PINS.
//   - The constant: its value, its profile-type prefix, and verify-core's
//     subtype-table row for it, with the digest of the hub's v2 bundle file.
//   - The golden: a `datHere` record that declares the subtype. Its trace
//     holds a `source_selection` span written with the attribute names the
//     reference host writes (`gen_ai.request.model`, `selection.cap`,
//     `selection.outcome`), by a selecting model that is NOT the model that
//     answered, so an attribution to the answering model is seen.
//   - The rule: `considered.rule` is `fast-model-selection`, `ruleVersion`
//     `1`, and the routing configuration names the same rule with cap `25`
//     and the search behind it. The harness does not enumerate rules; this
//     record is the value the v2 bundle gives words for.
//   - The graph: the narrowing step is an activity associated with the
//     selecting model's agent; every `llm_inference` activity is associated
//     with the answering model, and none names the selecting model.
//   - `sourcesOffered`: each entry states what listed its source (`listedBy`):
//     `builder` for the two the step kept, `search` for one a `find_source`
//     call returned.
//   - A hash-only `default` record of the same run carries the subtype too.
//     Check 16 reads `ok` on both under the installed verify-core.
//
// WHERE THE BYTES COME FROM. This repository's own code, as for the other
// goldens: `buildCivicAiToolsV2Record()` derives the record from literal
// inputs with an injected clock and id source, and produce-core assembles it.
// The inventory is a test one (`test-inventory`). The routing configuration's
// hash is the SHA-256 of the canonical JSON written out below by hand.
//
// DETERMINISM. Millisecond values stay at six digits, so every `<ms>000000`
// timestamp is at most twelve digits, and every id byte is in 0xa0-0xef (no
// bare run of thirteen or more digits; asserted below).
//
// REGENERATING. Only when a change is intended to move these bytes: write
// `JSON.stringify(buildCivicAiToolsV2Record().pkg)` and the two hashes into
// the fixture, and add a dated line to its note saying what moved and why.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  buildEnvelope,
  computeContentHashSha256,
  computeEnvelopeHash,
  DEFAULT_CONTENT_TYPE,
  type BlobRef,
  type RecordPackage,
} from '@typedstandards/produce-core';
import {
  checkCaptureMethodVocab,
  checkContentProfile,
  checkSystemPrompt,
  isContentProfileConsistent,
  PRODUCER_PROFILE_SUBTYPES,
  recomputePackageHash,
  resolveContentCanonicalization,
  verifyContentHash,
} from '@typedstandards/verify-core';
import {
  TraceBuilder,
  AI_ASSISTED_ANALYSIS_PROFILE_TYPE,
  CIVICAITOOLS_TRACE_CONFIG,
  CIVICAITOOLS_PROVENANCE_CONFIG,
  CIVICAITOOLS_ENVIRONMENT_CONFIG,
  CIVICAITOOLS_V1_PRODUCER_PROFILE,
  CIVICAITOOLS_V2_PRODUCER_PROFILE,
  CIVIC_URN_PREFIX,
  COMPOSITION_EXTENSION_KEY,
  DATHERE_CONTENT_PROFILE,
  hash,
  extractRunAttributes,
  buildDataSources,
  buildProvenanceGraph,
  deriveDatHereEnvelopeFields,
  type ConsideredInput,
  type RoutingConfigurationInput,
  type ToolCallSummary,
} from './index.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURE_PATH = join(HERE, '__fixtures__', 'civicaitools-v2-golden.json');
const V2_BUNDLE_PATH = join(HERE, '..', '..', '..', 'docs', 'profiles', 'ai-assisted-analysis', 'civicaitools-v2', 'bundle.json');

const PACKAGE_ID = '00000000-0000-4000-8000-0000000000e1';
const HASH_ONLY_PACKAGE_ID = '00000000-0000-4000-8000-0000000000e2';
const CREATED_AT = '2026-12-20T00:00:00.000Z';
const KID = 'platform:test-key-1';
const SIGNER = {
  bindingTier: 'platform',
  identifier: 'platform:civic-ai-tools',
  displayName: 'Civic AI Tools Platform',
};
const PROMPT = 'How many rodent complaints were filed in each borough in 2025?';
const OUTPUT = 'Brooklyn had the most rodent complaints filed in 2025, about 9,800.';
const SUMMARY = 'Rodent complaints filed in 2025 by borough, counted from one dataset of a source a first step kept on the list.';
/** The model that answered. */
const MODEL = 'anthropic/claude-sonnet-5.5';
/** The model that made the narrowing step: not the model that answered. */
const SELECTOR = 'anthropic/claude-haiku-5.5';
const PORTAL = 'data.cityofnewyork.us';
const DATASET = 'erm2-nwe9';
const ROUTER_VERSION = '0.13.1';

const RULE = 'fast-model-selection';
const RULE_VERSION = '1';
const CAP = 25;
/** The sources the producer would have given the model had there been no step. */
const SELECTION_FROM = 30;

const INVENTORY_HASH = hash('test inventory');
const INVENTORY = { id: 'test-inventory', version: `2026-12-20.1+${INVENTORY_HASH.slice(0, 12)}`, hash: INVENTORY_HASH };

/** The step kept two of the thirty. */
const CONSIDERED: ConsideredInput = {
  inventory: INVENTORY,
  total: SELECTION_FROM,
  listed: 2,
  rule: RULE,
  ruleVersion: RULE_VERSION,
};

/** The routing configuration's canonical JSON, written out: members in
 *  code-unit order, no whitespace. */
const ROUTING_CONFIGURATION_CANONICAL =
  `{"cap":"${CAP}","inventory":{"hash":"${INVENTORY.hash}","id":"${INVENTORY.id}","version":"${INVENTORY.version}"},`
  + `"rule":{"id":"${RULE}","version":"${RULE_VERSION}"},"search":{"method":"bm25","version":"1"}}`;
export const ROUTING_CONFIGURATION: RoutingConfigurationInput = {
  rule: { id: RULE, version: RULE_VERSION },
  cap: String(CAP),
  search: { method: 'bm25', version: '1' },
  inventory: INVENTORY,
  hash: createHash('sha256').update(ROUTING_CONFIGURATION_CANONICAL).digest('hex'),
};

const SEARCH_QUERY = 'borough population';
/** The hits' source ids, in rank order. */
const SEARCH_HITS = ['census'];
const SEARCH_ARGS = { query: SEARCH_QUERY };
const LOAD_ARGS = { alias: 'socrata' };
const DATA_ARGS = { type: 'query', portal: PORTAL, dataset_id: DATASET, select: 'borough, count(*)', group: 'borough' };

/** The final request's tools array: the two first-step tools, then the loaded source's tool. */
const TOOL_DEFINITIONS = [
  { type: 'function', function: { name: 'load_source', parameters: { type: 'object', properties: { alias: { type: 'string', enum: ['socrata', 'data_commons', 'census'] } }, required: ['alias'] } } },
  { type: 'function', function: { name: 'find_source', parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } } },
  { type: 'function', function: { name: 'socrata__get_data', parameters: { type: 'object' } } },
];
const MCP_SERVERS = [
  { url: 'https://socrata-mcp.example', name: 'socrata' },
  { url: 'https://api.datacommons.org/mcp', name: 'data-commons' },
];
/** The sources the model was shown or loaded, each with what listed it. */
const SOURCES_OFFERED = [
  { sourceId: 'socrata', alias: 'socrata', reason: 'configured', listedBy: 'builder' },
  { sourceId: 'data-commons', alias: 'data_commons', reason: 'configured', listedBy: 'builder' },
  { sourceId: 'census', alias: 'census', reason: 'configured', listedBy: 'search' },
];
const COMPONENTS = [
  { id: 'socrata', version: '0.9.2', guidanceHash: hash('socrata guidance'), guidanceOrigin: 'endpoint' },
  { id: '@typedstandards/civic-typed-router', version: ROUTER_VERSION },
];
const FLOWS_STATEMENT = { url: 'https://instance.example/api/flows', hash: hash('flows statement'), date: '2026-12-20' };
const ROUTING = { method: 'in-loop', version: ROUTER_VERSION };
const DEFINITION_HASH = hash('harness definition of a narrowed run');

/** The composed system prompt; its bytes are the blob's, not the record's. */
const SYSTEM_PROMPT = [
  'You are a civic data analyst. Today is 2026-12-20.',
  'Load a source before you query it. Search for a source the list does not show.',
  'Sources you can load: socrata, data_commons.',
].join('\n');
const SYSTEM_PROMPT_HASH = hash(SYSTEM_PROMPT);
const SKILL_TEXT_REF: BlobRef = {
  ref: `blob:sha256:${SYSTEM_PROMPT_HASH}`,
  url: `https://blob-store.example/system-prompts/${SYSTEM_PROMPT_HASH}.md`,
  contentType: 'text/markdown',
  size: new TextEncoder().encode(SYSTEM_PROMPT).length,
};

function makeClock(): () => number {
  let ms = 800_000;
  return () => (ms += 250);
}

function makeSeededBytes(): (n: number) => Uint8Array {
  let counter = 0;
  return (n: number) => {
    const out = new Uint8Array(n);
    for (let i = 0; i < n; i++) out[i] = 0xa0 + ((counter++ * 31) % 0x50);
    return out;
  };
}

/** The run's trace: the narrowing step, the directory request over the two
 *  sources it kept, a search that returned a third, the request after it, a
 *  load of one kept source, the request with its tools, its data call, the
 *  answer. */
function captureRun(): Record<string, unknown> {
  const tb = new TraceBuilder({ ...CIVICAITOOLS_TRACE_CONFIG, now: makeClock(), randomBytes: makeSeededBytes() });
  tb.startRoot('civic_analysis', { 'query.text_hash': hash(PROMPT) });

  // The narrowing step, with the attribute names the reference host writes.
  const selection = tb.startSpan('source_selection', undefined, {
    'gen_ai.system': 'openrouter',
    'gen_ai.request.model': SELECTOR,
    'selection.from': SELECTION_FROM,
    'selection.cap': CAP,
  });
  tb.endSpan(selection, {
    'gen_ai.response.prompt_tokens': 3120,
    'gen_ai.response.completion_tokens': 12,
    'selection.outcome': 'selected',
    'selection.listed': 2,
  });

  const directoryRequest = tb.startSpan('llm_inference', undefined, { 'gen_ai.inference_index': '0', 'gen_ai.system_prompt_hash': SYSTEM_PROMPT_HASH });
  tb.endSpan(directoryRequest, { 'gen_ai.response.prompt_tokens': 1840, 'gen_ai.response.completion_tokens': 18 });

  const search = tb.startSpan('mcp_tool_call', undefined, {
    'tool.name': 'find_source',
    'tool.operation_type': 'find_source',
    'tool.arguments': JSON.stringify(SEARCH_ARGS),
    'tool.search_outcome': 'searched',
    'tool.search_query': SEARCH_QUERY,
  });
  tb.endSpan(search, { 'tool.search_hits': JSON.stringify(SEARCH_HITS), 'tool.duration_ms': 4 });

  const searchedRequest = tb.startSpan('llm_inference', undefined, { 'gen_ai.inference_index': '1', 'gen_ai.system_prompt_hash': SYSTEM_PROMPT_HASH });
  tb.endSpan(searchedRequest, { 'gen_ai.response.prompt_tokens': 1966, 'gen_ai.response.completion_tokens': 14 });

  const load = tb.startSpan('mcp_tool_call', undefined, {
    'tool.name': 'load_source',
    'tool.operation_type': 'load_source',
    'tool.arguments': JSON.stringify(LOAD_ARGS),
  });
  tb.endSpan(load, { 'tool.load_outcome': 'loaded', 'tool.load_asked': false, 'tool.duration_ms': 2 });

  const loadedRequest = tb.startSpan('llm_inference', undefined, { 'gen_ai.inference_index': '2', 'gen_ai.system_prompt_hash': SYSTEM_PROMPT_HASH });
  tb.endSpan(loadedRequest, { 'gen_ai.response.prompt_tokens': 13720, 'gen_ai.response.completion_tokens': 61 });

  const dataCall = tb.startSpan('mcp_tool_call', undefined, {
    'mcp.source': 'socrata',
    'tool.name': 'socrata__get_data',
    'tool.operation_type': 'query',
    'tool.arguments': JSON.stringify(DATA_ARGS),
    'tool.dataset_id': DATASET,
    'tool.portal_domain': PORTAL,
    'tool.upstream_name': 'get_data',
    'mcp.alias': 'socrata',
    'mcp.server.id': 'socrata',
  });
  tb.endSpan(dataCall, { 'tool.response_hash': hash('borough counts'), 'tool.response_rows': 5, 'tool.duration_ms': 388 });

  const answer = tb.startSpan('llm_inference', undefined, { 'gen_ai.inference_index': '3', 'gen_ai.system_prompt_hash': SYSTEM_PROMPT_HASH });
  tb.endSpan(answer, { 'gen_ai.response.prompt_tokens': 13950, 'gen_ai.response.completion_tokens': 52 });

  tb.endRoot({
    'analysis.asserted_date': '2026-12-20',
    'analysis.mcp_servers': JSON.stringify(MCP_SERVERS),
    'analysis.tool_definitions': JSON.stringify(TOOL_DEFINITIONS),
    'analysis.sources_offered': JSON.stringify(SOURCES_OFFERED),
    'analysis.components': JSON.stringify(COMPONENTS),
    'analysis.flows_statement': JSON.stringify(FLOWS_STATEMENT),
    'analysis.routing': JSON.stringify(ROUTING),
    'analysis.definition_hash': DEFINITION_HASH,
    'analysis.considered': JSON.stringify(CONSIDERED),
    'analysis.routing_configuration': JSON.stringify(ROUTING_CONFIGURATION),
  });
  return tb.finalize() as unknown as Record<string, unknown>;
}

const TOOL_CALLS: ToolCallSummary[] = [
  { name: 'find_source', args: SEARCH_ARGS },
  { name: 'load_source', args: LOAD_ARGS },
  { name: 'socrata__get_data', args: DATA_ARGS },
];

interface RunRecordOptions {
  packageId: string;
  contentProfile: string;
  promptVisibility: 'full_text' | 'hash_only';
}

/** Derive and assemble a record of the run, deterministically. */
function buildRunRecord(opts: RunRecordOptions): { pkg: RecordPackage; envelopeHash: string } {
  const trace = captureRun();
  const fields = deriveDatHereEnvelopeFields({
    model: MODEL,
    contentProfile: opts.contentProfile,
    producerProfile: CIVICAITOOLS_V2_PRODUCER_PROFILE,
    summary: SUMMARY,
    ...(opts.contentProfile === DATHERE_CONTENT_PROFILE
      ? { extensions: { 'org.civicaitools.notebook': { nbformat: 4, nbformat_minor: 5, cells: [], metadata: {} } } }
      : {}),
    ...extractRunAttributes(trace),
  }, CIVICAITOOLS_ENVIRONMENT_CONFIG);
  const { pkg, envelopeHash } = buildEnvelope({
    packageId: opts.packageId,
    createdAt: CREATED_AT,
    signingKeyId: KID,
    prompt: PROMPT,
    promptVisibility: opts.promptVisibility,
    queries: [
      { tool: 'find_source', operationType: 'find_source', arguments: SEARCH_ARGS },
      { tool: 'load_source', operationType: 'load_source', arguments: LOAD_ARGS },
      { tool: 'socrata__get_data', operationType: 'query', arguments: DATA_ARGS, datasetId: DATASET, portal: PORTAL, resultRows: 5 },
    ],
    dataSources: buildDataSources(TOOL_CALLS, trace, undefined, CREATED_AT),
    cost: { promptTokens: 34596, completionTokens: 157, totalTokens: 34753, model: MODEL },
    skillMetadata: { systemPromptHash: SYSTEM_PROMPT_HASH, skillText: SKILL_TEXT_REF },
    output: OUTPUT,
    trace,
    captureMethod: 'chat-flow-stream',
    contentProfile: opts.contentProfile,
    type: DEFAULT_CONTENT_TYPE,
    signer: SIGNER,
    provenance: buildProvenanceGraph(trace, {
      packageId: opts.packageId,
      promptHash: hash(PROMPT),
      promptText: PROMPT,
      outputText: OUTPUT,
      model: MODEL,
    }, CIVICAITOOLS_PROVENANCE_CONFIG),
    producerProfile: fields.producerProfile,
    contentCanonicalization: fields.contentCanonicalization,
    summary: fields.summary,
    extensions: fields.extensions,
  });
  return { pkg: pkg as RecordPackage, envelopeHash };
}

/** The golden: a `datHere` record that declares the v2 subtype. Exported so
 *  the fixture can be regenerated from the same function the test compares. */
export function buildCivicAiToolsV2Record(): { pkg: RecordPackage; envelopeHash: string } {
  return buildRunRecord({ packageId: PACKAGE_ID, contentProfile: DATHERE_CONTENT_PROFILE, promptVisibility: 'full_text' });
}

/** A hash-only record of the same run: `contentProfile: "default"`. */
function buildHashOnlyRecord(): Record<string, unknown> {
  return buildRunRecord({ packageId: HASH_ONLY_PACKAGE_ID, contentProfile: 'default', promptVisibility: 'hash_only' }).pkg as unknown as Record<string, unknown>;
}

interface GoldenFixture {
  note: string[];
  serializedJson: string;
  contentHashSha256: string;
  envelopeHash: string;
}

function readFixture(): GoldenFixture {
  return JSON.parse(readFileSync(FIXTURE_PATH, 'utf8')) as GoldenFixture;
}

function storedRecord(): Record<string, unknown> {
  return JSON.parse(readFixture().serializedJson) as Record<string, unknown>;
}

function blockOf(record: Record<string, unknown>): Record<string, unknown> {
  return (record.extensions as Record<string, Record<string, unknown>>)[COMPOSITION_EXTENSION_KEY]!;
}

interface StoredSpan {
  name: string;
  spanId: string;
  attributes: Array<{ key: string; value: { stringValue?: string; intValue?: string; boolValue?: boolean } }>;
}

function spansOf(record: Record<string, unknown>): StoredSpan[] {
  return (record.trace as { resourceSpans: Array<{ scopeSpans: Array<{ spans: StoredSpan[] }> }> }).resourceSpans[0]!.scopeSpans[0]!.spans;
}

type GraphNode = { '@id': string; [k: string]: unknown };

function graphOf(record: Record<string, unknown>): GraphNode[] {
  return (record.provenance as { '@graph': GraphNode[] })['@graph'];
}

// --- The constant ---------------------------------------------------------------------------

test('civicaitools-v2: the subtype constant, its profile-type prefix, and verify-core\'s row with the hub bundle\'s digest', () => {
  assert.equal(CIVICAITOOLS_V2_PRODUCER_PROFILE, 'ai-assisted-analysis/civicaitools-v2');
  assert.ok(CIVICAITOOLS_V2_PRODUCER_PROFILE.startsWith(`${AI_ASSISTED_ANALYSIS_PROFILE_TYPE}/`));
  assert.notEqual(CIVICAITOOLS_V2_PRODUCER_PROFILE, CIVICAITOOLS_V1_PRODUCER_PROFILE);
  const row = PRODUCER_PROFILE_SUBTYPES[CIVICAITOOLS_V2_PRODUCER_PROFILE];
  assert.ok(row, 'verify-core\'s subtype table has a row for the constant');
  assert.deepEqual([...row.admits], ['datHere', 'default']);
  assert.equal(row.bundle?.sha256, createHash('sha256').update(readFileSync(V2_BUNDLE_PATH)).digest('hex'));
  assert.equal(isContentProfileConsistent(CIVICAITOOLS_V2_PRODUCER_PROFILE, 'datHere'), true);
  assert.equal(isContentProfileConsistent(CIVICAITOOLS_V2_PRODUCER_PROFILE, 'default'), true);
});

// --- The golden -----------------------------------------------------------------------------

test('civicaitools-v2 golden: the record reproduces the fixture byte for byte, and both hashes', () => {
  const fixture = readFixture();
  const { pkg, envelopeHash } = buildCivicAiToolsV2Record();
  const serialized = JSON.stringify(pkg);
  assert.ok(serialized === fixture.serializedJson, 'the v2 record differs from civicaitools-v2-golden.json');
  assert.equal(pkg.contentHash?.sha256, fixture.contentHashSha256);
  assert.equal(envelopeHash, fixture.envelopeHash);
  const stored = storedRecord();
  assert.equal(computeEnvelopeHash(stored), fixture.envelopeHash);
  assert.equal(computeContentHashSha256(stored, stored.contentCanonicalization as string), fixture.contentHashSha256);
});

test('civicaitools-v2 golden: under verify-core, checks 1, 4, 15, 16 and 17 read ok on the fixture and on the built record', () => {
  const fixture = readFixture();
  for (const [label, record] of [
    ['the fixture', storedRecord()],
    ['the built record', buildCivicAiToolsV2Record().pkg as unknown as Record<string, unknown>],
  ] as const) {
    assert.equal(record.producerProfile, CIVICAITOOLS_V2_PRODUCER_PROFILE, `subtype on ${label}`);
    assert.equal((record.metadata as Record<string, unknown>).contentProfile, 'datHere', `content profile on ${label}`);
    assert.equal(recomputePackageHash(record), fixture.envelopeHash, `check 1 on ${label}`);
    assert.equal(verifyContentHash(record, resolveContentCanonicalization(record)).status, 'ok', `check 4 on ${label}`);
    assert.equal(checkCaptureMethodVocab(record).status, 'ok', `check 15 on ${label}`);
    assert.equal(checkContentProfile(record).status, 'ok', `check 16 on ${label}`);
    assert.deepEqual(checkSystemPrompt(record), { status: 'ok', form: 'blobRef' }, `check 17 on ${label}`);
  }
});

test('civicaitools-v2: a hash-only default record of the same run carries the subtype and "default"; check 16 ok', () => {
  const record = buildHashOnlyRecord();
  assert.equal(record.producerProfile, CIVICAITOOLS_V2_PRODUCER_PROFILE);
  assert.equal((record.metadata as Record<string, unknown>).contentProfile, 'default');
  assert.equal((record.prompt as Record<string, unknown>).visibility, 'hash_only');
  assert.equal(checkContentProfile(record).status, 'ok');
  assert.doesNotMatch(JSON.stringify(record), /\b\d{13,19}\b/);
});

// --- The narrowing step ---------------------------------------------------------------------

test('civicaitools-v2 golden: the trace carries one source_selection span naming the selecting model, the cap and the outcome', () => {
  const spans = spansOf(storedRecord());
  const selection = spans.filter((s) => s.name === 'source_selection');
  assert.equal(selection.length, 1);
  const attribute = (key: string) => selection[0]!.attributes.find((a) => a.key === key)?.value;
  assert.deepEqual(attribute('gen_ai.request.model'), { stringValue: SELECTOR });
  assert.deepEqual(attribute('selection.cap'), { intValue: String(CAP) });
  assert.deepEqual(attribute('selection.outcome'), { stringValue: 'selected' });
  assert.notEqual(SELECTOR, MODEL, 'premise: the selecting model is not the model that answered');
  assert.equal(spans.filter((s) => s.name === 'llm_inference').length, 4, 'the span is not one of the answer\'s requests');
});

test('civicaitools-v2 golden: considered names the rule fast-model-selection, version 1, and the routing configuration its cap', () => {
  const block = blockOf(storedRecord());
  assert.deepEqual(Object.keys(block), [
    'assertedDate', 'sourcesOffered', 'components', 'flowsStatement', 'routing', 'definitionHash', 'considered', 'routingConfiguration',
  ]);
  const considered = block.considered as Record<string, unknown>;
  assert.equal(considered.rule, 'fast-model-selection');
  assert.equal(considered.ruleVersion, '1');
  assert.equal(considered.listed, 2);
  assert.equal(considered.total, SELECTION_FROM);
  const configuration = block.routingConfiguration as Record<string, unknown>;
  assert.equal(JSON.stringify(configuration), JSON.stringify(ROUTING_CONFIGURATION));
  assert.deepEqual(configuration.rule, { id: 'fast-model-selection', version: '1' });
  assert.equal(configuration.cap, '25');
  assert.deepEqual(configuration.search, { method: 'bm25', version: '1' });
});

test('civicaitools-v2 golden: the graph associates the narrowing step with the selecting model, and every inference with the answering model', () => {
  const stored = storedRecord();
  const graph = graphOf(stored);
  const selectionSpan = spansOf(stored).find((s) => s.name === 'source_selection')!;
  const selectorUrn = `${CIVIC_URN_PREFIX}:model:anthropic-claude-haiku-5.5`;
  const modelUrn = `${CIVIC_URN_PREFIX}:model:anthropic-claude-sonnet-5.5`;
  const activity = graph.find((n) => n['@id'] === `${CIVIC_URN_PREFIX}:${PACKAGE_ID}:source-selection:${selectionSpan.spanId}`);
  assert.ok(activity, 'the graph holds the narrowing step\'s activity');
  assert.deepEqual(activity['prov:wasAssociatedWith'], { '@id': selectorUrn });
  const agent = graph.find((n) => n['@id'] === selectorUrn);
  assert.ok(agent, 'the selecting model is an agent');
  assert.equal(agent['dcterms:title'], SELECTOR);
  const inferences = graph.filter((n) => n['@id'].includes(':inference:') && n['prov:wasAssociatedWith'] !== undefined);
  assert.equal(inferences.length, 4);
  for (const inference of inferences) assert.deepEqual(inference['prov:wasAssociatedWith'], { '@id': modelUrn });
  assert.equal(JSON.stringify(graph.filter((n) => n['@id'].includes(':inference:'))).includes(selectorUrn), false, 'no inference names the selecting model');
  const output = graph.filter((n) => n['@id'].includes(':output:') && n['prov:wasGeneratedBy'] !== undefined);
  assert.equal(output.length, 1);
  assert.ok(String((output[0]!['prov:wasGeneratedBy'] as { '@id': string })['@id']).includes(':inference:'), 'the output was generated by the answer, not the step');
});

test('civicaitools-v2 golden: sourcesOffered states what listed each source — builder for the two kept, search for the one found', () => {
  const offered = blockOf(storedRecord()).sourcesOffered as Array<Record<string, unknown>>;
  assert.deepEqual(offered.map((e) => `${e.sourceId}:${e.reason}:${e.listedBy}`), [
    'socrata:configured:builder', 'data-commons:configured:builder', 'census:configured:search',
  ]);
  for (const entry of offered) assert.deepEqual(Object.keys(entry), ['sourceId', 'alias', 'reason', 'listedBy']);
});

test('civicaitools-v2 golden: fixture convention — no bare run of thirteen or more digits', () => {
  assert.doesNotMatch(readFileSync(FIXTURE_PATH, 'utf8'), /\b\d{13,19}\b/);
  assert.doesNotMatch(JSON.stringify(buildCivicAiToolsV2Record().pkg), /\b\d{13,19}\b/);
});
