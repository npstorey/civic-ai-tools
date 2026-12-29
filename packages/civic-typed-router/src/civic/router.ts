// The civic router: the civic sources' manifest, bound to core.
//
// Each function here reproduces one of the reference website's at 3a0c894,
// with what that function read from its environment, its clock or its network
// client taken as an argument instead:
//
//   website                                   here
//   mcpTools (tools.ts:458)                   router.mcpTools
//   mcpToolsFor (tools.ts:576)                router.mcpToolsFor
//   offeredMcpTools (tools.ts:595)            router.offeredMcpTools(tools, configured)
//   withheldToolNames (registry.ts:252)       router.withheldToolNames(configured)
//   isSourceOffered (registry.ts:242)         router.isSourceOffered(configured, sourceId)
//   offeredSkillSources (socrata-skill.ts:519) router.offeredSkillSources(configured)
//   sourceIdForToolName (operation-types.ts:87) router.sourceIdForToolName
//   buildSystemPrompt (socrata-skill.ts:750)  router.buildSystemPrompt(input)
//   portalLockGuidance (socrata-skill.ts:706) router.portalLockGuidance(lockedPortal, configured)
//   withPortalLockGuidance (:729)             router.withPortalLockGuidance(prompt, lockedPortal, configured)
//   readMcpEnvFromProcess (registry.ts:330)   readMcpEnv(source), in ./env.ts
//
// Those are the bare view, and their outputs are 0.1.0's. Beside each sits an
// `aliased*` sibling: the same output with every tool named
// `<alias>__<upstream name>` (ADR-0032). Both take an optional selection of
// source ids (`SourceSelection`); with none, every source the configuration
// offers is offered, and the output is the one the function gave before the
// selection existed.
//
// Construction runs the startup checks: `checkToolNames` (aliases and the
// exposed names) and `assertUniqueToolNames` over the exposed names, then
// builds the dispatch map. A manifest that fails either is refused. Two
// sources may share an upstream name: their exposed names differ, and a bare
// call of that name is refused at dispatch (`resolveCalledName`).
//
// Nothing here reads an entry's `id`, `hostings`, `consentDefault` or
// `publisher`. The bare view reads no `alias` either: only the checks, the
// dispatch map and the aliased view do.
//
// In-loop routing (0.5.0, ADR-0037) adds functions in the aliased view only:
// the directory, which reads each offered entry's `alias`, `description` and
// `freshness`; the first-step tool, which reads each one's `alias`; and the
// in-loop prompt, the directory followed by the composition over the loaded
// sources without its intro, some of the preamble's rules read from the
// directory (`composePreamble`). And, in both views' terms, the harness
// definition, which reads the offered source ids and takes the components
// from the consumer.
//
// Selection reads `configuredSources(configured)`: each source's configured
// address, and a hosted source's switch while it is on (`./env.ts`). A hosted
// source is offered by its switch, never by an address.
//
// The search (0.10.0): `searchSources` runs method `bm25` version 1
// (`../core/search.ts`) over an index of the whole manifest, built once at
// construction, so a score never depends on the configuration, the space or
// the selection. The consumer may pass a space, the source ids a hit may
// have; the router intersects it with the sources the configuration offers.
// With no space every entry may be a hit, offered or not (a reader's search,
// which shows an unoffered hit as not set up). `aliasedFindSourceTool` is the
// search tool, `find_source(query)`, with S1's words (`./prompt-frame.ts`).
// No output of 0.9.0 reads the search.
//
// The one-portal lock and a Socrata pack (0.10.0; G0-6 on hub #318). When the
// configuration's `lockedPortal` names a Socrata portal other than a Socrata
// pack's own (`manifestPacksOutsideLock` since 0.13.0, `./env.ts`), the pack is not
// configured: the router's `configuredSources` gives it no address, and, since a pack
// takes its base's configuration and Socrata's is required, selection reads
// it as optional for that call (`offerInputs`). So it is `not-configured` in
// `sourcesOffered`, and absent from every output selection builds, and no
// search finds it, with a space or without one; the index still covers it,
// so no other score moves. The lock text leaves it out too when the lock
// arrives only as `portalLockGuidance`'s argument. With no lock, or a lock to
// the pack's own portal, selection reads the manifest itself, and every
// output is 0.9.0's.
//
// A pack's base with no tool names (0.11.0; Q2 on hub issue 314): in 0.11.0
// the hosted CKAN server declared no tools of its own and was offered, with
// its pack, when its address was set; since 0.12.0 it offers its own tools,
// and no civic entry is such a base. An entry with no tool names that a pack
// of the manifest names as its base is left out of every list the model
// reads: the preamble (its entries and its count), the outro, the guidance
// blocks, the directory, the in-loop prompt, `load_source`'s choices, the lock text's
// other sources and the search's hits (`modelReads`). It stays in every list
// a record states: `sourcesOffered`, `isSourceOffered`, `offeredSkillSources`
// and the harness definition's `sources`. The search's index still covers
// the whole manifest, so no score moves. An entry with no tool names that no
// pack names as its base (a fork's, or the benchmark's registry entries) is
// listed as before.
//
// Loaded packs (0.13.0; S6a A1, hub issue 346). Selection reads the router's
// own manifest for its packs, not a table: each pack is keyed by its base's
// address (`manifestConfiguredSources`), and a Socrata pack's portal is the
// `api.host` its loaded entry carries (`manifestPacksOutsideLock`), so a pack
// loaded from an inventory is read as City Record is, in every
// configuration. The code list's City Record, which carries no `api`, keeps
// its portal from `./env.ts`'s table. `configuredSources(configured)` on the
// router states what selection reads. Over `CIVIC_MANIFEST` every output is
// 0.12.0's.
//
// Held entries (0.13.0). An entry the loader held (`held`: a server entry
// whose kind has no code for it) is never offered, so it is `not-configured`
// in `sourcesOffered` and absent from every list a record states as offered;
// it is in no list the model reads, and the search's index leaves it out, so
// no other score moves when one is held.

import {
  aliasedTools,
  aliasedView,
  aliasedWithheldToolNames,
  BARE_VIEW,
  dispatchMap as buildDispatchMap,
  checkToolNames,
  entryToolsInView,
  resolveCalledName as resolveInMap,
  sourceForAliasedName,
  upstreamToolName,
  type CalledNameResolution,
  type DispatchMap,
  type DispatchTarget,
} from '../core/alias.ts';
import { BLOCK_SEPARATOR, composeManifestPrompt } from '../core/compose.ts';
import { harnessDefinitionOf } from '../core/definition.ts';
import { composeDirectory, findSourceTool, loadSourceTool } from '../core/directory.ts';
import { createSearchIndex } from '../core/search.ts';
import {
  isEntryOffered,
  offeredEntries,
  offerTools,
  sourcesOffered,
  withheldToolNames,
  type SourceOffered,
  type SourceSelection,
} from '../core/select.ts';
import { assertUniqueToolNames, toolSourceIndex } from '../core/tool-index.ts';
import type {
  ChosenBy,
  ConfiguredAddresses,
  FunctionToolSchema,
  HarnessDefinition,
  HarnessDefinitionComponent,
  SourceView,
  ToolLike,
} from '../core/types.ts';
import { BOSTON_OPENCONTEXT_ENTRY } from './boston.ts';
import { CKAN_SERVER_ENTRY } from './ckan.ts';
import type { CivicManifest, CivicManifestEntry, InstructionsFetcher, PromptFetcher } from './context.ts';
import { DATA_COMMONS_ENTRY } from './data-commons.ts';
import { manifestConfiguredSources, manifestPacksOutsideLock, type McpRegistryEnv } from './env.ts';
import { NYC_CHARTER_ENTRY } from './nyc-charter.ts';
import { NYC_CHECKBOOK_ENTRY } from './nyc-checkbook.ts';
import { NYC_RECORD_ENTRY } from './nyc-record.ts';
import { NYS_LEGISLATION_ENTRY } from './nys-legislation.ts';
import { composeOutro, composePreamble, directoryFrameFor, FIND_SOURCE_TOOL_TEXT, introFor, LOAD_SOURCE_TOOL_TEXT } from './prompt-frame.ts';
import { SOCRATA_ENTRY } from './socrata.ts';

/** The civic sources, in the order the prompt and the tools array name them.
 *  NYC Charter, Laws and Rules follows the three remote sources: optional and
 *  off unless its switch is on, so with the switch off every output of the
 *  three before it is 0.2.0's. The three sources of 0.6.0 follow it, in this
 *  order: NYC Checkbook, NYC City Record, NYS Open Legislation. Checkbook and
 *  NYS Open Legislation are hosted, optional and off unless their own switch
 *  is on. City Record is a pack over the Socrata server since 0.8.0, required
 *  as Socrata is, so it is offered in every configuration. Since 0.11.0 the
 *  hosted CKAN server comes last, optional and offered only when
 *  `CKAN_MCP_URL` is set, so with it unset every output of the seven before
 *  it is 0.10.0's. In 0.11.0 the Boston pack over it followed it; the pack
 *  is retired since 0.12.0 (`RETIRED_PACKS`, `./retired.ts`). */
export const CIVIC_MANIFEST: CivicManifest = [
  SOCRATA_ENTRY,
  DATA_COMMONS_ENTRY,
  BOSTON_OPENCONTEXT_ENTRY,
  NYC_CHARTER_ENTRY,
  NYC_CHECKBOOK_ENTRY,
  NYC_RECORD_ENTRY,
  NYS_LEGISLATION_ENTRY,
  CKAN_SERVER_ENTRY,
];

/** Whether the model reads `entry` in any list, in a manifest whose packs
 *  name `packBases` as their bases (since 0.11.0): a pack's base with no
 *  tool names (in 0.11.0, the hosted CKAN server) is left out of every list the
 *  model reads and kept in every list a record states (Q2). A held entry
 *  (since 0.13.0) is read in no list. Every other entry is read. */
const modelReadsIn =
  (packBases: ReadonlySet<string>) =>
  (entry: CivicManifestEntry): boolean =>
    entry.held === undefined && (entry.toolNames.length > 0 || !packBases.has(entry.sourceId));

/** The domain a civic router's harness definition states. */
export const CIVIC_DOMAIN = 'civic';

/** What one composed prompt needs from the consumer. */
export interface BuildSystemPromptInput {
  /** The run's Socrata portal, if any. */
  readonly portal?: string;
  /** The instance's configuration (`readMcpEnv`). */
  readonly configured: McpRegistryEnv;
  /** Today's date, `YYYY-MM-DD`. */
  readonly today: string;
  /** The instance's publication host, or `null`. */
  readonly publicationHost: string | null;
  readonly fetchPrompt: PromptFetcher;
  readonly fetchInstructions: InstructionsFetcher;
  /** The source ids the run selects; absent, every source the configuration
   *  offers. A source the configuration does not offer stays out whatever
   *  the selection says. */
  readonly selection?: SourceSelection;
}

/** What the directory needs from the consumer: no fetcher, since the
 *  directory is the manifest's own text. */
export type DirectoryPromptInput = Pick<BuildSystemPromptInput, 'configured' | 'today' | 'selection'>;

/** What the first-step tool needs: the directory set's configuration and
 *  selection. */
export type LoadSourceToolInput = Pick<BuildSystemPromptInput, 'configured' | 'selection'>;

/** What a search needs from the consumer (since 0.10.0). */
export interface SearchSourcesInput {
  /** The instance's configuration (`readMcpEnv`). */
  readonly configured: McpRegistryEnv;
  /** The search's text: a `find_source` call's `query`, or a reader's. */
  readonly query: string;
  /** The search space: the source ids a hit may have. The router keeps
   *  those the configuration offers; an id the manifest does not hold is
   *  ignored. Absent, every entry of the manifest may be a hit, offered or
   *  not. */
  readonly space?: readonly string[];
  /** How many hits at most, a non-negative integer; absent,
   *  `SEARCH_DEFAULT_TOP` (10). */
  readonly top?: number;
}

/** One hit of a search (since 0.10.0): the source, by the id it is selected
 *  and recorded under and by the alias the model and the result text name. */
export interface SourceHit {
  readonly sourceId: string;
  readonly alias: string;
}

/** What a harness definition is made from. */
export interface HarnessDefinitionInput {
  readonly configured: McpRegistryEnv;
  /** The composition's selection; `sources` is `offeredSkillSources` over
   *  it. Absent, every source the configuration offers. */
  readonly selection?: SourceSelection;
  readonly chosenBy: ChosenBy;
  /** The components as the consumer's composition states them, in its
   *  order: the router never reads an entry's `id` or `hostings`, and does
   *  not see a block as composed, so it cannot state them itself. */
  readonly components: readonly HarnessDefinitionComponent[];
}

/** One in-loop request's prompt: a composition's inputs, with `selection`
 *  the directory set, and the source ids loaded so far in the run. */
export interface InLoopSystemPromptInput extends BuildSystemPromptInput {
  /** The source ids the model has loaded, in any order. An id outside the
   *  directory set is not composed. */
  readonly loaded: readonly string[];
}

export interface CivicRouter {
  /** The manifest this router was built from. */
  readonly manifest: CivicManifest;

  // --- The bare view (0.1.0's outputs) ------------------------------------------

  /** Every tool schema of every source: the vocabulary, not one instance's
   *  offer. One array object for the router's lifetime. */
  readonly mcpTools: FunctionToolSchema[];
  /** `mcpTools` itself when `lockedPortal` is absent or empty; otherwise a new
   *  array with the locked source's tools rewritten for that one portal. */
  mcpToolsFor(lockedPortal?: string): FunctionToolSchema[];
  /** `tools` without the tools of any source the run is not offered; `tools`
   *  itself when every source is offered. */
  offeredMcpTools<T extends ToolLike>(tools: T[], configured: McpRegistryEnv, selection?: SourceSelection): T[];
  /** The tool names the run is not offered. */
  withheldToolNames(configured: McpRegistryEnv, selection?: SourceSelection): string[];
  /** Whether the instance's configuration offers the source. A source id the
   *  manifest does not hold is offered, as in the website. */
  isSourceOffered(configured: McpRegistryEnv, sourceId: string): boolean;
  /** The source ids a prompt is composed from, in manifest order. */
  offeredSkillSources(configured: McpRegistryEnv, selection?: SourceSelection): string[];
  /** The source a tool name belongs to, by the schemas; see `ToolSourceIndex`
   *  for the lookup's semantics. */
  sourceIdForToolName(toolName: string): string | undefined;
  /** The composed system prompt: intro and preamble, one block per offered
   *  source, outro. */
  buildSystemPrompt(input: BuildSystemPromptInput): Promise<string>;
  /** The section a locked instance appends. Since 0.10.0 the sources it
   *  names leave out a Socrata pack fixed to a portal other than
   *  `lockedPortal` (or the configuration's `lockedPortal`), compared
   *  trimmed and lower-cased. */
  portalLockGuidance(lockedPortal: string, configured: McpRegistryEnv, selection?: SourceSelection): string;
  /** `systemPrompt` with the lock section appended when `lockedPortal` is
   *  non-empty; `systemPrompt` unchanged when it is not. */
  withPortalLockGuidance(
    systemPrompt: string,
    lockedPortal: string | undefined,
    configured: McpRegistryEnv,
    selection?: SourceSelection,
  ): string;

  // --- Selection ------------------------------------------------------------------

  /** Every source's offered-reason, in manifest order: what a record states. */
  sourcesOffered(configured: McpRegistryEnv, selection?: SourceSelection): SourceOffered[];
  /** What selection reads for this router's manifest (since 0.13.0): each
   *  source's configured address, and a hosted source's switch while it is
   *  on, keyed by source id; each pack of the manifest keyed by its base's
   *  address unless the configuration's one-portal lock leaves it
   *  unconfigured (`manifestConfiguredSources`). For `civicRouter` it is
   *  `configuredSources(configured)`, key for key. */
  configuredSources(configured: McpRegistryEnv): ConfiguredAddresses;

  // --- The aliased view (ADR-0032) ------------------------------------------------

  /** Exposed name to `{ sourceId, alias, upstreamName }`, built at
   *  construction. Dispatch reads it; it never splits a name. */
  readonly dispatchMap: DispatchMap;
  /** The aliased view itself, for text a consumer composes around the
   *  router's. */
  readonly aliasedView: SourceView;
  /** `mcpTools` in the aliased view. One array object for the router's
   *  lifetime. */
  readonly aliasedMcpTools: FunctionToolSchema[];
  /** `mcpToolsFor` in the aliased view. */
  aliasedMcpToolsFor(lockedPortal?: string): FunctionToolSchema[];
  /** `offeredMcpTools` over an aliased tools array. */
  aliasedOfferedMcpTools<T extends ToolLike>(tools: T[], configured: McpRegistryEnv, selection?: SourceSelection): T[];
  /** `withheldToolNames` in the aliased view. */
  aliasedWithheldToolNames(configured: McpRegistryEnv, selection?: SourceSelection): string[];
  /** `buildSystemPrompt` in the aliased view. */
  aliasedBuildSystemPrompt(input: BuildSystemPromptInput): Promise<string>;
  /** `portalLockGuidance` in the aliased view. */
  aliasedPortalLockGuidance(lockedPortal: string, configured: McpRegistryEnv, selection?: SourceSelection): string;
  /** `withPortalLockGuidance` in the aliased view. */
  aliasedWithPortalLockGuidance(
    systemPrompt: string,
    lockedPortal: string | undefined,
    configured: McpRegistryEnv,
    selection?: SourceSelection,
  ): string;
  /** The dispatch rule: the name a model called, resolved against the
   *  sources the run is offered. */
  resolveCalledName(name: string, configured: McpRegistryEnv, selection?: SourceSelection): CalledNameResolution;
  /** The upstream name of an exposed name; any other name as it is. */
  upstreamToolName(name: string): string;
  /** The target of an exposed name, or `undefined`. */
  sourceForAliasedName(name: string): DispatchTarget | undefined;

  // --- In-loop routing (ADR-0037) ---------------------------------------------------

  /** The directory: the first request's system prompt under in-loop routing.
   *  The intro, the heading, the paragraph, and one line per source of the
   *  directory set (the sources `selection` offers, in manifest order), from
   *  its alias, description and freshness. Calls no fetcher. */
  directoryPrompt(input: DirectoryPromptInput): string;
  /** The first-step tool: `load_source(alias)`, R5's frozen schema with its
   *  enum the directory set's aliases, in manifest order. A new object on
   *  every call. Its name is reserved (`LOAD_SOURCE_TOOL_NAME`). */
  aliasedLoadSourceTool(input: LoadSourceToolInput): FunctionToolSchema;
  /** An in-loop request's system prompt (ADR-0037): the directory over
   *  `selection`; and, when a source of the directory set is loaded, the
   *  block separator and the aliased composition over the loaded sources of
   *  the directory set (manifest order) without its intro: its preamble, one
   *  block per loaded source, its outro. Since 0.15.0 the preamble's rules
   *  for U.S. Census Bureau figures read the directory set: `us-census`
   *  listed there counts as offered, loaded or not (`composePreamble`). Since
   *  0.16.0 so do `nyc-311`, `nyc-council` and `ny-data-registry`. With
   *  nothing loaded it is `directoryPrompt(input)` and calls no fetcher. */
  aliasedInLoopSystemPrompt(input: InLoopSystemPromptInput): Promise<string>;
  /** The harness definition of a composition: `{ domain: 'civic', sources,
   *  components, chosenBy, hash }`, `sources` being `offeredSkillSources`
   *  over `selection` and `hash` the lowercase hex SHA-256 of the canonical
   *  JSON of the other four fields. Throws `HarnessDefinitionError` for a
   *  field outside its shape. */
  harnessDefinition(input: HarnessDefinitionInput): HarnessDefinition;

  // --- The search (since 0.10.0) --------------------------------------------------

  /** The sources a search finds: method `bm25` version 1 over the whole
   *  manifest, the entries scoring above 0 for `query`, best first, ties in
   *  manifest order; then those in the space (`input.space` intersected
   *  with what the configuration offers; every entry when no space is
   *  passed); then the first `top`. A new array on every call. */
  searchSources(input: SearchSourcesInput): SourceHit[];
  /** The search tool: `find_source(query)`, S1's schema and words
   *  (`FIND_SOURCE_TOOL_TEXT`), one required string argument. A new object
   *  on every call. Its name is reserved (`FIND_SOURCE_TOOL_NAME`); a
   *  consumer answers at most `FIND_SOURCE_LIMIT` calls a run with a search
   *  (`FIND_SOURCE_RESULT_TEXT`). */
  aliasedFindSourceTool(): FunctionToolSchema;
}

/** An entry's preamble entry in `view`: its own, or composed from its
 *  display name, description and tools (F4). */
function preambleEntryOf(entry: CivicManifestEntry, view: SourceView): string {
  if (entry.prompt?.preambleEntry) return entry.prompt.preambleEntry(view);
  const tools = entry.toolNames.map((name) => view.toolName(entry.sourceId, name)).join(', ');
  return `**${entry.displayName}** — ${entry.description} Tools: ${tools}.`;
}

/** An entry's outro citation: its own, or composed from its display name. */
function citationOf(entry: CivicManifestEntry): string {
  return entry.prompt?.citation ?? `the identifiers its tools return (for ${entry.displayName})`;
}

/** Build a router over `manifest`. The default is the civic manifest; a
 *  fork's manifest, with more or other sources, is accepted. Throws
 *  `ToolNameError` or `DuplicateToolNameError` when the manifest fails the
 *  startup checks. */
export function createCivicRouter(manifest: CivicManifest = CIVIC_MANIFEST): CivicRouter {
  // The startup checks, then the map. `checkToolNames` refuses an ill-formed
  // or shared alias and a collision after normalizing (`dispatchMap` would run
  // it too; it is called here so the order is explicit).
  // `assertUniqueToolNames` runs over the exposed names: two sources may share
  // an upstream name.
  checkToolNames(manifest);
  const map = buildDispatchMap(manifest);
  const aliased = aliasedView(manifest, map);
  const aliasedMcpTools = aliasedTools(manifest, aliased);
  assertUniqueToolNames(manifest.map((entry) => ({ sourceId: entry.sourceId, tools: entryToolsInView(entry, aliased) })));

  const mcpTools: FunctionToolSchema[] = manifest.flatMap((entry) => entry.tools);
  /** Q2 (0.11.0): a pack's base with no tool names is in no list the model reads. */
  const modelReads = modelReadsIn(new Set(manifest.flatMap((entry) => (entry.base === undefined ? [] : [entry.base]))));
  const index = toolSourceIndex(manifest);
  const lockEntry = manifest.find((entry) => entry.portalLock !== undefined);

  const toolsInView = (view: SourceView, all: FunctionToolSchema[], lockedPortal: string | undefined): FunctionToolSchema[] => {
    if (!lockedPortal) return all;
    if (!lockEntry?.portalLock) throw new Error('mcpToolsFor: no source in the manifest takes a portal lock');
    const lock = lockEntry.portalLock;
    return manifest.flatMap((entry) => {
      const tools = view === BARE_VIEW ? entry.tools : entryToolsInView(entry, view);
      return entry === lockEntry ? lock.lockTools(tools, lockedPortal, view) : [...tools];
    });
  };

  /**
   * What selection reads for `configured`: the manifest and the configured
   * sources (`manifestConfiguredSources`). With a one-portal lock, the configuration's
   * `lockedPortal` or `lockedPortal` here (the lock text's argument), each
   * Socrata pack outside it is `removed`: it has no configured source, and
   * the manifest selection reads holds it as optional, so it is
   * `not-configured`. A removed pack is read through an object whose
   * prototype is its entry, with only `configuration` its own: no other
   * field of the entry is read to make it. With nothing removed, `entries`
   * is the manifest itself.
   */
  const offerInputs = (
    configured: McpRegistryEnv,
    lockedPortal?: string,
  ): { entries: CivicManifest; addresses: ConfiguredAddresses; removed: ReadonlySet<string> } => {
    const outside = [...manifestPacksOutsideLock(manifest, configured.lockedPortal), ...manifestPacksOutsideLock(manifest, lockedPortal)];
    const removed = new Set(manifest.filter((entry) => outside.includes(entry.sourceId)).map((entry) => entry.sourceId));
    const sources = manifestConfiguredSources(manifest, configured);
    if (removed.size === 0) return { entries: manifest, addresses: sources, removed };
    return {
      entries: manifest.map((entry) =>
        removed.has(entry.sourceId)
          ? (Object.create(entry, {
              configuration: { value: { ...entry.configuration, requirement: 'optional' }, enumerable: true },
            }) as CivicManifestEntry)
          : entry,
      ),
      addresses: Object.fromEntries(Object.entries(sources).filter(([sourceId]) => !removed.has(sourceId))),
      removed,
    };
  };

  const isSourceOffered = (configured: McpRegistryEnv, sourceId: string): boolean => {
    const { entries, addresses } = offerInputs(configured);
    const entry = entries.find((e) => e.sourceId === sourceId);
    return entry === undefined || isEntryOffered(entry, addresses);
  };

  const lockGuidance = (view: SourceView, lockedPortal: string, configured: McpRegistryEnv, selection?: SourceSelection): string => {
    if (!lockEntry?.portalLock) throw new Error('portalLockGuidance: no source in the manifest takes a portal lock');
    // `offeredEntries` keeps manifest entries as they are: these are civic ones.
    const { entries, addresses } = offerInputs(configured, lockedPortal);
    const others = (offeredEntries(entries, addresses, selection) as CivicManifestEntry[])
      .filter((entry) => entry !== lockEntry && modelReads(entry))
      .map((entry) => entry.prompt?.lockMention ?? entry.displayName);
    return lockEntry.portalLock.section(lockedPortal, others, view);
  };

  const withLock = (
    view: SourceView,
    systemPrompt: string,
    lockedPortal: string | undefined,
    configured: McpRegistryEnv,
    selection?: SourceSelection,
  ): string =>
    lockedPortal ? `${systemPrompt}\n\n---\n\n${lockGuidance(view, lockedPortal, configured, selection)}` : systemPrompt;

  // `withIntro` false leaves the intro out: the preamble opens the text, so
  // the result is the full composition less its intro and the blank line
  // after it (the civic preamble is never empty). `listed` is the in-loop
  // prompt's directory, which some of the preamble's rules read.
  const compose = (view: SourceView, input: BuildSystemPromptInput, withIntro = true, listed?: readonly string[]): Promise<string> => {
    const offer = offerInputs(input.configured);
    const entries = (offeredEntries(offer.entries, offer.addresses, input.selection) as CivicManifestEntry[]).filter(modelReads);
    const sources = entries.map((entry) => ({
      sourceId: entry.sourceId,
      preambleEntry: preambleEntryOf(entry, view),
      citation: citationOf(entry),
    }));
    const context = {
      portal: input.portal,
      publicationHost: input.publicationHost,
      fetchPrompt: input.fetchPrompt,
      fetchInstructions: input.fetchInstructions,
    };
    const preamble = composePreamble(sources, listed);
    const outro = composeOutro(sources.map((source) => source.citation));
    const frame = withIntro ? { intro: introFor(input.today), preamble, outro } : { intro: preamble, outro };
    // The bare view calls each guidance entry exactly as 0.1.0 did, with the
    // context alone.
    return view === BARE_VIEW
      ? composeManifestPrompt(entries, context, frame)
      : composeManifestPrompt(
          entries.map((entry) => ({ guidance: { fetchText: (ctx: typeof context) => entry.guidance.fetchText(ctx, view) } })),
          context,
          frame,
        );
  };

  // The bare view names a tool by its upstream name alone, so a name two
  // sources share (NYC Charter's `search` and Socrata's) cannot be withheld by
  // name without withholding the offered source's tool as well. The bare
  // filter withholds each function tool that is one of a not-offered source's
  // own schema objects (the objects `mcpTools` and `mcpToolsFor` hand out),
  // and any other function tool whose name only not-offered sources declare.
  // For a manifest whose sources share no name, that is exactly the 0.2.0
  // filter by name. With nothing withheld, `tools` itself is returned.
  const bareOfferedTools = <T extends ToolLike>(tools: T[], configured: McpRegistryEnv, selection?: SourceSelection): T[] => {
    const { entries, addresses } = offerInputs(configured);
    const withheld = withheldToolNames(entries, addresses, selection);
    if (withheld.length === 0) return tools;
    const offered = new Set(offeredEntries(entries, addresses, selection));
    const offeredNames = new Set([...offered].flatMap((entry) => entry.tools.map((tool) => tool.function.name)));
    const notOfferedSchemas = new Set<unknown>(entries.filter((entry) => !offered.has(entry)).flatMap((entry) => entry.tools));
    const byName = offerTools(tools, withheld.filter((name) => !offeredNames.has(name)));
    return byName.filter((tool) => !(tool.type === 'function' && notOfferedSchemas.has(tool)));
  };

  const offeredIds = (configured: McpRegistryEnv, selection?: SourceSelection): string[] => {
    const { entries, addresses } = offerInputs(configured);
    return offeredEntries(entries, addresses, selection).map((entry) => entry.sourceId);
  };

  /** The search's index: the whole manifest, in its order (0.10.0), less any
   *  entry the loader held (0.13.0). */
  const searchIndex = createSearchIndex(manifest.filter((entry) => entry.held === undefined));

  /** The directory set: the sources `selection` offers that the model reads
   *  (an entry with tool names), in manifest order. */
  const directoryEntries = (configured: McpRegistryEnv, selection?: SourceSelection): CivicManifestEntry[] => {
    const { entries, addresses } = offerInputs(configured);
    return (offeredEntries(entries, addresses, selection) as CivicManifestEntry[]).filter(modelReads);
  };

  return {
    manifest,
    mcpTools,

    mcpToolsFor(lockedPortal) {
      return toolsInView(BARE_VIEW, mcpTools, lockedPortal);
    },

    offeredMcpTools(tools, configured, selection) {
      return bareOfferedTools(tools, configured, selection);
    },

    withheldToolNames(configured, selection) {
      const { entries, addresses } = offerInputs(configured);
      return withheldToolNames(entries, addresses, selection);
    },

    isSourceOffered,

    offeredSkillSources(configured, selection) {
      return offeredIds(configured, selection);
    },

    sourceIdForToolName(toolName) {
      return index[toolName];
    },

    buildSystemPrompt(input) {
      return compose(BARE_VIEW, input);
    },

    portalLockGuidance(lockedPortal, configured, selection) {
      return lockGuidance(BARE_VIEW, lockedPortal, configured, selection);
    },

    withPortalLockGuidance(systemPrompt, lockedPortal, configured, selection) {
      return withLock(BARE_VIEW, systemPrompt, lockedPortal, configured, selection);
    },

    sourcesOffered(configured, selection) {
      const { entries, addresses } = offerInputs(configured);
      return sourcesOffered(entries, addresses, selection);
    },

    configuredSources(configured) {
      return manifestConfiguredSources(manifest, configured);
    },

    dispatchMap: map,
    aliasedView: aliased,
    aliasedMcpTools,

    aliasedMcpToolsFor(lockedPortal) {
      return toolsInView(aliased, aliasedMcpTools, lockedPortal);
    },

    aliasedOfferedMcpTools(tools, configured, selection) {
      const { entries, addresses } = offerInputs(configured);
      return offerTools(tools, aliasedWithheldToolNames(entries, addresses, selection, aliased));
    },

    aliasedWithheldToolNames(configured, selection) {
      const { entries, addresses } = offerInputs(configured);
      return aliasedWithheldToolNames(entries, addresses, selection, aliased);
    },

    aliasedBuildSystemPrompt(input) {
      return compose(aliased, input);
    },

    aliasedPortalLockGuidance(lockedPortal, configured, selection) {
      return lockGuidance(aliased, lockedPortal, configured, selection);
    },

    aliasedWithPortalLockGuidance(systemPrompt, lockedPortal, configured, selection) {
      return withLock(aliased, systemPrompt, lockedPortal, configured, selection);
    },

    resolveCalledName(name, configured, selection) {
      return resolveInMap(map, offeredIds(configured, selection), name);
    },

    upstreamToolName(name) {
      return upstreamToolName(map, name);
    },

    sourceForAliasedName(name) {
      return sourceForAliasedName(map, name);
    },

    directoryPrompt(input) {
      return composeDirectory(directoryFrameFor(input.today), directoryEntries(input.configured, input.selection));
    },

    async aliasedInLoopSystemPrompt(input) {
      const entries = directoryEntries(input.configured, input.selection);
      const directory = composeDirectory(directoryFrameFor(input.today), entries);
      const listed = entries.map((entry) => entry.sourceId);
      const loaded = new Set(input.loaded);
      const composed = listed.filter((sourceId) => loaded.has(sourceId));
      if (composed.length === 0) return directory;
      return `${directory}${BLOCK_SEPARATOR}${await compose(aliased, { ...input, selection: composed }, false, listed)}`;
    },

    harnessDefinition(input) {
      return harnessDefinitionOf({
        domain: CIVIC_DOMAIN,
        sources: offeredIds(input.configured, input.selection),
        components: input.components,
        chosenBy: input.chosenBy,
      });
    },

    aliasedLoadSourceTool(input) {
      return loadSourceTool(
        directoryEntries(input.configured, input.selection).map((entry) => entry.alias),
        LOAD_SOURCE_TOOL_TEXT,
      );
    },

    searchSources(input) {
      const space = input.space;
      const { entries, addresses, removed } = offerInputs(input.configured);
      const inSpace =
        space === undefined
          ? undefined
          : new Set(entries.filter((entry) => space.includes(entry.sourceId) && isEntryOffered(entry, addresses)).map((entry) => entry.sourceId));
      // A pack the lock removes is never a hit (F2 on hub #318), nor is an
      // entry with no tool names (0.11.0): with no space, every other entry
      // may be.
      const within = (entry: CivicManifestEntry): boolean =>
        modelReads(entry) && !removed.has(entry.sourceId) && (inSpace === undefined || inSpace.has(entry.sourceId));
      return searchIndex.search(input.query, { top: input.top, within }).map((entry) => ({ sourceId: entry.sourceId, alias: entry.alias }));
    },

    aliasedFindSourceTool() {
      return findSourceTool(FIND_SOURCE_TOOL_TEXT);
    },
  };
}

/** The router over `CIVIC_MANIFEST`. */
export const civicRouter: CivicRouter = createCivicRouter();
