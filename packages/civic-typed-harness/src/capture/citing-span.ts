// The citing span (CAPTURE group; ADR-0033 amendment 7). A `cite_values`
// call is the producer's own step in a run that offers it: the model names
// where each value it will cite stands, as a list of locations in the call's
// arguments (each a call, a row and a column, in `tool.arguments` as every
// call's are), and the producer answers the call itself. It reads each value
// from the whole result the named call returned, gives it a citation number,
// and refuses a location it cannot read. It is recorded as a tool span like
// any other (`mcp_tool_call`), with `tool.operation_type` `cite_values` and one
// outcome attribute, `tool.cite_outcome`: `accepted` when the producer read a
// value at every location the call named, `partly-accepted` when it read at
// least one and refused at least one, `refused` when it read none. No source
// sees the call, so the builders that read tool spans treat it as they treat
// a load span, a search span and a present span: the provenance graph mints
// no source agent and no data-response entity for it, and the dataSources
// population skips it in place. A citing span that carries a failure or a
// source's, a server's or a pack's attribute is refused: no source, server or
// pack took part in it.
//
// The names (the operation type, the attribute and its three values) were
// drafted, then ruled as drafted in npstorey/civic-ai-tools-website#837,
// comment 7398226809 (ADR-0033 amendment 7).
//
// The harness does not check the locations against the run's results: the
// results are not in the trace, and reading them is the producer's step. Nor
// does it link the span to the data responses of the calls it names.
//
// This module is not part of the package's entry; the civic layer re-exports
// what callers need (`CitingSpanError`).

/** The span attribute value that marks a citing span. */
const CITE_VALUES_OPERATION_TYPE = 'cite_values';

/** The three outcomes of a citing span, in that order: `accepted`, the
 *  producer read a value at every location the call named; `partly-accepted`,
 *  at least one and not every one; `refused`, none. The format group declares
 *  the same three as `CITE_OUTCOMES` for callers. */
const CITING_SPAN_OUTCOMES: readonly string[] = ['accepted', 'partly-accepted', 'refused'];

/** The attributes a citing span must not carry: a failure, and the
 *  attributes that name a source, a server, an alias, a pack or a wire name.
 *  `error` is refused only when it is the boolean `true`. */
const REFUSED_ON_A_CITING_SPAN = ['error', 'mcp.source', 'mcp.server.id', 'mcp.alias', 'mcp.pack_id', 'tool.upstream_name'] as const;

/** Does this span's `tool.operation_type` mark it as a citing span? */
export function isCitingSpan(
  attributes: ReadonlyArray<{ key: string; value?: { stringValue?: string } }> | undefined,
): boolean {
  return attributes?.find((a) => a.key === 'tool.operation_type')?.value?.stringValue === CITE_VALUES_OPERATION_TYPE;
}

/** The attribute a citing span's refusal names. */
export type CitingSpanAttribute =
  | 'tool.cite_outcome'
  | 'error'
  | 'mcp.source'
  | 'mcp.server.id'
  | 'mcp.alias'
  | 'mcp.pack_id'
  | 'tool.upstream_name';

/** A citing span that does not state how the step ended, or states a
 *  participant that took no part in it (ADR-0033 amendment 7): its
 *  `tool.cite_outcome` is absent, not a string, or not `accepted`,
 *  `partly-accepted` or `refused`; or it carries `error: true`, `mcp.source`,
 *  `mcp.server.id`, `mcp.alias`, `mcp.pack_id` or `tool.upstream_name`.
 *  Refused when the provenance graph is built, before any node. */
export class CitingSpanError extends Error {
  /** The span's id. */
  readonly spanId: string;
  /** The attribute refused. */
  readonly attribute: CitingSpanAttribute;
  constructor(spanId: string, attribute: CitingSpanAttribute, problem: string) {
    super(
      `citing span ${spanId}: ${attribute} ${problem}; a citing span states its outcome (accepted, partly-accepted or refused)`
        + ' as a string, and no failure, source, server, alias, pack or wire name',
    );
    this.name = 'CitingSpanError';
    this.spanId = spanId;
    this.attribute = attribute;
  }
}

/** What a citing span states: its outcome. */
export interface CitingSpanReading {
  outcome: string;
}

type SpanAttributes = ReadonlyArray<{ key: string; value?: { stringValue?: string; boolValue?: boolean } }>;

/** Read a citing span's outcome, or refuse the span with `CitingSpanError`
 *  (ADR-0033 amendment 7). The outcome is read from its `stringValue` only:
 *  an outcome written in another value shape, or with none, is not a string
 *  and is refused, never read as absent. */
export function readCitingSpan(spanId: string, attributes: SpanAttributes): CitingSpanReading {
  // What no source, server or pack took part in, the span must not say one did.
  for (const key of REFUSED_ON_A_CITING_SPAN) {
    const attribute = attributes.find((a) => a.key === key);
    if (attribute === undefined) continue;
    if (key === 'error') {
      if (attribute.value?.boolValue === true) {
        throw new CitingSpanError(spanId, 'error', 'is true; no source received a cite_values call, so none failed it');
      }
      continue;
    }
    throw new CitingSpanError(spanId, key, 'is present; no source, server or pack took part in a cite_values call');
  }

  const outcomeAttribute = attributes.find((a) => a.key === 'tool.cite_outcome');
  if (outcomeAttribute === undefined) {
    throw new CitingSpanError(spanId, 'tool.cite_outcome', 'is absent');
  }
  const outcome = outcomeAttribute.value?.stringValue;
  if (typeof outcome !== 'string' || !CITING_SPAN_OUTCOMES.includes(outcome)) {
    throw new CitingSpanError(spanId, 'tool.cite_outcome', `${JSON.stringify(outcome ?? null)} is not one of ${CITING_SPAN_OUTCOMES.join(', ')}`);
  }
  return { outcome };
}
