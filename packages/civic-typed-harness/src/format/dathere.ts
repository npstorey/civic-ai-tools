// datHere envelope policy (FORMAT-EXTENSION group) — the derivations the
// reference app's packager did inline, relocated from civic-ai-tools-website
// `src/lib/evidence/packager.ts` per the S2 brief §1:
//   - `:26`       DATHERE_PRODUCER_PROFILE constant
//   - `:286–301`  `org.civicaitools.environment` extension builder
//   - `:393–395`  producerProfile derivation
//   - `:407–410`  content-canonicalization rule selection
//   - `:464–466`  summary-emission decision
//   - `:477–484`  extension layering
//
// Output = explicit envelope-field values for @typedstandards/produce-core's
// `buildEnvelope` (ADR-0021's operating rule: the harness DERIVES, the core
// ASSEMBLES). Byte discipline: every field is emitted exactly when the
// reference packager emitted it, so equivalent inputs produce byte-identical
// canonical JSON through the core's conditional spreads.
//
// The canonicalization rule URIs are verify-core's, reached through
// @typedstandards/produce-core's 0.2.0 re-exports (the harness's single
// declared dependency); the harness re-emits, never redefines, them.

import {
  DATHERE_AG_JUPYTER_CANONICALIZATION,
  LEGACY_JSON_CANONICALIZATION,
  sha256Hex,
} from '@typedstandards/produce-core';

/** The datHere content-profile label (ADR-0004). */
export const DATHERE_CONTENT_PROFILE = 'datHere';

/** Producer Profile auto-derived for the datHere content profile (ADR-0006):
 *  compound `<profile-type>/<profile-subtype>`. */
export const DATHERE_PRODUCER_PROFILE = 'ai-assisted-analysis/datHere';

/** Reverse-DNS key of the auto-emitted environment extension. */
export const ENVIRONMENT_EXTENSION_KEY = 'org.civicaitools.environment';

/** Reverse-DNS key of the composition extension (ADR-0033 §E): what the run's
 *  prompt and tools array were composed from. Emitted under every content
 *  profile, and only when at least one of its fields is passed. */
export const COMPOSITION_EXTENSION_KEY = 'org.civicaitools.composition';

/** A record-field input the derivation refuses (ADR-0033): a value that would
 *  land inside signed bytes in a form the record does not define. Refused
 *  rather than dropped, because dropping it would state absence for a value
 *  the caller did pass. */
export class RecordFieldError extends Error {
  /** The input field the value was passed in. */
  readonly field: string;
  constructor(field: string, message: string) {
    super(`${field}: ${message}`);
    this.name = 'RecordFieldError';
    this.field = field;
  }
}

/** The civicaitools.org reference deployment's value for the environment
 *  extension's `host` field. Config-not-constants — every instance supplies
 *  its own via `DatHereEnvironmentConfig`; the `host` lands under the
 *  envelope hash, so it is never applied silently. */
export const CIVICAITOOLS_ENVIRONMENT_HOST = 'civicaitools.org';

/** Per-instance configuration for the environment extension. */
export interface DatHereEnvironmentConfig {
  /** Publishing host recorded in `org.civicaitools.environment.host`. */
  host: string;
}

/** The civicaitools.org reference deployment's values. Passed explicitly by
 *  the reference app — never applied as a default. */
export const CIVICAITOOLS_ENVIRONMENT_CONFIG: DatHereEnvironmentConfig = {
  host: CIVICAITOOLS_ENVIRONMENT_HOST,
};

/**
 * Derive the envelope's `producerProfile` (ADR-0006): the explicit value when
 * supplied, else auto-derived from the datHere content profile, else
 * `undefined` (and thereby unemitted — pre-ADR-0006 canonical JSON stays
 * byte-identical).
 */
export function deriveProducerProfile(
  producerProfile?: string,
  contentProfile?: string,
): string | undefined {
  return (
    producerProfile
    ?? (contentProfile === DATHERE_CONTENT_PROFILE
      ? DATHERE_PRODUCER_PROFILE
      : undefined)
  );
}

/**
 * Select the content-canonicalization rule URI (spec §8.2) for a content
 * profile: `dathere-ag-jupyter/v1` for datHere (fingerprints the executed
 * notebook), `legacy-json/v1` for everything else (whole-package rule).
 */
export function selectContentCanonicalization(contentProfile?: string): string {
  return contentProfile === DATHERE_CONTENT_PROFILE
    ? DATHERE_AG_JUPYTER_CANONICALIZATION
    : LEGACY_JSON_CANONICALIZATION;
}

/**
 * Summary-emission decision (ADR-0004 §7): the datHere profile REQUIRES the
 * summary in canonical JSON (covered by the envelope hash); every other
 * profile keeps it off-envelope (DB-row only in the reference app), so their
 * package hashes stay byte-identical to pre-ADR-0004 behavior. Returns the
 * value to pass as the envelope's `summary` field, or `undefined` to omit.
 */
export function deriveSummaryEmission(
  contentProfile?: string,
  summary?: string,
): string | undefined {
  return contentProfile === DATHERE_CONTENT_PROFILE && summary
    ? summary
    : undefined;
}

/** One MCP server the run had available, as the environment extension carries
 *  it — spec §8.7.1 requirement 3: an object with `url` and optional `name`.
 *  The CALLER supplies the order and the names; the harness neither sorts nor
 *  invents them. */
export interface DatHereMcpServer {
  /** The server's configured address. */
  url: string;
  /** Optional label for the server (the reference caller passes the source
   *  id). Omitted from the emitted object when absent, so a nameless entry
   *  stays byte-identical to the pre-0.5.0 single-server shape. */
  name?: string;
}

/** Normalize the two accepted `mcpServers` inputs to the emitted array.
 *
 *  A bare string is the pre-0.5.0 shape — the trace's skill-fetch URL — and
 *  yields at most the one `{ url }` entry, exactly as before. A list is
 *  emitted in the order given, each entry carrying `name` only when the
 *  caller supplied one. An entry with an empty `url` contributes nothing,
 *  which is the same rule the single-URL shape always applied: a server with
 *  no address is stated by absence, never by an empty string. */
function normalizeMcpServers(
  servers: string | readonly DatHereMcpServer[] | undefined,
): Array<{ url: string; name?: string }> {
  if (servers === undefined) return [];
  if (typeof servers === 'string') {
    return servers ? [{ url: servers }] : [];
  }
  return servers
    .filter((server) => Boolean(server.url))
    .map((server) => ({
      url: server.url,
      ...(server.name ? { name: server.name } : {}),
    }));
}

/** The two environment fields stated only when the caller knows them
 *  (ADR-0033 §C, civic-ai-tools#240). */
export interface DatHereRunSettings {
  /** The temperature the model request SENT. Absent when none was sent: the
   *  key is then omitted, never filled. */
  temperature?: number;
  /** The tools array as offered to the model (chat-completions function
   *  tools), in offered order, stated verbatim. Absent when not passed: the
   *  key is then omitted, never `[]`. */
  toolDefinitions?: readonly Record<string, unknown>[];
}

/**
 * Build the `org.civicaitools.environment` extension content for a datHere
 * package. Spec §8.7.1 requirement 3 (as amended in v0.1.11, ADR-0033 §C):
 * `modelVersion`, `mcpServers` and `host` always; `temperature` and
 * `toolDefinitions` when the producer knows them.
 *
 * `mcpServers` accepts EITHER shape (additive since 0.5.0,
 * civic-ai-tools-website#449): a single URL string — the trace's skill-fetch
 * span URL, the only server the pre-0.5.0 builder could name — or the list of
 * servers the run actually had, in the caller's order, each with an optional
 * `name`. The single-URL shape produces byte-identical output to before, so
 * an already-signed package still reproduces.
 *
 * HONEST ABSENCE SINCE 0.7.0 (civic-ai-tools#240, ADR-0033 §C). Until 0.7.0
 * the block stated `temperature: 0` and `toolDefinitions: []` as
 * placeholders — a temperature no request sent, and "no tools" for runs that
 * offered tools. Each is now stated only when the caller passes it, in the
 * key position it always held, so a caller that passes the recorded `0` and
 * `[]` reproduces an earlier package byte for byte.
 */
export function buildDatHereEnvironment(
  model: string,
  mcpServers: string | readonly DatHereMcpServer[] | undefined,
  config: DatHereEnvironmentConfig,
  run: DatHereRunSettings = {},
): Record<string, unknown> {
  const { temperature, toolDefinitions } = checkRunSettings(run);
  return {
    modelVersion: model,
    ...(temperature !== undefined ? { temperature } : {}),
    mcpServers: normalizeMcpServers(mcpServers),
    ...(toolDefinitions !== undefined ? { toolDefinitions } : {}),
    host: config.host,
  };
}

/** Refuse a run setting the block cannot state as given. */
function checkRunSettings(run: DatHereRunSettings): DatHereRunSettings {
  if (run.temperature !== undefined && !(typeof run.temperature === 'number' && Number.isFinite(run.temperature))) {
    throw new RecordFieldError('temperature', 'must be a finite number — the value the request sent');
  }
  if (
    run.toolDefinitions !== undefined
    && !(Array.isArray(run.toolDefinitions)
      && run.toolDefinitions.every((t) => t !== null && typeof t === 'object' && !Array.isArray(t)))
  ) {
    throw new RecordFieldError('toolDefinitions', 'must be an array of tool-definition objects, as offered');
  }
  return run;
}

/** Input to the composite datHere-policy derivation. */
export interface DatHerePolicyInput {
  /** Model identifier (becomes `environment.modelVersion`). */
  model: string;
  /** Content-profile label; absence means the default profile. */
  contentProfile?: string;
  /** Explicit producerProfile — wins over auto-derivation when supplied. */
  producerProfile?: string;
  /** Candidate summary text (emitted only under the datHere profile). */
  summary?: string;
  /** MCP server URL from the trace's skill-fetch span (capture-side
   *  extraction — see src/capture/skill-metadata.ts). Consulted only when
   *  `mcpServers` is absent, so the pre-0.5.0 call shape keeps producing
   *  byte-identical envelopes. */
  skillMcpServerUrl?: string;
  /** Every MCP server the run had available, in the order the caller wants
   *  them emitted, each with an optional `name`
   *  (civic-ai-tools-website#449). When supplied this REPLACES
   *  `skillMcpServerUrl` as the source of `environment.mcpServers`. */
  mcpServers?: readonly DatHereMcpServer[];
  /** The servers the run HAD, as the trace's root span recorded them at run
   *  time (`analysis.mcp_servers`, read by `extractRunAttributes`;
   *  civic-ai-tools-website#495). When supplied it wins over `mcpServers`
   *  (packaging-time) and `skillMcpServerUrl`. */
  runMcpServers?: readonly DatHereMcpServer[];
  /** The temperature the request sent (environment block; omitted when
   *  absent). */
  temperature?: number;
  /** The tools array as offered (environment block; omitted when absent). */
  toolDefinitions?: readonly Record<string, unknown>[];
  /** The `today` the composed prompt stated, `YYYY-MM-DD` (composition block;
   *  civic-ai-tools-website#475). */
  assertedDate?: string;
  /** Every manifest source with the reason it was or was not offered
   *  (composition block). */
  sourcesOffered?: readonly SourceOfferedInput[];
  /** What composed the prompt (composition block). */
  components?: readonly CompositionComponentInput[];
  /** The instance's flows statement in force for the run, by reference
   *  (composition block; ADR-0033 §E as amended 2026-10-18). */
  flowsStatement?: FlowsStatementInput;
  /** How the run's sources were chosen, and the router version that did it
   *  (composition block; ADR-0033 amendment 2). */
  routing?: RoutingInput;
  /** The lowercase hex SHA-256 of the run's harness definition, as the router
   *  computed it (composition block; ADR-0033 amendment 2). */
  definitionHash?: string;
  /** The source inventory the run was routed against and how many of its
   *  entries the model was shown (composition block; ADR-0033 amendment 3). */
  considered?: ConsideredInput;
  /** The routing configuration the run was routed under, with its hash
   *  (composition block; ADR-0033 amendment 5). */
  routingConfiguration?: RoutingConfigurationInput;
  /** Caller-supplied extensions to layer the environment extension onto. */
  extensions?: Record<string, unknown>;
}

/** Why a source was or was not offered to the model (ADR-0033 §E, amended
 *  2026-10-18). A source was offered exactly when its reason is `configured`
 *  or `selected`; `reader-off` and `not-consented` are the reader's states
 *  for a configured source that was not offered. */
export type SourceOfferedReason =
  | 'configured'
  | 'not-configured'
  | 'selected'
  | 'not-selected'
  | 'reader-off'
  | 'not-consented';

/** The six reasons: the four in the order ADR-0033 §E states them, then the
 *  two its 2026-10-18 amendment adds. */
export const SOURCE_OFFERED_REASONS: readonly SourceOfferedReason[] = [
  'configured',
  'not-configured',
  'selected',
  'not-selected',
  'reader-off',
  'not-consented',
];

/** What first put a source in front of the model, on a `sourcesOffered`
 *  entry of a `civicaitools-v2` record (hub ADR-0041; the v2 bundle's
 *  `composition.sourcesOffered` entry states what each value means).
 *  `shortlist`: the source was on the first list, and a rule that calls no
 *  model listed it. `builder`: the source was on the first list because a
 *  narrowing step, a model's, kept it there. `search`: the source was not on
 *  the first list, and a `find_source` call returned it. */
export type SourceListedBy = 'shortlist' | 'search' | 'builder';

/** The three `listedBy` values, in the order the v2 bundle states them. */
export const SOURCE_LISTED_BY: readonly SourceListedBy[] = ['shortlist', 'search', 'builder'];

/** One `sourcesOffered` entry as a caller passes it. `reason` is a string so
 *  the trace extractor's output is accepted as is; the derivation refuses a
 *  value outside `SOURCE_OFFERED_REASONS`. `listedBy` is optional: given, it
 *  is stated as the entry's fourth member, and a value outside
 *  `SOURCE_LISTED_BY` is refused; not given, the entry keeps its three
 *  members, so a record built without it keeps its bytes. */
export interface SourceOfferedInput {
  sourceId: string;
  alias: string;
  reason: string;
  listedBy?: string;
}

/** Where a component's guidance text came from (Q65's three kinds):
 *  `endpoint`, fetched from the source's server at run time; `inline`,
 *  carried in the manifest or composing package; `fallback`, the composer's
 *  stand-in after a fetch failed. */
export type GuidanceOrigin = 'endpoint' | 'inline' | 'fallback';

/** The three origins. */
export const GUIDANCE_ORIGINS: readonly GuidanceOrigin[] = ['endpoint', 'inline', 'fallback'];

/** One `components` entry as a caller passes it. `id` is the manifest
 *  entry's id (or the composing package's name); `version` is omitted when
 *  unknown; `guidanceHash` (lowercase hex SHA-256 of the component's guidance
 *  as composed) and `guidanceOrigin` are present together or not at all.
 *  `reportedName` and `reportedVersion` (ADR-0033 amendment 4) are the
 *  `serverInfo.name` and `serverInfo.version` a remote server stated to the
 *  producer, each omitted when the producer did not read it; the
 *  harness states them as passed and does not compare them with `id` or
 *  `version`. */
export interface CompositionComponentInput {
  id: string;
  version?: string;
  guidanceHash?: string;
  guidanceOrigin?: string;
  reportedName?: string;
  reportedVersion?: string;
}

/** The instance's flows statement, by reference (ADR-0033 §E as amended
 *  2026-10-18; ADR-0036 §D): the address it is served at, the lowercase hex
 *  SHA-256 that is its version, and its `YYYY-MM-DD` date. The record states
 *  these three and never the statement's content. */
export interface FlowsStatementInput {
  url: string;
  hash: string;
  date: string;
}

/** How a run's sources were chosen (ADR-0033 amendment 2; design §5's three
 *  values): `all-sources`, every configured source offered from the first
 *  request; `picker`, a set chosen before the run; `in-loop`, the model loaded
 *  sources during the run through the router's directory. */
export type RoutingMethod = 'all-sources' | 'picker' | 'in-loop';

/** The three methods, in design §5's order. */
export const ROUTING_METHODS: readonly RoutingMethod[] = ['all-sources', 'picker', 'in-loop'];

/** The routing a run used, as a caller passes it (ADR-0033 amendment 2):
 *  `method` and the `version` of the router that routed. `method` is a string
 *  so the trace extractor's output is accepted as is; the derivation refuses
 *  a value outside `ROUTING_METHODS`. */
export interface RoutingInput {
  method: string;
  version: string;
}

/** The inventory a run was routed against, by reference (ADR-0033
 *  amendment 3): its `id`, its `version` in build-metadata form
 *  `<YYYY-MM-DD>.<n>+<hash12>` (the inventory's own version, then the first
 *  twelve hex characters of `hash`), and `hash`, the lowercase hex SHA-256
 *  of the router's canonical JSON of the parsed inventory file. */
export interface ConsideredInventoryInput {
  id: string;
  version: string;
  hash: string;
}

/** What the model was shown, against the inventory (ADR-0033 amendment 3;
 *  the sources-at-scale design's D5 = D): the inventory, its entry count
 *  `total`, the count `listed` of entries the model was shown, and the
 *  `rule` (an open string) and `ruleVersion` that chose them. */
export interface ConsideredInput {
  inventory: ConsideredInventoryInput;
  total: number;
  listed: number;
  rule: string;
  ruleVersion: string;
}

/** The routing configuration a run was routed under (ADR-0033 amendment 5):
 *  the router's object `{ rule: { id, version }, cap, search, inventory: { id,
 *  version, hash } }`, and `hash`, the lowercase hex SHA-256 of the router's
 *  canonical JSON of those four members. `cap` is `'none'` or a positive
 *  whole number in decimal digits with no leading zero; `search` is `'none'`
 *  or `{ method, version }`. */
export interface RoutingConfigurationInput {
  rule: { id: string; version: string };
  cap: string;
  search: string | { method: string; version: string };
  inventory: { id: string; version: string; hash: string };
  hash: string;
}

/** The composition block's inputs (ADR-0033 §E, and amendments 2, 3 and 5). */
export interface CompositionInput {
  assertedDate?: string;
  sourcesOffered?: readonly SourceOfferedInput[];
  components?: readonly CompositionComponentInput[];
  flowsStatement?: FlowsStatementInput;
  routing?: RoutingInput;
  definitionHash?: string;
  considered?: ConsideredInput;
  routingConfiguration?: RoutingConfigurationInput;
}

const ASSERTED_DATE_FORM = /^(\d{4})-(\d{2})-(\d{2})$/;
const SHA256_HEX_FORM = /^[0-9a-f]{64}$/;

/** A `YYYY-MM-DD` string naming a real calendar date. Checked by arithmetic,
 *  not by a `Date`, so the format group reads no clock. */
function isCalendarDate(value: string): boolean {
  const m = ASSERTED_DATE_FORM.exec(value);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]!;
  return day <= days;
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/** The flows statement's keys, in the record's order. */
const FLOWS_STATEMENT_KEYS = ['url', 'hash', 'date'] as const;

/** The routing object's keys, in the record's order. */
const ROUTING_KEYS = ['method', 'version'] as const;

/** The considered object's keys, and its inventory's, in the record's order
 *  (ADR-0033 amendment 3). */
const CONSIDERED_KEYS = ['inventory', 'total', 'listed', 'rule', 'ruleVersion'] as const;
const CONSIDERED_INVENTORY_KEYS = ['id', 'version', 'hash'] as const;

/** The routing configuration's members, and those of its rule, its search
 *  and its inventory, in the record's order (ADR-0033 amendment 5): the
 *  router's object key for key, then its hash. */
const ROUTING_CONFIGURATION_KEYS = ['rule', 'cap', 'search', 'inventory', 'hash'] as const;
const ROUTING_CONFIGURATION_RULE_KEYS = ['id', 'version'] as const;
const ROUTING_CONFIGURATION_SEARCH_KEYS = ['method', 'version'] as const;
const ROUTING_CONFIGURATION_INVENTORY_KEYS = ['id', 'version', 'hash'] as const;

/** A cap: a positive whole number in decimal digits with no leading zero
 *  (the other value is `'none'`). */
const CAP_FORM = /^[1-9][0-9]*$/;

/** An inventory version in build-metadata form: `<YYYY-MM-DD>.<n>+<hash12>`. */
const INVENTORY_VERSION_FORM = /^(\d{4}-\d{2}-\d{2})\.(0|[1-9]\d*)\+([0-9a-f]{12})$/;

/** A plain object (not `null`, not an array). */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** A count: a non-negative integer that JSON states exactly. */
function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/** Any whitespace or control character: a URL parser strips or drops these,
 *  so a string carrying one is not the address it parses to. */
const WHITESPACE_OR_CONTROL = /[\s\u0000-\u001f\u007f]/;

/** An absolute `http:` or `https:` URL, as written (the scheme followed by
 *  `//`), with no credentials and no whitespace or control character. `http:`
 *  is accepted because a local instance serves its statement from
 *  `http://localhost`. */
function isStatementUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value) || WHITESPACE_OR_CONTROL.test(value)) {
    return false;
  }
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  return (parsed.protocol === 'https:' || parsed.protocol === 'http:')
    && parsed.username === ''
    && parsed.password === '';
}

/**
 * Build the `org.civicaitools.composition` extension content (ADR-0033 §E),
 * or `undefined` when no field is passed (the block is then not emitted, and
 * the extensions bytes are those of 0.6.0).
 *
 * Each field is stated as passed, normalized only to the record's key order,
 * and a value outside the record's form is REFUSED with a `RecordFieldError`
 * rather than dropped: dropping it would state absence for a value the
 * caller did pass.
 */
export function buildCompositionExtension(
  input: CompositionInput,
): Record<string, unknown> | undefined {
  const block: Record<string, unknown> = {};

  if (input.assertedDate !== undefined) {
    if (typeof input.assertedDate !== 'string' || !isCalendarDate(input.assertedDate)) {
      throw new RecordFieldError('assertedDate', `must be the YYYY-MM-DD date the prompt stated; got ${JSON.stringify(input.assertedDate)}`);
    }
    block.assertedDate = input.assertedDate;
  }

  if (input.sourcesOffered !== undefined) {
    if (!Array.isArray(input.sourcesOffered)) {
      throw new RecordFieldError('sourcesOffered', 'must be an array');
    }
    const seen = new Set<string>();
    block.sourcesOffered = input.sourcesOffered.map((entry, i) => {
      if (!nonEmptyString(entry?.sourceId) || !nonEmptyString(entry?.alias)) {
        throw new RecordFieldError('sourcesOffered', `entry ${i} needs a non-empty sourceId and alias`);
      }
      if (!(SOURCE_OFFERED_REASONS as readonly string[]).includes(entry.reason)) {
        throw new RecordFieldError('sourcesOffered', `entry ${i} (${entry.sourceId}): reason ${JSON.stringify(entry.reason)} is not one of ${SOURCE_OFFERED_REASONS.join(', ')}`);
      }
      if (seen.has(entry.sourceId)) {
        throw new RecordFieldError('sourcesOffered', `entry ${i}: ${entry.sourceId} is listed twice`);
      }
      seen.add(entry.sourceId);
      // hub ADR-0041: what listed the source, the fourth member, only when
      // given, so an entry built without it keeps its three members.
      // Refused, never dropped, when outside the three values.
      if (entry.listedBy !== undefined && !(SOURCE_LISTED_BY as readonly string[]).includes(entry.listedBy)) {
        throw new RecordFieldError('sourcesOffered', `entry ${i} (${entry.sourceId}): listedBy ${JSON.stringify(entry.listedBy)} is not one of ${SOURCE_LISTED_BY.join(', ')}`);
      }
      return {
        sourceId: entry.sourceId,
        alias: entry.alias,
        reason: entry.reason,
        ...(entry.listedBy !== undefined ? { listedBy: entry.listedBy } : {}),
      };
    });
  }

  if (input.components !== undefined) {
    if (!Array.isArray(input.components)) {
      throw new RecordFieldError('components', 'must be an array');
    }
    block.components = input.components.map((entry, i) => {
      if (!nonEmptyString(entry?.id)) {
        throw new RecordFieldError('components', `entry ${i} needs a non-empty id`);
      }
      if (entry.version !== undefined && !nonEmptyString(entry.version)) {
        throw new RecordFieldError('components', `entry ${i} (${entry.id}): version, when given, is a non-empty string — omit it when unknown`);
      }
      const hasHash = entry.guidanceHash !== undefined;
      const hasOrigin = entry.guidanceOrigin !== undefined;
      if (hasHash !== hasOrigin) {
        throw new RecordFieldError('components', `entry ${i} (${entry.id}): guidanceHash and guidanceOrigin are given together or not at all`);
      }
      if (hasHash && !(typeof entry.guidanceHash === 'string' && SHA256_HEX_FORM.test(entry.guidanceHash))) {
        throw new RecordFieldError('components', `entry ${i} (${entry.id}): guidanceHash is a lowercase hex SHA-256`);
      }
      if (hasOrigin && !(GUIDANCE_ORIGINS as readonly string[]).includes(entry.guidanceOrigin as string)) {
        throw new RecordFieldError('components', `entry ${i} (${entry.id}): guidanceOrigin ${JSON.stringify(entry.guidanceOrigin)} is not one of ${GUIDANCE_ORIGINS.join(', ')}`);
      }
      // ADR-0033 amendment 4: the server's own report, each key only when
      // given, after the keys before it, so an entry built without them keeps
      // its bytes. Refused, never dropped, when not a non-empty string.
      for (const key of ['reportedName', 'reportedVersion'] as const) {
        if (entry[key] !== undefined && !nonEmptyString(entry[key])) {
          throw new RecordFieldError('components', `entry ${i} (${entry.id}): ${key}, when given, is a non-empty string — omit it when the server's report was not read`);
        }
      }
      return {
        id: entry.id,
        ...(entry.version !== undefined ? { version: entry.version } : {}),
        ...(hasHash ? { guidanceHash: entry.guidanceHash, guidanceOrigin: entry.guidanceOrigin } : {}),
        ...(entry.reportedName !== undefined ? { reportedName: entry.reportedName } : {}),
        ...(entry.reportedVersion !== undefined ? { reportedVersion: entry.reportedVersion } : {}),
      };
    });
  }

  // After components, so a block built without it keeps its bytes (routing
  // and definitionHash follow it; ADR-0033 amendment 2).
  if (input.flowsStatement !== undefined) {
    const statement: unknown = input.flowsStatement;
    if (statement === null || typeof statement !== 'object' || Array.isArray(statement)) {
      throw new RecordFieldError('flowsStatement', 'must be an object { url, hash, date }');
    }
    const extra = Object.keys(statement).filter((k) => !(FLOWS_STATEMENT_KEYS as readonly string[]).includes(k));
    if (extra.length > 0) {
      throw new RecordFieldError('flowsStatement', `carries url, hash and date only, never the statement itself; got ${extra.map((k) => JSON.stringify(k)).join(', ')}`);
    }
    const { url, hash, date } = statement as Record<string, unknown>;
    if (!isStatementUrl(url)) {
      throw new RecordFieldError('flowsStatement', `url must be an absolute http: or https: URL with no credentials; got ${JSON.stringify(url)}`);
    }
    if (!(typeof hash === 'string' && SHA256_HEX_FORM.test(hash))) {
      throw new RecordFieldError('flowsStatement', `hash must be a lowercase hex SHA-256; got ${JSON.stringify(hash)}`);
    }
    if (!(typeof date === 'string' && isCalendarDate(date))) {
      throw new RecordFieldError('flowsStatement', `date must be a YYYY-MM-DD calendar date; got ${JSON.stringify(date)}`);
    }
    block.flowsStatement = { url, hash, date };
  }

  // ADR-0033 amendment 2: routing then definitionHash, after flowsStatement,
  // each only when passed, so a block built without them keeps its bytes.
  if (input.routing !== undefined) {
    const routing: unknown = input.routing;
    if (routing === null || typeof routing !== 'object' || Array.isArray(routing)) {
      throw new RecordFieldError('routing', 'must be an object { method, version }');
    }
    const extra = Object.keys(routing).filter((k) => !(ROUTING_KEYS as readonly string[]).includes(k));
    if (extra.length > 0) {
      throw new RecordFieldError('routing', `carries method and version only; got ${extra.map((k) => JSON.stringify(k)).join(', ')}`);
    }
    const { method, version } = routing as Record<string, unknown>;
    if (!(ROUTING_METHODS as readonly unknown[]).includes(method)) {
      throw new RecordFieldError('routing', `method ${JSON.stringify(method)} is not one of ${ROUTING_METHODS.join(', ')}`);
    }
    if (!nonEmptyString(version)) {
      throw new RecordFieldError('routing', `version must be a non-empty string, the router's version; got ${JSON.stringify(version)}`);
    }
    block.routing = { method, version };
  }

  if (input.definitionHash !== undefined) {
    const definitionHash: unknown = input.definitionHash;
    if (!(typeof definitionHash === 'string' && SHA256_HEX_FORM.test(definitionHash))) {
      throw new RecordFieldError('definitionHash', `must be a lowercase hex SHA-256; got ${JSON.stringify(definitionHash)}`);
    }
    block.definitionHash = definitionHash;
  }

  // ADR-0033 amendment 3: considered after definitionHash, only when passed,
  // so a block built without it keeps its bytes.
  if (input.considered !== undefined) {
    block.considered = consideredOf(input.considered);
  }

  // ADR-0033 amendment 5: routingConfiguration after considered, only when
  // passed, so a block built without it keeps its bytes.
  if (input.routingConfiguration !== undefined) {
    block.routingConfiguration = routingConfigurationOf(input.routingConfiguration);
  }

  return Object.keys(block).length > 0 ? block : undefined;
}

/** Check one `considered` input and return it in the record's key order, or
 *  refuse it with `RecordFieldError('considered', …)` (ADR-0033 amendment 3). */
function consideredOf(input: unknown): Record<string, unknown> {
  const fail: (message: string) => never = (message) => {
    throw new RecordFieldError('considered', message);
  };
  if (!isPlainObject(input)) {
    return fail('must be an object { inventory, total, listed, rule, ruleVersion }');
  }
  const extra = Object.keys(input).filter((k) => !(CONSIDERED_KEYS as readonly string[]).includes(k));
  if (extra.length > 0) {
    fail(`carries inventory, total, listed, rule and ruleVersion only; got ${extra.map((k) => JSON.stringify(k)).join(', ')}`);
  }
  const { inventory, total, listed, rule, ruleVersion } = input;
  if (!isPlainObject(inventory)) {
    fail('inventory must be an object { id, version, hash }');
  }
  const inventoryObject = inventory as Record<string, unknown>;
  const extraInventory = Object.keys(inventoryObject).filter((k) => !(CONSIDERED_INVENTORY_KEYS as readonly string[]).includes(k));
  if (extraInventory.length > 0) {
    fail(`inventory carries id, version and hash only; got ${extraInventory.map((k) => JSON.stringify(k)).join(', ')}`);
  }
  const { id, version, hash } = inventoryObject;
  if (!nonEmptyString(id)) {
    fail(`inventory.id must be a non-empty string; got ${JSON.stringify(id)}`);
  }
  if (!(typeof hash === 'string' && SHA256_HEX_FORM.test(hash))) {
    fail(`inventory.hash must be a lowercase hex SHA-256; got ${JSON.stringify(hash)}`);
  }
  const versionMatch = typeof version === 'string' ? INVENTORY_VERSION_FORM.exec(version) : null;
  if (!versionMatch || !isCalendarDate(versionMatch[1]!)) {
    fail(`inventory.version must be <YYYY-MM-DD>.<n>+<hash12>, a calendar date, a counter and twelve lowercase hex characters; got ${JSON.stringify(version)}`);
  }
  if (versionMatch![3] !== (hash as string).slice(0, 12)) {
    fail(`inventory.version's build metadata ${JSON.stringify(versionMatch![3])} is not the first twelve characters of inventory.hash`);
  }
  if (!isCount(total)) {
    fail(`total must be a non-negative integer, the inventory's entry count; got ${JSON.stringify(total)}`);
  }
  if (!isCount(listed)) {
    fail(`listed must be a non-negative integer, the count the model was shown; got ${JSON.stringify(listed)}`);
  }
  if ((listed as number) > (total as number)) {
    fail(`listed (${listed}) is more than total (${total})`);
  }
  if (!nonEmptyString(rule)) {
    fail(`rule must be a non-empty string; got ${JSON.stringify(rule)}`);
  }
  if (!nonEmptyString(ruleVersion)) {
    fail(`ruleVersion must be a non-empty string; got ${JSON.stringify(ruleVersion)}`);
  }
  return { inventory: { id, version, hash }, total, listed, rule, ruleVersion };
}

/** The router's canonical JSON of a value made of strings and plain objects
 *  only, which is every value a routing configuration holds: RFC 8785 (JCS)
 *  restricted to those, members in the order of their names' UTF-16 code
 *  units, no whitespace, each string as `JSON.stringify` writes it. The
 *  router's `canonicalJson` (packages/civic-typed-router/src/core/
 *  canonical-json.ts) gives the same text for such a value; the harness
 *  spells it here because it does not depend on the router (ADR-0033
 *  amendment 5). */
function canonicalStringJson(value: string | Record<string, unknown>): string {
  if (typeof value === 'string') return JSON.stringify(value);
  const members = Object.keys(value)
    .sort()
    .map((name) => `${JSON.stringify(name)}:${canonicalStringJson(value[name] as string | Record<string, unknown>)}`);
  return `{${members.join(',')}}`;
}

/** Check one `routingConfiguration` input and return it in the record's key
 *  order, or refuse it with `RecordFieldError('routingConfiguration', …)`
 *  (ADR-0033 amendment 5). The hash is recomputed: every member it covers is
 *  in the record, so a hash that is not theirs would state a configuration
 *  the run was not routed under. */
function routingConfigurationOf(input: unknown): Record<string, unknown> {
  const fail: (message: string) => never = (message) => {
    throw new RecordFieldError('routingConfiguration', message);
  };
  /** One nested member: a plain object of exactly `keys`, each a non-empty
   *  string. */
  const closed = (member: string, value: unknown, keys: readonly string[]): Record<string, string> => {
    if (!isPlainObject(value)) {
      return fail(`${member} must be an object { ${keys.join(', ')} }; got ${JSON.stringify(value)}`);
    }
    const extraKeys = Object.keys(value).filter((k) => !keys.includes(k));
    if (extraKeys.length > 0) {
      fail(`${member} carries ${keys.join(', ')} only; got ${extraKeys.map((k) => JSON.stringify(k)).join(', ')}`);
    }
    for (const key of keys) {
      if (!nonEmptyString(value[key])) {
        fail(`${member}.${key} must be a non-empty string; got ${JSON.stringify(value[key])}`);
      }
    }
    return value as Record<string, string>;
  };
  if (!isPlainObject(input)) {
    return fail('must be an object { rule, cap, search, inventory, hash }');
  }
  const missing = ROUTING_CONFIGURATION_KEYS.filter((k) => !Object.hasOwn(input, k));
  if (missing.length > 0) {
    fail(`carries rule, cap, search, inventory and hash; missing ${missing.join(', ')}`);
  }
  const extra = Object.keys(input).filter((k) => !(ROUTING_CONFIGURATION_KEYS as readonly string[]).includes(k));
  if (extra.length > 0) {
    fail(`carries rule, cap, search, inventory and hash only; got ${extra.map((k) => JSON.stringify(k)).join(', ')}`);
  }
  const rule = closed('rule', input.rule, ROUTING_CONFIGURATION_RULE_KEYS);
  const { cap } = input;
  if (!(typeof cap === 'string' && (cap === 'none' || CAP_FORM.test(cap)))) {
    fail(`cap must be 'none' or a positive whole number in decimal digits with no leading zero; got ${JSON.stringify(cap)}`);
  }
  const search = input.search === 'none'
    ? 'none'
    : (() => {
        if (typeof input.search === 'string') {
          return fail(`search must be 'none' or an object { method, version }; got ${JSON.stringify(input.search)}`);
        }
        const s = closed('search', input.search, ROUTING_CONFIGURATION_SEARCH_KEYS);
        return { method: s.method, version: s.version };
      })();
  const inventoryValue = input.inventory;
  if (!isPlainObject(inventoryValue)) {
    return fail(`inventory must be an object { id, version, hash }; got ${JSON.stringify(inventoryValue)}`);
  }
  const extraInventory = Object.keys(inventoryValue).filter((k) => !(ROUTING_CONFIGURATION_INVENTORY_KEYS as readonly string[]).includes(k));
  if (extraInventory.length > 0) {
    fail(`inventory carries id, version and hash only; got ${extraInventory.map((k) => JSON.stringify(k)).join(', ')}`);
  }
  for (const key of ['id', 'version'] as const) {
    if (!nonEmptyString(inventoryValue[key])) {
      fail(`inventory.${key} must be a non-empty string; got ${JSON.stringify(inventoryValue[key])}`);
    }
  }
  if (!(typeof inventoryValue.hash === 'string' && SHA256_HEX_FORM.test(inventoryValue.hash))) {
    fail(`inventory.hash must be a lowercase hex SHA-256; got ${JSON.stringify(inventoryValue.hash)}`);
  }
  const inventory = {
    id: inventoryValue.id as string,
    version: inventoryValue.version as string,
    hash: inventoryValue.hash as string,
  };
  const { hash } = input;
  if (!(typeof hash === 'string' && SHA256_HEX_FORM.test(hash))) {
    fail(`hash must be a lowercase hex SHA-256; got ${JSON.stringify(hash)}`);
  }
  const configuration = {
    rule: { id: rule.id, version: rule.version },
    cap: cap as string,
    search,
    inventory,
  };
  const computed = sha256Hex(canonicalStringJson(configuration));
  if (computed !== hash) {
    fail(`hash ${JSON.stringify(hash)} is not the SHA-256 of the canonical JSON of rule, cap, search and inventory (${computed})`);
  }
  return { ...configuration, hash };
}

/** The derived envelope-field values, ready to spread into produce-core's
 *  `EnvelopeInput`. Fields are `undefined` exactly when the reference
 *  packager left them unemitted. */
export interface DatHereEnvelopeFields {
  producerProfile?: string;
  contentCanonicalization: string;
  summary?: string;
  extensions?: Record<string, unknown>;
}

/**
 * Composite derivation: everything the reference packager derived inline for
 * the datHere policy, as one call. Non-datHere inputs pass through with only
 * the legacy canonicalization rule and any caller-supplied extensions —
 * byte-identical envelopes via the core's conditional spreads.
 */
export function deriveDatHereEnvelopeFields(
  input: DatHerePolicyInput,
  config: DatHereEnvironmentConfig,
): DatHereEnvelopeFields {
  const extensions: Record<string, unknown> = { ...(input.extensions ?? {}) };
  if (input.contentProfile === DATHERE_CONTENT_PROFILE) {
    extensions[ENVIRONMENT_EXTENSION_KEY] = buildDatHereEnvironment(
      input.model,
      // The servers the run HAD when the trace recorded them (#495), else the
      // caller's packaging-time list, else the single skill-fetch URL — an
      // input carrying none still emits `mcpServers: []`.
      input.runMcpServers ?? input.mcpServers ?? input.skillMcpServerUrl,
      config,
      { temperature: input.temperature, toolDefinitions: input.toolDefinitions },
    );
  } else {
    // Outside datHere the two settings land nowhere, but a malformed value is
    // still refused rather than silently ignored.
    checkRunSettings({ temperature: input.temperature, toolDefinitions: input.toolDefinitions });
  }
  // Every content profile: appended after the caller's extensions and the
  // environment block, and only when a field was passed (ADR-0033 §E).
  const composition = buildCompositionExtension({
    assertedDate: input.assertedDate,
    sourcesOffered: input.sourcesOffered,
    components: input.components,
    flowsStatement: input.flowsStatement,
    routing: input.routing,
    definitionHash: input.definitionHash,
    considered: input.considered,
    routingConfiguration: input.routingConfiguration,
  });
  if (composition !== undefined) {
    extensions[COMPOSITION_EXTENSION_KEY] = composition;
  }
  return {
    producerProfile: deriveProducerProfile(
      input.producerProfile,
      input.contentProfile,
    ),
    contentCanonicalization: selectContentCanonicalization(input.contentProfile),
    summary: deriveSummaryEmission(input.contentProfile, input.summary),
    ...(Object.keys(extensions).length > 0 ? { extensions } : {}),
  };
}
