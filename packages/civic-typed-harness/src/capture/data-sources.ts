// Data-source population (CAPTURE group) — walks the trace's `mcp_tool_call`
// spans plus the caller-supplied tool-call summary to produce one
// `dataSources` entry per (source, datasetId) tuple. Relocated from
// civic-ai-tools-website `src/lib/evidence/data-sources.ts:78–185` per the S2
// brief §1.
//
// THE SEAM (civic-ai-tools#244 P2). This module imports nothing civic: the
// tool-name → source-id resolver, the source registry (catalog types,
// endpoints, the dataset-keyed vs aggregate split), the fallback source id
// and the dataset-keyed fact all arrive as parameters, every one of them
// required. The civic defaults are applied one layer up, in
// `src/civic/data-sources.ts`, which exports the package's `buildDataSources`,
// `resolveToolSource` and `DataSourceOptions` under their existing names and
// signatures.
//
// `DataSourceEntry` is produce-core's envelope input shape — the harness
// populates it, never redefines it.

import type { DataSourceEntry } from '@typedstandards/produce-core';
import { isLoadSpan } from './load-span.ts';
import { isSearchSpan } from './search-span.ts';
import { isPresentSpan } from './present-span.ts';
import { isCitingSpan } from './citing-span.ts';

export type { DataSourceEntry };

/** The caller-supplied per-tool-call summary the population walks alongside
 *  the trace. */
export interface ToolCallSummary {
  name: string;
  args: Record<string, unknown>;
  /** Did the producer record this call as FAILED, returning no data (the
   *  source answered with an error, did not answer, or was never sent it)? A
   *  call recorded as failed asserts no access: it contributes no dataset-keyed
   *  entry and marks no aggregate source accessed (see `buildDataSources`).
   *
   *  Optional, and absent is absent: a producer that records no outcome
   *  passes neither this nor `failureKind`, and gets exactly the entries it
   *  got before the fields existed. Absence means "not recorded as failed",
   *  never "succeeded". Added 0.4.0. */
  failed?: boolean;
  /** The producer's own label for why the call failed, carried so a
   *  caller can hand its record through unchanged. An open string with no
   *  normative vocabulary: the harness never interprets it, and this module
   *  never reads it. `failed` is the assertion and `failureKind` only a label
   *  on one — a summary carrying a kind but no `failed` is not treated as a
   *  rejection. Added 0.4.0. */
  failureKind?: string;
}

/** The span shape the resolver inspects. Exported for the civic layer's
 *  signatures; the package entry does not export it. */
export interface TraceSpan {
  name: string;
  attributes?: Array<{ key: string; value?: { stringValue?: string; intValue?: string; boolValue?: boolean } }>;
}

function getToolSpans(trace: Record<string, unknown>): TraceSpan[] {
  try {
    // Untyped walk over the caller's trace shape.
    const spans = (trace as any)?.resourceSpans?.[0]?.scopeSpans?.[0]?.spans;
    if (!Array.isArray(spans)) return [];
    return (spans as TraceSpan[]).filter((s) => s.name === 'mcp_tool_call');
  } catch {
    return [];
  }
}

function spanAttr(span: TraceSpan | undefined, key: string): string | undefined {
  if (!span) return undefined;
  const attr = span.attributes?.find((a) => a.key === key);
  return attr?.value?.stringValue ?? attr?.value?.intValue ?? undefined;
}

/** Every input the population reads besides the calls and the trace, each
 *  one explicit. */
export interface DataSourceBuildConfig {
  /** Tool-name → source-id resolver (fallback when a span carries no
   *  `mcp.source` attribute). */
  resolver: (toolName: string) => string | undefined;
  /** Source id → catalog type and, for an aggregate source, the portal URL of
   *  its single entry; for a per-portal source, the name of the call argument
   *  that carries the portal each call named. Insertion order is emission
   *  order. */
  registry: Record<string, { catalogType: string; aggregatePortalUrl?: string; portalArgument?: string }>;
  /** Source id for calls neither the trace nor the resolver can identify. */
  fallbackSourceId: string;
  /** Is this source dataset-keyed (one entry per dataset)? Supplied by the
   *  caller, consistent with `registry`. */
  isDatasetKeyed: (sourceId: string) => boolean;
}

/**
 * The portal a per-portal source's call named, as a URL parser writes the
 * value, or `undefined` when the value names none this function can state.
 *
 * The entry records the value the call named, as a URL parser writes it:
 * scheme and host lowercased, a default port dropped, the path kept, one
 * trailing slash removed. Two values that give the same string are one portal.
 * The CKAN server the reference instance hosts (the fork
 * `npstorey/ckan-mcp-server` at 39ae5695, `src/utils/http.ts`) refuses a value
 * that does not parse as an `http:` or `https:` URL (`validateServerUrl`,
 * `:584-594`), and may send the call to a configured API address instead of
 * the value (`:939-948`); the entry states what the call named, not where the
 * server sent it.
 *
 * A value with a user name or password, a query or a fragment states nothing:
 * a credential is not part of a portal and must not reach signed bytes, and the
 * server would put its API path inside the query or fragment rather than after
 * the portal's path. Nor does a value that is not a string. The server's own
 * table of known portals, which redirects a configured host to the address the
 * table gives it (`:939-948`), is the server's configuration and is not read
 * here: the entry states the portal the call named.
 */
function portalNamedBy(value: unknown): string | undefined {
  if (typeof value !== 'string' || /[?#]/.test(value)) return undefined;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
  if (url.username !== '' || url.password !== '') return undefined;
  const path = url.pathname.endsWith('/') ? url.pathname.slice(0, -1) : url.pathname;
  return `${url.origin}${path}`;
}

/**
 * Resolve the MCP source for a tool call. Prefers the `mcp.source` attribute
 * recorded on the matching `mcp_tool_call` span (the trace is the source of
 * truth); falls back to the resolver's static mapping for packages written
 * before source tagging or callers that ship an empty trace.
 *
 * Tool calls are paired to spans by index — the reference capture emits one
 * span per call in order, so positional matching is exact in the normal
 * flow. When the counts diverge, the static resolver still identifies the
 * source.
 */
export function resolveToolSourceWith(
  toolCall: ToolCallSummary,
  span: TraceSpan | undefined,
  resolver: (toolName: string) => string | undefined,
  fallbackSourceId: string,
): string {
  return spanAttr(span, 'mcp.source')
    ?? resolver(toolCall.name)
    ?? fallbackSourceId;
}

/**
 * Build the per-source evidence-package `dataSources` array.
 *
 * Dataset-keyed sources (Socrata) contribute one entry per unique
 * `dataset_id` observed across tool calls that also carried a `portal`
 * argument; a dataset-keyed call that carried no portal contributes NO
 * entry (the loop body says why). Aggregate sources (Data Commons,
 * Boston OpenContext — registry entries carrying `aggregatePortalUrl`)
 * contribute a single entry when any of their tool calls was made. Per-portal
 * sources (registry entries naming `portalArgument`, the call argument that
 * carries the portal: the CKAN server's `server_url`) contribute one entry per
 * distinct portal their calls named, in first-seen order, with no
 * `datasetId`; a call that names no portal there contributes none
 * (`portalNamedBy` says what names one). An entry naming `portalArgument` is
 * per-portal whatever else it carries: its `aggregatePortalUrl` is not read,
 * and the walk takes the fact from the registry entry, not from
 * `isDatasetKeyed`. Unknown source ids contribute no entry. Each entry is
 * tagged with `sourceId` so downstream consumers can distinguish provenance.
 * Emission order: sources in registry insertion order, each source's entries
 * in first-seen order — for the dataset-keyed and aggregate sources alone,
 * the reference implementation's order.
 *
 * A call the producer recorded as FAILED (`ToolCallSummary.failed`) asserts
 * no access and contributes nothing on either branch: no dataset-keyed entry
 * for a dataset it never read, and no accessed-marking of its aggregate
 * source. It keeps its POSITION in the walk, because calls are paired to
 * spans by index. The call is still on the PROV-O graph's tool-call
 * activities and in the caller's own `queries[]` — what it is not is an
 * assertion, inside signed bytes, that a source was reached at a timestamp.
 *
 * A LOAD CALL — one whose span's `tool.operation_type` is `load_source`
 * (ADR-0033 amendment 2) — contributes nothing either: the instance's loop
 * answered it and no source did. It too keeps its position in the walk. So
 * does a SEARCH CALL, whose span's `tool.operation_type` is `find_source`
 * (amendment 5), a PRESENT CALL, whose span's `tool.operation_type` is
 * `present_result` (amendment 6), and a CITING CALL, whose span's
 * `tool.operation_type` is `cite_values` (amendment 7).
 *
 * The run's portal is not a parameter: an entry states the portal the call
 * carried, never the run's (the civic layer's `buildDataSources` keeps its
 * inert `fallbackPortal` positional for existing callers).
 */
export function buildDataSourcesWith(
  toolCalls: ToolCallSummary[],
  trace: Record<string, unknown>,
  now: string,
  config: DataSourceBuildConfig,
): DataSourceEntry[] {
  const { resolver, registry, fallbackSourceId } = config;

  const toolSpans = getToolSpans(trace);
  const datasetKeyed = new Map<string, Map<string, { portalUrl: string; datasetId: string }>>();
  const aggregateAccessed = new Set<string>();
  // Per-portal source id → the portals its calls named, in first-seen order.
  const portalsNamed = new Map<string, Set<string>>();

  for (let i = 0; i < toolCalls.length; i++) {
    const tc = toolCalls[i];
    // A call the producer recorded as rejected reached no data, so it mints
    // no entry on either branch below. The walk keeps its index rather than
    // filtering the list: `resolveToolSourceWith` pairs a call to `toolSpans[i]`,
    // and a filtered list would shift every later call onto the wrong span.
    if (tc.failed) continue;
    // A load call (its span's `tool.operation_type` is `load_source`, ADR-0033
    // amendment 2) reached no source, so it mints no entry. Skipped in place,
    // for the same reason as a failed call.
    if (isLoadSpan(toolSpans[i]?.attributes)) continue;
    // A search call (its span's `tool.operation_type` is `find_source`,
    // ADR-0033 amendment 5): the instance answered it and no source saw it,
    // so it mints no entry either. Skipped in place, for the same reason.
    if (isSearchSpan(toolSpans[i]?.attributes)) continue;
    // A present call (its span's `tool.operation_type` is `present_result`,
    // ADR-0033 amendment 6): the producer's own step, which no source saw, so
    // it mints no entry either. Skipped in place, for the same reason.
    if (isPresentSpan(toolSpans[i]?.attributes)) continue;
    // A citing call (its span's `tool.operation_type` is `cite_values`,
    // ADR-0033 amendment 7): the producer's own step, which read values from
    // results the run already holds and which no source saw, so it mints no
    // entry either. Skipped in place, for the same reason.
    if (isCitingSpan(toolSpans[i]?.attributes)) continue;
    const source = resolveToolSourceWith(tc, toolSpans[i], resolver, fallbackSourceId);
    const portalArgument = registry[source]?.portalArgument;
    if (portalArgument !== undefined) {
      // A per-portal source: the call states the portal it named in the
      // argument its registry entry names. A call that names none there mints
      // no entry, and nothing stands in for it — not the run's portal, not
      // the entry's `aggregatePortalUrl`.
      const portalUrl = portalNamedBy(tc.args[portalArgument]);
      if (portalUrl !== undefined) {
        let portals = portalsNamed.get(source);
        if (!portals) {
          portals = new Set();
          portalsNamed.set(source, portals);
        }
        portals.add(portalUrl);
      }
    } else if (config.isDatasetKeyed(source)) {
      const datasetId = tc.args.dataset_id as string | undefined;
      const portal = tc.args.portal as string | undefined;
      // An entry is minted only from what the call carried: a dataset id AND
      // a portal. A dataset-keyed call with a dataset id and no portal
      // contributes no entry. `DataSourceEntry.portalUrl` is a required
      // string (produce-core), so "an entry with no portal" is not a shape
      // this package can emit; and substituting the run's portal
      // (`fallbackPortal`, before 0.3.1) attributed the call to a portal it
      // never addressed. Omission is the honest shape — the call is still on
      // the PROV-O graph's tool-call activities, stated without a portal.
      // The branch is latent for the reference producer, whose loop injects
      // the run portal into `get_data` arguments before the record is built
      // (run-tool-loop.ts:799 at the time of writing); any caller whose
      // summary carries `dataset_id` without `portal` reaches it.
      if (datasetId && portal) {
        let byDataset = datasetKeyed.get(source);
        if (!byDataset) {
          byDataset = new Map();
          datasetKeyed.set(source, byDataset);
        }
        if (!byDataset.has(datasetId)) {
          byDataset.set(datasetId, { portalUrl: `https://${portal}`, datasetId });
        }
      }
    } else if (registry[source]?.aggregatePortalUrl !== undefined) {
      aggregateAccessed.add(source);
    }
    // Unknown sources contribute no dataSources entry (their provenance is
    // still visible on the PROV-O graph's tool-call activities).
  }

  const entries: DataSourceEntry[] = [];
  for (const [sourceId, info] of Object.entries(registry)) {
    if (info.portalArgument !== undefined) {
      for (const portalUrl of portalsNamed.get(sourceId) ?? []) {
        entries.push({
          sourceId,
          catalogType: info.catalogType,
          portalUrl,
          accessTimestamp: now,
        });
      }
    } else if (info.aggregatePortalUrl === undefined) {
      const byDataset = datasetKeyed.get(sourceId);
      if (!byDataset) continue;
      for (const { portalUrl, datasetId } of byDataset.values()) {
        entries.push({
          sourceId,
          catalogType: info.catalogType,
          portalUrl,
          datasetId,
          datasetUrl: `${portalUrl}/d/${datasetId}`,
          accessTimestamp: now,
        });
      }
    } else if (aggregateAccessed.has(sourceId)) {
      entries.push({
        sourceId,
        catalogType: info.catalogType,
        portalUrl: info.aggregatePortalUrl,
        accessTimestamp: now,
      });
    }
  }
  return entries;
}
