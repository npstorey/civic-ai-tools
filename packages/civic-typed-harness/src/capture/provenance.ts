// Provenance builder (CAPTURE group) — walks an OTel trace and maps the
// analysis pipeline (LLM inference, MCP tool calls, data responses) to a
// W3C PROV-O JSON-LD graph. Relocated whole from civic-ai-tools-website
// `src/lib/evidence/provenance.ts:65–392` per the S2 brief §1, rebuilt on
// @typedstandards/produce-core's generic ProvGraph/ProvNode types and
// node/edge helpers.
//
// THE SEAM (civic-ai-tools#244 P2). This module imports nothing civic: the
// vocabulary (id scheme and `@context`), the term names it keys properties
// with, the source registry, the fallback and skill source ids and the
// dataset-keyed fact all arrive in `ProvenanceBuildConfig`, every one of them
// required. It WALKS; it neither defines vocabulary nor applies a default.
// The civic values are applied one layer up, in `src/civic/provenance.ts`,
// which exports the package's `buildProvenanceGraph`, `ProvenanceConfig` and
// `CIVICAITOOLS_PROVENANCE_CONFIG` under their existing names and
// signatures. Given the civic values, this builder emits what it emitted
// before the seam, byte for byte (property insertion order is preserved
// throughout — the legacy hash chain's byte contract).

import {
  makeProvGraph,
  makeEntityNode,
  makeActivityNode,
  makeAgentNode,
  provRef,
  provUsed,
  provWasGeneratedBy,
  provWasDerivedFrom,
  provWasAssociatedWith,
  xsdDateTime,
  type ProvGraph,
  type ProvNode,
  type ProvNodeRef,
} from '@typedstandards/produce-core';
import { hash } from './trace.ts';
import type { OTelTrace, OTelAttribute } from './trace.ts';
import { isLoadSpan, LoadSpanError } from './load-span.ts';
import { isSearchSpan, readSearchSpan, SearchSpanError } from './search-span.ts';
import { isPresentSpan, readPresentSpan, PresentSpanError } from './present-span.ts';
import { isCitingSpan, readCitingSpan, CitingSpanError } from './citing-span.ts';

export type { ProvGraph, ProvNode };
export { LoadSpanError, SearchSpanError, PresentSpanError, CitingSpanError };

/** Package-level inputs to the graph build. */
export interface ProvenanceInput {
  packageId: string;
  promptHash: string;
  promptText?: string;
  /** Inline output text. Used to derive the output hash unless
   *  `outputHash` is supplied explicitly. */
  outputText?: string;
  /** Pre-computed SHA-256 hex of the output. Supplied when the output is
   *  stored as a BlobRef and inline text isn't available; the ref hash
   *  itself is exactly this value by construction. */
  outputHash?: string;
  model: string;
  /** The run's selected portal. Accepted and NOT consulted by the graph
   *  builder since 0.3.1: the graph states the portal a tool span carried
   *  (`tool.portal_domain`) and states absence as absence — it never
   *  substitutes the run's portal for one the call did not address.
   *
   *  @deprecated Inert since 0.3.1 and optional since 0.4.0 — a caller that
   *  has stopped consulting it should stop passing it. The field stays in
   *  the type so callers that do pass it (the reference app does, as an
   *  object literal) keep compiling; removing it outright would make that
   *  literal an excess-property error, so removal waits for a major. */
  portal?: string;
}

/** The id scheme and `@context` the builder emits under. Structural: the
 *  format group's vocabulary objects satisfy it, and this module never
 *  imports them. */
export interface ProvenanceVocabulary {
  /** The graph's JSON-LD `@context`, in emission order. */
  context(): Record<string, string>;
  /** Package-scoped node id. */
  urn(packageId: string, type: string, id: string): string;
  /** Model-agent id. */
  modelUrn(model: string): string;
  /** MCP source-agent id. The builder encodes an UNKNOWN id with
   *  `encodeURIComponent` before passing it. */
  sourceAgentUrn(sourceId: string): string;
  /** Platform-agent id. */
  platformUrn(platformId: string): string;
}

/** The property names the builder keys its domain-specific properties with,
 *  one per property. The builder spells none of them; the civic layer passes
 *  the format group's declared terms. */
export interface ProvenanceTerms {
  readonly contentHash: string;
  readonly serverUrl: string;
  readonly sourceId: string;
  readonly url: string;
  readonly promptTokens: string;
  readonly completionTokens: string;
  readonly toolName: string;
  readonly operationType: string;
  readonly datasetId: string;
  readonly portalDomain: string;
  readonly datasetUrl: string;
  readonly croissantMetadataUrl: string;
  readonly responseRows: string;
  readonly durationMs: string;
  readonly failed: string;
  readonly failureKind: string;
  /** The wire name of a call whose exposed name is aliased (ADR-0033 §B). */
  readonly upstreamToolName: string;
  /** The alias of the source that answered a call. */
  readonly sourceAlias: string;
  /** The identity of the server that answered a call. */
  readonly serverId: string;
  /** How a `load_source` call ended (ADR-0033 amendment 2). */
  readonly loadOutcome: string;
  /** The pack whose fixed arguments shaped a call (ADR-0033 amendment 3).
   *  Optional, as is `loadAsked`, so a term table written before 0.12.0
   *  still type-checks: given no name for a term, the builder emits no key
   *  for it. The civic layer passes both. */
  readonly packId?: string;
  /** Whether the producer put a question to the person running the
   *  question about a `load_source` call's source, on that load or on the
   *  earlier load of the same source whose decision it reuses (ADR-0033
   *  amendment 3). */
  readonly loadAsked?: string;
  /** Whether a `find_source` call's search ran, `searched`, or the call was
   *  stopped at the limit, `limit-reached` (ADR-0033 amendment 5). Optional,
   *  as are `packId` and `loadAsked`: given no name for a term, the builder
   *  emits no key for it. */
  readonly searchOutcome?: string;
  /** The query of a `find_source` call, as the model sent it (ADR-0033
   *  amendment 5). */
  readonly searchQuery?: string;
  /** The source ids a `find_source` call's search returned, in rank order,
   *  stated on outcome `searched` only (ADR-0033 amendment 5). */
  readonly searchHits?: string;
  /** Whether the producer took the result and the label a `present_result`
   *  call named, `accepted`, or refused a value it named, `refused` (ADR-0033
   *  amendment 6). Optional, as are the search's terms: given no name for the
   *  term, the builder emits no key for it. */
  readonly presentOutcome?: string;
  /** Whether the producer read a value at every location a `cite_values`
   *  call named, `accepted`, at some and not all, `partly-accepted`, or at
   *  none, `refused` (ADR-0033 amendment 7). Optional, as is the present
   *  step's term: given no name for the term, the builder emits no key for
   *  it. */
  readonly citeOutcome?: string;
}

/** One source the builder can name as an agent. Structural: a format-group
 *  registry entry satisfies it. */
export interface ProvenanceSourceInfo {
  /** The agent's `dcterms:title`. */
  agentTitle: string;
  /** The agent's server URL. Absent means the graph states no address for
   *  the source (civic-ai-tools#205). */
  serverUrl?: string;
}

/** Every input the builder reads, each one explicit. */
export interface ProvenanceBuildConfig {
  /** Platform-agent identity — the deployment publishing the record. */
  platformAgent: { id: string; title: string; url: string };
  /** Source id → agent coordinates. Insertion order is agent order. */
  sourceRegistry: Record<string, ProvenanceSourceInfo>;
  /** Is this source dataset-keyed (its data responses carry the dataset id,
   *  portal and dataset URL)? Supplied by the caller, consistent with
   *  `sourceRegistry`. */
  isDatasetKeyed: (sourceId: string) => boolean;
  /** Tool-name → source-id resolver, consulted for a span that carries no
   *  `mcp.source` tag. */
  resolver: (toolName: string) => string | undefined;
  /** Source id for a span neither its tag nor the resolver identifies. */
  fallbackSourceId: string;
  /** Source whose agent server URL the trace's skill-fetch span URL
   *  overrides when present. */
  skillSourceId: string;
  /** `dcterms:description` of the model agent; omitted from the graph when
   *  unset, never filled with a fallback. */
  modelAgentDescription?: string;
  /** Id scheme and `@context`. */
  vocabulary: ProvenanceVocabulary;
  /** Property names. */
  terms: ProvenanceTerms;
  /** The values a load span's `tool.load_outcome` may carry (ADR-0033
   *  amendment 2); any other value, or none, is refused with
   *  `LoadSpanError`. A load span's `tool.load_asked`, when present, is a
   *  boolean or is refused the same way (ADR-0033 amendment 3). A search
   *  span is checked without a config value: its outcome is `searched` or
   *  `limit-reached`, its query a string, its hits (on `searched` only) JSON
   *  text of an array of distinct non-empty strings, and it carries no
   *  failure and no source, server, alias, pack or wire-name attribute, or it
   *  is refused with `SearchSpanError` (ADR-0033 amendment 5). A present span
   *  is checked without a config value too: its outcome is `accepted` or
   *  `refused`, and it carries no failure and no source, server, alias, pack
   *  or wire-name attribute, or it is refused with `PresentSpanError`
   *  (ADR-0033 amendment 6). So is a citing span: its outcome is `accepted`,
   *  `partly-accepted` or `refused`, and it carries no failure and no source,
   *  server, alias, pack or wire-name attribute, or it is refused with
   *  `CitingSpanError` (ADR-0033 amendment 7). */
  loadOutcomes: readonly string[];
}

// --- Helpers ---

function getAttr(attrs: OTelAttribute[], key: string): string | undefined {
  const attr = attrs.find(a => a.key === key);
  return attr?.value?.stringValue ?? attr?.value?.intValue ?? undefined;
}

/**
 * Read an attribute the producer wrote as a BOOLEAN.
 *
 * `getAttr` above returns `stringValue ?? intValue` and cannot see the third
 * OTel value shape at all — `TraceBuilder` encodes a boolean as
 * `{ boolValue }` (trace.ts), so `getAttr(attrs, 'error')` returns `undefined`
 * for a span the producer really did end with `error: true`. This is a
 * separate reader rather than a widening of `getAttr` on purpose: the nine
 * attributes `getAttr` serves are strings by contract and feed hashes,
 * descriptions and `Number()`, and teaching it a fourth return shape would
 * change what all nine yield for value shapes nobody has measured.
 *
 * The comparison is strict, and only `true` counts. A truthiness test over
 * `stringValue` would read the string `"false"` as an assertion of failure —
 * marking a call that ANSWERED as failed, inside bytes a publisher signs.
 * The cost of the strictness is that a producer encoding this attribute as a
 * string gets no marker; the reference producer does not, and under-reading a
 * foreign encoding leaves the graph silent, where over-reading one would make
 * it lie.
 */
function getBoolAttr(attrs: OTelAttribute[], key: string): boolean | undefined {
  const attr = attrs.find(a => a.key === key);
  return typeof attr?.value?.boolValue === 'boolean' ? attr.value.boolValue : undefined;
}

/** Read an attribute the producer wrote as a non-empty STRING; any other
 *  value shape, and the empty string, read as absent. */
function getNonEmptyStringAttr(attrs: OTelAttribute[], key: string): string | undefined {
  const value = attrs.find(a => a.key === key)?.value?.stringValue;
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/** The name of the span a producer writes for a narrowing step: a call,
 *  before the model's answer began, in which a model was given the question
 *  and the sources and kept no more than a cap (hub ADR-0041; the v2
 *  bundle's `trace.selectionSpan.requestModel` entry). It is not an
 *  `llm_inference` span. Not exported: a capture module exports no value
 *  binding (purity.test.ts), and the builder reads every span kind by its
 *  literal name. */
const SOURCE_SELECTION_SPAN_NAME = 'source_selection';

function nanoToIso(nano: string): string {
  const ms = Math.floor(Number(nano) / 1_000_000);
  return new Date(ms).toISOString();
}

// --- Builder ---

/**
 * Build a W3C PROV-O JSON-LD graph from an OTel trace and package metadata.
 *
 * Walks the trace spans and maps them to PROV concepts:
 * - LLM inference spans → prov:Activity
 * - MCP tool call spans → prov:Activity
 * - Prompt, skill guidance, data responses, output → prov:Entity
 * - LLM model, MCP server, platform → prov:Agent
 */
export function buildProvenanceGraphWith(
  trace: Record<string, unknown>,
  input: ProvenanceInput,
  config: ProvenanceBuildConfig,
): ProvGraph {
  const otel = trace as unknown as OTelTrace;
  const spans = otel?.resourceSpans?.[0]?.scopeSpans?.[0]?.spans || [];
  // `input.portal` is deliberately not read — see `ProvenanceInput.portal`.
  const { packageId, promptHash, promptText, outputText, model } = input;
  const outputHash = input.outputHash ?? hash(outputText ?? '');

  const registry = config.sourceRegistry;
  const { fallbackSourceId, skillSourceId, terms } = config;
  // Every id and the `@context` below route through the one vocabulary, so a
  // graph never mixes eras.
  const vocab = config.vocabulary;

  const graph: ProvNode[] = [];

  // --- Entities ---

  // User prompt
  graph.push(
    makeEntityNode(vocab.urn(packageId, 'prompt', promptHash), {
      [terms.contentHash]: `sha256:${promptHash}`,
      'dcterms:description': 'User query prompt',
      ...(promptText ? { 'prov:value': promptText } : {}),
    }),
  );

  // Skill guidance (from skill_fetch span). The skill is a composition of
  // per-source guidance, so the description is source-neutral. Per-source
  // tool agents are emitted from the tool spans below based on which sources
  // were actually invoked.
  const skillSpan = spans.find(s => s.name === 'skill_fetch');
  const skillHash = skillSpan ? getAttr(skillSpan.attributes, 'skill.text_hash') : undefined;
  const skillServerUrl = skillSpan ? getAttr(skillSpan.attributes, 'skill.mcp_server_url') : undefined;

  if (skillHash) {
    graph.push(
      makeEntityNode(
        vocab.urn(packageId, 'skill', skillHash),
        {
          [terms.contentHash]: `sha256:${skillHash}`,
          'dcterms:description': 'Composed MCP skill guidance (system prompt)',
        },
        ['prov:Plan'],
      ),
    );
  }

  // Final output
  graph.push(
    makeEntityNode(vocab.urn(packageId, 'output', outputHash), {
      [terms.contentHash]: `sha256:${outputHash}`,
      'dcterms:description': 'AI-generated analysis output',
    }),
  );

  // --- Agents ---

  // LLM model. The description is emitted only when the config supplies one —
  // absent otherwise (honest omission, same idiom as deriveProducerProfile /
  // deriveSummaryEmission in ../format/dathere.ts).
  const modelUrn = vocab.modelUrn(model);
  graph.push(
    makeAgentNode(
      modelUrn,
      {
        'dcterms:title': model,
        ...(config.modelAgentDescription
          ? { 'dcterms:description': config.modelAgentDescription }
          : {}),
      },
      ['prov:SoftwareAgent'],
    ),
  );

  // THE MODEL THAT NARROWED THE LIST (hub ADR-0041). A `source_selection`
  // span records a narrowing step, and its `gen_ai.request.model` names the
  // model that made it, which need not be the model that answered. Each
  // distinct selecting model other than the run's gets an agent of its own
  // here, so the step is never attributed to the answering model. A span
  // that names no model (the attribute absent, or not a non-empty string)
  // mints no agent. The run's `modelAgentDescription` describes the run's
  // model and is not applied to another. A trace with no such span emits
  // exactly the nodes it emitted before.
  const selectionSpans = spans.filter(s => s.name === SOURCE_SELECTION_SPAN_NAME);
  const selectionAgentUrns = new Set<string>([modelUrn]);
  for (const span of selectionSpans) {
    const selector = getNonEmptyStringAttr(span.attributes, 'gen_ai.request.model');
    if (selector === undefined) continue;
    const selectorUrn = vocab.modelUrn(selector);
    if (selectionAgentUrns.has(selectorUrn)) continue;
    selectionAgentUrns.add(selectorUrn);
    graph.push(makeAgentNode(selectorUrn, { 'dcterms:title': selector }, ['prov:SoftwareAgent']));
  }

  // MCP server agents — one per distinct data source that appears in the
  // trace. A tool span's source is its `mcp.source` tag; a span with no tag
  // (records captured before source tagging) resolves by its tool name
  // through the caller's resolver; a span neither identifies takes the
  // caller's `fallbackSourceId` (the civic layer's default is `unknown`, the
  // value the reference app writes for a tool it cannot resolve — ADR-0033
  // §A). Agent coordinates come from the source registry; the skill-fetch
  // span URL overrides the skill source's server URL.
  //
  // THE ADDRESS IS THE OPERATOR'S, OR IT IS ABSENT (civic-ai-tools#205, 0.5.0).
  // `serverUrl` is optional on a registry entry and there is no stand-in for a
  // source whose address this run does not know: a source the registry does
  // not carry, and a registry entry with no address, both emit an agent with
  // no `civic:serverUrl` key at all. The signed bytes then say the address is
  // unknown instead of naming a server the analysis may never have contacted.
  const toolSpans = spans.filter(s => s.name === 'mcp_tool_call');
  const sourceAgentMap: Record<string, { urn: string; title: string; serverUrl?: string }> = {};
  for (const [id, info] of Object.entries(registry)) {
    sourceAgentMap[id] = {
      urn: vocab.sourceAgentUrn(id),
      title: info.agentTitle,
      serverUrl:
        id === skillSourceId ? skillServerUrl || info.serverUrl : info.serverUrl,
    };
  }

  // The ONE resolution of a span's source, used for its agent node, its
  // attribution and its `civic:sourceId` alike. A load span has none
  // (ADR-0033 amendment 2), nor has a search span (amendment 5), nor a
  // present span (amendment 6), nor a citing span (amendment 7): no source
  // answers any of them.
  function sourceOfSpan(attributes: OTelAttribute[]): string {
    const tagged = getAttr(attributes, 'mcp.source');
    if (tagged) return tagged;
    const toolName = getAttr(attributes, 'tool.name');
    return (toolName ? config.resolver(toolName) : undefined) || fallbackSourceId;
  }

  // A LOAD SPAN (ADR-0033 amendment 2) is a tool span whose
  // `tool.operation_type` is `load_source`: the instance's own loop handled
  // the call and no source answered it, so it adds no source here and mints
  // no `mcp-server:` agent, even when it carries an `mcp.source` tag. Its
  // outcome is checked before any node is built, so a graph never states a
  // load without saying how it ended.
  const sourcesInTrace = new Set<string>();
  for (const span of toolSpans) {
    if (isLoadSpan(span.attributes)) {
      const outcome = getAttr(span.attributes, 'tool.load_outcome');
      if (outcome === undefined || !config.loadOutcomes.includes(outcome)) {
        throw new LoadSpanError(span.spanId, outcome, config.loadOutcomes);
      }
      // ADR-0033 amendment 3: present, `tool.load_asked` is a boolean. A
      // string "false" read as a boolean would state a question that was
      // not put, and read as absent would drop a fact the producer stated.
      const asked = span.attributes.find((a) => a.key === 'tool.load_asked');
      if (asked !== undefined && typeof asked.value?.boolValue !== 'boolean') {
        throw new LoadSpanError(span.spanId, outcome, config.loadOutcomes, { loadAsked: asked.value });
      }
      continue;
    }
    // A SEARCH SPAN (ADR-0033 amendment 5) is a tool span whose
    // `tool.operation_type` is `find_source`: the instance's own loop answered
    // it from its search, and no source saw it, so it is read as a load span
    // is. Its outcome, query and hits are checked here, before any node is
    // built, so a graph never states a find_source call without saying
    // whether a search ran, what was asked and what it returned, and never
    // states a failure, a source, a server or a pack for it.
    if (isSearchSpan(span.attributes)) {
      readSearchSpan(span.spanId, span.attributes);
      continue;
    }
    // A PRESENT SPAN (ADR-0033 amendment 6) is a tool span whose
    // `tool.operation_type` is `present_result`: the producer's own step in a
    // run asked in an output format, which no source saw, so it is read as a
    // load span is. Its outcome is checked here, before any node is built, so
    // a graph never states a present_result call without saying how it ended,
    // and never states a failure, a source, a server or a pack for it.
    if (isPresentSpan(span.attributes)) {
      readPresentSpan(span.spanId, span.attributes);
      continue;
    }
    // A CITING SPAN (ADR-0033 amendment 7) is a tool span whose
    // `tool.operation_type` is `cite_values`: the producer's own step in which
    // the model names where the values it cites stand and the producer reads
    // them from results the run already holds. No source saw it, so it is read
    // as a load span is. Its outcome is checked here, before any node is
    // built, so a graph never states a cite_values call without saying how it
    // ended, and never states a failure, a source, a server or a pack for it.
    if (isCitingSpan(span.attributes)) {
      readCitingSpan(span.spanId, span.attributes);
      continue;
    }
    sourcesInTrace.add(sourceOfSpan(span.attributes));
  }

  for (const sourceId of sourcesInTrace) {
    const meta = sourceAgentMap[sourceId] ?? {
      urn: vocab.sourceAgentUrn(encodeURIComponent(sourceId)),
      title: `${sourceId} MCP Server`,
    };
    graph.push(
      makeAgentNode(
        meta.urn,
        {
          'dcterms:title': meta.title,
          // Conditional spread in place, so a known address keeps its
          // position in the key order the legacy chain hashes.
          ...(meta.serverUrl ? { [terms.serverUrl]: meta.serverUrl } : {}),
          [terms.sourceId]: sourceId,
        },
        ['prov:SoftwareAgent'],
      ),
    );
  }

  // A call is attributed to ITS OWN source's agent: the registry's agent
  // when the registry carries the source, otherwise the agent node emitted
  // above for it (ADR-0033 §A). Until 0.7.0 an id the registry lacked was
  // attributed to the fallback source's agent instead — which, in a run where
  // that source made no call, named an agent the graph did not contain.
  function agentUrnForSource(sourceId: string): string {
    return sourceAgentMap[sourceId]?.urn ?? vocab.sourceAgentUrn(encodeURIComponent(sourceId));
  }

  // Platform
  const platformUrn = vocab.platformUrn(config.platformAgent.id);
  graph.push(
    makeAgentNode(
      platformUrn,
      {
        'dcterms:title': config.platformAgent.title,
        [terms.url]: config.platformAgent.url,
      },
      ['prov:SoftwareAgent'],
    ),
  );

  // --- Activities ---

  // Narrowing steps (hub ADR-0041): one activity per `source_selection` span,
  // associated with the model the span names, never with the run's model
  // unless the span names it, and with no agent when the span names none.
  // It used the question. It is not an inference: the `llm_inference`
  // filter below does not read it, so it is no step of the answer, mints no
  // `inference` id, and is not the activity that generated the output. The
  // step's outcome and cap stay on the span the record carries in its trace;
  // the rule is the record's `considered` and routing configuration.
  for (const span of selectionSpans) {
    const selector = getNonEmptyStringAttr(span.attributes, 'gen_ai.request.model');
    graph.push(
      makeActivityNode(vocab.urn(packageId, 'source-selection', span.spanId), {
        // True of either outcome: the span, not this text, says whether the
        // step narrowed the list (`selection.outcome`).
        'dcterms:description': 'Source selection: a model was asked to narrow the list of sources before the answer',
        ...(selector !== undefined ? provWasAssociatedWith(vocab.modelUrn(selector)) : {}),
        'prov:used': [provRef(vocab.urn(packageId, 'prompt', promptHash))],
        ...(span.startTimeUnixNano
          ? { 'prov:startedAtTime': xsdDateTime(nanoToIso(span.startTimeUnixNano)) }
          : {}),
        ...(span.endTimeUnixNano
          ? { 'prov:endedAtTime': xsdDateTime(nanoToIso(span.endTimeUnixNano)) }
          : {}),
      }),
    );
  }

  // LLM inference spans
  const inferenceSpans = spans.filter(s => s.name === 'llm_inference');
  const inferenceUrns: string[] = [];

  for (const span of inferenceSpans) {
    const spanUrn = vocab.urn(packageId, 'inference', span.spanId);
    inferenceUrns.push(spanUrn);

    const used: ProvNodeRef[] = [provRef(vocab.urn(packageId, 'prompt', promptHash))];
    if (skillHash) {
      used.push(provRef(vocab.urn(packageId, 'skill', skillHash)));
    }

    const promptTokens = getAttr(span.attributes, 'gen_ai.response.prompt_tokens');
    const completionTokens = getAttr(span.attributes, 'gen_ai.response.completion_tokens');

    graph.push(
      makeActivityNode(spanUrn, {
        'dcterms:description': `LLM inference call (iteration ${getAttr(span.attributes, 'gen_ai.inference_index') || '0'})`,
        ...provWasAssociatedWith(modelUrn),
        'prov:used': used,
        ...(span.startTimeUnixNano
          ? { 'prov:startedAtTime': xsdDateTime(nanoToIso(span.startTimeUnixNano)) }
          : {}),
        ...(span.endTimeUnixNano
          ? { 'prov:endedAtTime': xsdDateTime(nanoToIso(span.endTimeUnixNano)) }
          : {}),
        ...(promptTokens ? { [terms.promptTokens]: Number(promptTokens) } : {}),
        ...(completionTokens ? { [terms.completionTokens]: Number(completionTokens) } : {}),
      }),
    );
  }

  // MCP tool call spans.
  //
  // Every node derived from a span states what the span carried, and states
  // absence as absence: a span with no `tool.name` yields nodes that name no
  // tool, and a span with no `tool.portal_domain` yields a data response
  // attributed to no portal. Nothing here substitutes the run's selected
  // portal (`input.portal`, accepted and unused since 0.3.1) or a default
  // tool name for a value the producer did not write. The reference
  // producer's loop always writes `tool.name`, and writes
  // `tool.portal_domain` only when the call's arguments carried a portal —
  // which its portal injection does for `get_data` and for no other tool.
  // The Socrata server's `search` (one argument, `query`) and `fetch` (one
  // argument, `id`) address the portal that server is configured for, which
  // the producer does not know. A `fetch` id may embed a portal, but that
  // grammar belongs to the server: the graph does not parse arguments, so an
  // id is never a portal the span carried.
  const dataResponseUrns: string[] = [];

  for (const span of toolSpans) {
    const toolCallUrn = vocab.urn(packageId, 'tool-call', span.spanId);
    const argsStr = getAttr(span.attributes, 'tool.arguments') || '{}';
    const queryHash = hash(argsStr);
    const responseHash = getAttr(span.attributes, 'tool.response_hash');
    // Absent when the span carried none — never defaulted.
    const toolName = getAttr(span.attributes, 'tool.name');
    const opType = getAttr(span.attributes, 'tool.operation_type') || 'unknown';
    const datasetId = getAttr(span.attributes, 'tool.dataset_id');
    // Absent when the span carried none — never the run's portal.
    const portalDomain = getAttr(span.attributes, 'tool.portal_domain');
    const toolSource = sourceOfSpan(span.attributes);
    const toolAgentUrn = agentUrnForSource(toolSource);
    // The call's other identities (ADR-0033 §B): the name sent on the wire,
    // the alias of the source and the server's id. Absent when the span
    // carried none — never derived from the exposed name.
    const upstreamToolName = getAttr(span.attributes, 'tool.upstream_name');
    const sourceAlias = getAttr(span.attributes, 'mcp.alias');
    const serverId = getAttr(span.attributes, 'mcp.server.id');
    // The pack whose fixed arguments shaped the call (ADR-0033 amendment 3).
    // Absent when the span carried none — never derived from the alias.
    const packId = getAttr(span.attributes, 'mcp.pack_id');
    const toolSourceDatasetKeyed = config.isDatasetKeyed(toolSource);
    // A load span: no source answered it, so its activity is the platform
    // agent's, states no source and no data response, and states its outcome
    // (checked above).
    const loadOutcome = isLoadSpan(span.attributes)
      ? getAttr(span.attributes, 'tool.load_outcome')
      : undefined;
    // Whether a question was put for the load (ADR-0033 amendment 3), read on
    // a load span only and checked above.
    const loadAsked = loadOutcome !== undefined
      ? getBoolAttr(span.attributes, 'tool.load_asked')
      : undefined;
    // A search span: the outcome, the query and the hits, read on a search
    // span only and checked above (ADR-0033 amendment 5).
    const search = isSearchSpan(span.attributes)
      ? readSearchSpan(span.spanId, span.attributes)
      : undefined;
    // A present span: the outcome, read on a present span only and checked
    // above (ADR-0033 amendment 6).
    const present = isPresentSpan(span.attributes)
      ? readPresentSpan(span.spanId, span.attributes)
      : undefined;
    // A citing span: the outcome, read on a citing span only and checked
    // above (ADR-0033 amendment 7).
    const citing = isCitingSpan(span.attributes)
      ? readCitingSpan(span.spanId, span.attributes)
      : undefined;
    // A call the instance's own loop answered (a load, a search, a present
    // step or a citing step): no source answered it, so its activity is the
    // platform agent's and states no source, and it mints no data response.
    const answeredByInstance = loadOutcome !== undefined || search !== undefined || present !== undefined
      || citing !== undefined;

    // Query entity (tool arguments). Find the most recent inference span
    // before this tool call to link as generator.
    const toolStart = Number(span.startTimeUnixNano);
    const precedingInference = inferenceSpans
      .filter(is => Number(is.endTimeUnixNano || '0') <= toolStart)
      .sort((a, b) => Number(b.endTimeUnixNano || '0') - Number(a.endTimeUnixNano || '0'))[0];

    const queryUrn = vocab.urn(packageId, 'query', queryHash);
    graph.push(
      makeEntityNode(queryUrn, {
        [terms.contentHash]: `sha256:${queryHash}`,
        // Omitted — not placeholdered — when the span named no tool.
        ...(toolName ? { [terms.toolName]: toolName } : {}),
        [terms.operationType]: opType,
        'dcterms:description': `MCP tool arguments (${opType})`,
        ...(precedingInference
          ? provWasGeneratedBy(vocab.urn(packageId, 'inference', precedingInference.spanId))
          : {}),
      }),
    );

    // Data response entity — never for a load, a search, a present or a
    // citing span, none of which reached a source's data.
    if (responseHash && !answeredByInstance) {
      const dataUrn = vocab.urn(packageId, 'data', responseHash);
      dataResponseUrns.push(dataUrn);

      // Description: the portal the span carried, when it carried one;
      // otherwise the agent that answered the call, by its registry title —
      // the form aggregate and unknown sources already take. A dataset-keyed
      // source whose span carried a dataset id but no portal takes the
      // agent-title form too, with the dataset id stated below as
      // `civic:datasetId` and no URL minted (a dataset URL needs a host the
      // span did not carry). That branch is latent by construction for the
      // reference producer — its loop injects the run portal into `get_data`
      // arguments before the span opens (run-tool-loop.ts:799 at the time of
      // writing), and `get_data` is the only tool whose arguments carry a
      // dataset id — but any producer that writes `tool.dataset_id` without
      // `tool.portal_domain` reaches it, so it is stated honestly rather
      // than left dead.
      const description = toolSourceDatasetKeyed && portalDomain
        ? `Data response from ${portalDomain}`
        : `Data response from ${sourceAgentMap[toolSource]?.title || toolSource}`;

      const responseRows = getAttr(span.attributes, 'tool.response_rows');

      graph.push(
        makeEntityNode(dataUrn, {
          [terms.contentHash]: `sha256:${responseHash}`,
          'dcterms:description': description,
          [terms.sourceId]: toolSource,
          ...provWasGeneratedBy(toolCallUrn),
          // Croissant 1.1 placeholder — only meaningful for dataset-keyed
          // sources today. The dataset id is stated whenever the span carried
          // one; the portal and the dataset URL only when the span carried
          // the portal as well. Key order is the byte contract.
          ...(toolSourceDatasetKeyed && datasetId
            ? {
                [terms.datasetId]: datasetId,
                ...(portalDomain
                  ? {
                      [terms.portalDomain]: portalDomain,
                      [terms.datasetUrl]: `https://${portalDomain}/d/${datasetId}`,
                    }
                  : {}),
                [terms.croissantMetadataUrl]: null, // hook for future Croissant integration
              }
            : {}),
          ...(responseRows ? { [terms.responseRows]: Number(responseRows) } : {}),
        }),
      );
    }

    // Tool call activity — associated with the MCP source agent that handled
    // the call. In multi-source analyses each call may target a different
    // agent (e.g. socrata for `get_data`, data-commons for `get_observations`).
    const durationMs = getAttr(span.attributes, 'tool.duration_ms');

    // Did this call FAIL, returning no data? The source answered with an error
    // or with a reply the producer could not read, did not answer, or was never
    // sent the call; the label below is the producer's for it. Before 0.4.0 the
    // graph never asked, so a failed call and one that returned data were the
    // same node with the same description — the absence of a data-response
    // entity was the only trace of the failure, and absence stated as nothing
    // is not absence stated.
    //
    // `error` is the ASSERTION and `error.kind` only a LABEL on one. A span
    // carrying a kind and no assertion is not a rejection, so the kind is read
    // and stated only inside the failure branch — the posture
    // `ToolCallSummary.failed`/`failureKind` already takes on the other input.
    // `error.kind` is the one attribute name across this package and the
    // reference producer (Wave N10 D5); neither side invents a second.
    //
    // The kind is the ONLY cause this graph will ever state. The producer
    // stopped writing a rejection's raw text onto the span in the same wave —
    // that text is authored by the source, can name a host, a port or a stack
    // frame, and the trace travels inline inside the bytes an instance signs.
    // Reading it here would put it back one layer up; the classified vocabulary
    // widens instead. Nor does the description change: it states what the call
    // WAS, and the marker below states how it ended.
    const failed = getBoolAttr(span.attributes, 'error');
    const failureKind = failed === true ? getAttr(span.attributes, 'error.kind') : undefined;

    graph.push(
      makeActivityNode(toolCallUrn, {
        // Names the tool only when the span did.
        'dcterms:description': toolName
          ? `MCP tool call: ${toolName} (${opType})`
          : `MCP tool call (${opType})`,
        ...(answeredByInstance ? {} : { [terms.sourceId]: toolSource }),
        ...provUsed([queryUrn]),
        ...provWasAssociatedWith(answeredByInstance ? platformUrn : toolAgentUrn),
        ...(span.startTimeUnixNano
          ? { 'prov:startedAtTime': xsdDateTime(nanoToIso(span.startTimeUnixNano)) }
          : {}),
        ...(span.endTimeUnixNano
          ? { 'prov:endedAtTime': xsdDateTime(nanoToIso(span.endTimeUnixNano)) }
          : {}),
        ...(durationMs ? { [terms.durationMs]: Number(durationMs) } : {}),
        // Appended LAST and spread conditionally, exactly as `civic:durationMs`
        // above is: a span that recorded no rejection yields the key list it
        // yielded at 0.3.1, in the same order, and property insertion order is
        // the legacy chain's byte contract. `false` is never emitted — a
        // producer that stated "not failed" and one that stated nothing must
        // read the same, which is what makes a marker that IS present mean
        // something.
        //
        // A REJECTED SPAN NOW CARRIES A DURATION. Until
        // civic-ai-tools-website#413 shipped (Wave N11 P4, merged `ec7f173`)
        // the reference producer measured a rejected call's elapsed and
        // discarded it, so this comment said `civic:durationMs` "simply does
        // not fire beside these two". It fires: the producer writes
        // `tool.duration_ms` on the rejection path, and the conditional above
        // states it — BEFORE the two markers, in the position it has held
        // since 0.3.1, because that conditional is unchanged and this one is
        // still appended after it. `capture/provenance.test.ts` drives that
        // combination and pins the whole key list for it.
        ...(failed === true ? { [terms.failed]: true } : {}),
        ...(failureKind ? { [terms.failureKind]: failureKind } : {}),
        // Appended after everything above, each only when the span carried
        // it, so a span without them yields the 0.6.0 key list (ADR-0033 §B).
        ...(upstreamToolName ? { [terms.upstreamToolName]: upstreamToolName } : {}),
        ...(sourceAlias ? { [terms.sourceAlias]: sourceAlias } : {}),
        ...(serverId ? { [terms.serverId]: serverId } : {}),
        // The pack, after the server it went to (ADR-0033 amendment 3), only
        // when the span carried it, so a span without it keeps its key list.
        ...(packId && terms.packId !== undefined ? { [terms.packId]: packId } : {}),
        // A load span's outcome (ADR-0033 amendment 2); no other span
        // carries the key, so no earlier key list moves.
        ...(loadOutcome !== undefined ? { [terms.loadOutcome]: loadOutcome } : {}),
        // Whether a question was put for the load, last (ADR-0033 amendment
        // 3): `false` is stated, because the producer stated it; absent is
        // not recorded.
        ...(loadAsked !== undefined && terms.loadAsked !== undefined ? { [terms.loadAsked]: loadAsked } : {}),
        // A search span's outcome, its query, then, on outcome `searched`
        // only, its hits in rank order (ADR-0033 amendment 5); no other span
        // carries these keys, so no earlier key list moves. An empty list is
        // stated: the search ran and returned none. A call stopped at the
        // limit states no hits: no search ran.
        ...(search !== undefined && terms.searchOutcome !== undefined ? { [terms.searchOutcome]: search.outcome } : {}),
        ...(search !== undefined && terms.searchQuery !== undefined ? { [terms.searchQuery]: search.query } : {}),
        ...(search?.hits !== undefined && terms.searchHits !== undefined ? { [terms.searchHits]: [...search.hits] } : {}),
        // A present span's outcome (ADR-0033 amendment 6), last; no other
        // span carries the key, so no earlier key list moves.
        ...(present !== undefined && terms.presentOutcome !== undefined ? { [terms.presentOutcome]: present.outcome } : {}),
        // A citing span's outcome (ADR-0033 amendment 7), last; no other
        // span carries the key, so no earlier key list moves.
        ...(citing !== undefined && terms.citeOutcome !== undefined ? { [terms.citeOutcome]: citing.outcome } : {}),
      }),
    );
  }

  // --- Final output relationships ---

  // Output wasGeneratedBy the last inference or synthesis span
  const synthesisSpan = spans.find(s => s.name === 'synthesis');
  const lastInference = inferenceSpans.length > 0
    ? inferenceSpans[inferenceSpans.length - 1]
    : undefined;
  const generatorSpan = synthesisSpan || lastInference;

  if (generatorSpan) {
    const generatorUrn = synthesisSpan
      ? vocab.urn(packageId, 'synthesis', synthesisSpan.spanId)
      : vocab.urn(packageId, 'inference', generatorSpan.spanId);

    // Add synthesis activity if it exists
    if (synthesisSpan) {
      graph.push(
        makeActivityNode(generatorUrn, {
          'dcterms:description': 'Output synthesis',
          ...provWasAssociatedWith(modelUrn),
          ...(synthesisSpan.startTimeUnixNano
            ? { 'prov:startedAtTime': xsdDateTime(nanoToIso(synthesisSpan.startTimeUnixNano)) }
            : {}),
          ...(synthesisSpan.endTimeUnixNano
            ? { 'prov:endedAtTime': xsdDateTime(nanoToIso(synthesisSpan.endTimeUnixNano)) }
            : {}),
        }),
      );
    }

    // Output wasGeneratedBy
    graph.push(
      makeEntityNode(vocab.urn(packageId, 'output', outputHash), {
        ...provWasGeneratedBy(generatorUrn),
        ...(dataResponseUrns.length > 0
          ? provWasDerivedFrom(dataResponseUrns)
          : {}),
      }),
    );
  }

  // Add data responses to inference used list (inference used data to synthesize)
  if (dataResponseUrns.length > 0 && inferenceUrns.length > 0) {
    const lastInferenceUrn = inferenceUrns[inferenceUrns.length - 1];
    const existing = graph.find(n => n['@id'] === lastInferenceUrn);
    if (existing && Array.isArray(existing['prov:used'])) {
      for (const dUrn of dataResponseUrns) {
        (existing['prov:used'] as ProvNodeRef[]).push(provRef(dUrn));
      }
    }
  }

  // --- Skill hadPlan relationship ---
  if (skillHash && inferenceUrns.length > 0) {
    graph.push(
      makeActivityNode(inferenceUrns[0], {
        'prov:qualifiedAssociation': {
          '@type': 'prov:Association',
          'prov:agent': provRef(modelUrn),
          'prov:hadPlan': provRef(vocab.urn(packageId, 'skill', skillHash)),
        },
      }),
    );
  }

  return makeProvGraph(vocab.context(), graph);
}
