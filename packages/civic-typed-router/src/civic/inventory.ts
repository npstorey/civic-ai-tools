// The civic kinds: the code half of the civic inventory's entries, by
// `serverType`, and the identity of the inventory `CIVIC_MANIFEST` mirrors.
//
// The hub's `inventory/civic-inventory.json` (`civic-inventory/3` since
// version 3, router 0.9.0; `civic-inventory/4` since version 6, router
// 0.13.0) is the source of truth for the sources' data (G0-5 A on hub #309):
// six servers and, since version 2 (router 0.8.0), City Record as a pack
// over the Socrata server; in version 4 (router 0.11.0), nine, with the
// hosted CKAN server and the Boston pack over it; since version 5 (router
// 0.12.0), eight: the Boston pack is retired (`./retired.ts`) and the hosted
// CKAN server offers its own tools. `CIVIC_MANIFEST` stays code, today's
// eight, the fallback for a consumer that passes no inventory: each entry is
// held to the file's entry with the same `id` by `src/inventory.test.ts`,
// and `CIVIC_INVENTORY` names the version it was last held to. This
// module reads no file: a consumer reads the inventory and passes the parsed
// document to `manifestFromInventory(inventory, CIVIC_KINDS)`.
//
// What a kind supplies, and nothing else: the tool schemas (the code mirror
// of each server's `tools/list`, held to the entry's `toolsRef` by the
// loader), `toolsFor` where this package owns the schemas' text, the
// guidance entry, the preamble entry where the source has its own, and the
// portal lock. The prompt's strings (`citation`, `lockMention`) are the
// file's. Four kinds:
//
//   - `socrata`: the Socrata server, and packs over it (City Record);
//   - `mcp-remote`: Google Data Commons and Boston OpenContext;
//   - `npm-package`: the three sources an instance runs from a pinned
//     package, NYC Checkbook and NYS Open Legislation with this package's
//     guidance and NYC Charter with none; and, since 0.14.0, any source whose
//     tools are data (below);
//   - `ckan` (since 0.11.0): the hosted CKAN server. Through 0.11.0 it
//     declared no tools and took packs (Boston), each a portal with
//     `server_url` fixed; since 0.12.0 it offers seven of its own tools,
//     `server_url` open in each, with this package's guidance, and takes no
//     pack.
//
// Each kind holds code for the sources it knows, by `sourceId`. Through
// 0.12.0 it refused any other; since 0.13.0 it returns the entry's code held
// (`held`, no tools, no guidance), so the loader loads the inventory and the
// router offers the entry nowhere (`heldEntries` lists it). A new instance of
// a known kind that needs no code (a Socrata pack) is data. Since 0.14.0 so is
// a new server an instance runs from an npm package: an `npm-package` entry
// whose `toolsRef.file` names a tools file loads from that file and the
// entry's own text (`codeFromFile`; `./tools-file.ts`), with no code here and
// no release of this package. The consumer supplies the parsed files
// (`civicKinds({ toolsFiles })`); a file not supplied, and any mismatch, stops
// the load. A source is known in code or in data, never both. A new server of
// another kind is still code.

import { BARE_VIEW } from '../core/alias.ts';
import { InventoryLoadError, type EntryCode, type EntryKind, type EntryKinds, type InventoryPackEntry, type InventoryServerEntry, type PackCode } from '../core/inventory.ts';
import { sha256Hex } from '../core/sha256.ts';
import type { FunctionToolSchema, GuidanceEntry, JsonSchema, SourceView } from '../core/types.ts';
import { BOSTON_OPENCONTEXT_ENTRY } from './boston.ts';
import { CKAN_SERVER_ENTRY, CKAN_SERVER_SOURCE_ID } from './ckan.ts';
import type { CivicGuidanceContext, CivicManifestEntry, CivicPromptParts } from './context.ts';
import { DATA_COMMONS_ENTRY } from './data-commons.ts';
import { HOSTING_SANDBOX, HOSTING_SWITCH_NAME } from './env.ts';
import { NYC_CHARTER_ENTRY } from './nyc-charter.ts';
import { NYC_CHECKBOOK_ENTRY } from './nyc-checkbook.ts';
import { NYS_LEGISLATION_ENTRY } from './nys-legislation.ts';
import { lockedFetch, lockedGetData, lockedSearch } from './portal-lock.ts';
import { SOCRATA_ENTRY, SOCRATA_TOOL_NAMES, socrataTools } from './socrata.ts';
import { toolsFromFile, type CivicToolsFiles } from './tools-file.ts';

/** The inventory version `CIVIC_MANIFEST` was last held to: the hub's
 *  `inventory/civic-inventory.json` at that version, and its hash (the
 *  router's `canonicalJson` SHA-256 of the parsed file, as its `.sha256`
 *  file states it). Released raw at the hub tag `civic-inventory/<version>`.
 *  Since 0.13.0 the file may move past it: each entry of the code list is
 *  held to the file's entry with the same `id`, and a later version that
 *  adds entries (a hundred) needs no router release. Version 8,
 *  `2026-12-10.2`, is version 7's hundred entries with two curated freshness
 *  lines corrected, the Socrata server's and City Record's pack's (now 1.2).
 *  Version 9, `2026-12-20.1`, is version 8's entries with the Data Commons
 *  server's `toolsRef` moved to the hosted server's v2 tools (hub issue 255).
 *  Version 11, `2026-12-28.1`, adds the U.S. Census server, a source loaded
 *  from data, which this list does not hold (hub issue 379). Version 12,
 *  `2026-12-28.2`, adds three more such sources, `nyc-311`, `nyc-council` and
 *  `ny-data-registry`, and a sentence to the Socrata server's description
 *  (hub issue 409). Version 13, `2026-12-29.1`, changes no entry of this list.
 *  Version 14, `2026-12-31.1`, moves NYC Checkbook's pin to version 1.9.0 of
 *  its package and gives its entry guidance (hub issue 419), and adds a
 *  sentence to the Data Commons server's description (hub issue 418).
 *  Version 15, `2027-01-01.1`, moves NYS Open Legislation's pin to version
 *  4.2.0 of its package, offers 32 of that server's 36 tools and gives the
 *  entry guidance, and moves NYC Charter's pin to version 0.8.4 of its
 *  package; those two entries and NYC Checkbook's state their servers' names
 *  in the MCP Registry, which no code here reads (hub issue 420). */
export const CIVIC_INVENTORY = Object.freeze({
  id: 'civic',
  version: '2027-01-01.1',
  hash: 'bdaa8e1b233c03fde473d944e6de25b641d57d98fd59851154ed5b32da88ba74',
});

/** What the civic inventory's entries carry for the prompt frame: strings
 *  only. The preamble entry, a function of the view, is the kind's. */
type PromptStrings = Pick<CivicPromptParts, 'citation' | 'lockMention'>;

function promptStringsOf(entry: InventoryServerEntry | InventoryPackEntry): PromptStrings {
  const prompt = entry.prompt;
  if (prompt === undefined) return {};
  if (prompt === null || typeof prompt !== 'object' || Array.isArray(prompt)) {
    throw new InventoryLoadError(entry.alias, 'prompt', 'is not an object');
  }
  const out: { citation?: string; lockMention?: string } = {};
  for (const [key, value] of Object.entries(prompt)) {
    if ((key !== 'citation' && key !== 'lockMention') || typeof value !== 'string') {
      throw new InventoryLoadError(entry.alias, `prompt.${key}`, 'the prompt carries only the strings citation and lockMention');
    }
    out[key] = value;
  }
  return out;
}

/** An entry's prompt parts: the kind's preamble entry, if any, and the
 *  file's strings. Absent when neither has a part. */
function promptOf(preambleEntry: CivicPromptParts['preambleEntry'], strings: PromptStrings): { prompt?: CivicPromptParts } {
  const parts: CivicPromptParts = { ...(preambleEntry ? { preambleEntry } : {}), ...strings };
  return Object.keys(parts).length === 0 ? {} : { prompt: parts };
}

/** The code of one source this package knows: its module's entry, read for
 *  its code parts only (never its data fields). */
function codeFrom(source: CivicManifestEntry, entry: InventoryServerEntry, guidanceKind: string): EntryCode<CivicManifestEntry> {
  checkGuidanceRef(entry, guidanceKind);
  return {
    tools: source.tools,
    ...(source.toolsFor ? { toolsFor: source.toolsFor } : {}),
    guidance: source.guidance,
    ...promptOf(source.prompt?.preambleEntry, promptStringsOf(entry)),
    ...(source.portalLock ? { portalLock: source.portalLock } : {}),
  };
}

/** The code of the source `entry` names, or `undefined` when the kind has
 *  none for it. */
function knownSource(table: Readonly<Record<string, CivicManifestEntry>>, entry: InventoryServerEntry): CivicManifestEntry | undefined {
  return Object.hasOwn(table, entry.sourceId) ? table[entry.sourceId] : undefined;
}

/** Refuse a tools file on an entry whose kind, `serverType`, reads none
 *  (since 0.14.0): its tools would be the code's, or nobody's, while the file
 *  says otherwise. */
function refuseToolsFile(entry: InventoryServerEntry, serverType: string): void {
  if (entry.toolsRef.file === undefined) return;
  refuseCodeSource(entry);
  throw new InventoryLoadError(entry.alias, 'toolsRef.file', `the ${serverType} kind reads no tools file`);
}

/** Refuse a tools file on a source this package has code for, of any kind:
 *  a source is known in code or in data, never both. */
function refuseCodeSource(entry: InventoryServerEntry): void {
  if (codeSourceIds().includes(entry.sourceId)) {
    throw new InventoryLoadError(entry.alias, 'toolsRef.file', `the router has code for "${entry.sourceId}"; its tools are not read from a file`);
  }
}

/** The code of a server entry its kind has no code for (since 0.13.0): held,
 *  with no tools and no guidance. The reason is the message the loader threw
 *  through 0.12.0. */
function heldCode(table: Readonly<Record<string, CivicManifestEntry>>, serverType: string, entry: InventoryServerEntry): EntryCode<CivicManifestEntry> {
  return {
    tools: [],
    guidance: NO_GUIDANCE,
    held: { field: 'sourceId', reason: `the ${serverType} kind has no code for "${entry.sourceId}" (it knows ${Object.keys(table).join(', ')})` },
  };
}

/** Hold an entry's `guidanceRef.kind` to the origin of the kind's guidance:
 *  `prompt` (the server serves it, by name), `embedded` (this package's
 *  text) or `none`. */
function checkGuidanceRef(entry: InventoryServerEntry, expected: string): void {
  const ref = entry.guidanceRef as { kind?: unknown } | undefined;
  if (ref?.kind !== expected) {
    throw new InventoryLoadError(entry.alias, 'guidanceRef.kind', `is ${JSON.stringify(ref?.kind)}; this source's guidance is ${expected}`);
  }
}

/** The guidance of a source that has none. */
const NO_GUIDANCE: GuidanceEntry<CivicGuidanceContext> = Object.freeze({
  async fetchText() {
    return '';
  },
});

// --- Packs over the Socrata server ------------------------------------------------------

type Properties = { properties: Record<string, unknown> } & Record<string, unknown>;

const withProperty = (tool: FunctionToolSchema, name: string, value: unknown): FunctionToolSchema => {
  const parameters = tool.function.parameters as Properties;
  return {
    ...tool,
    function: { ...tool.function, parameters: { ...parameters, properties: { ...parameters.properties, [name]: value } } as JsonSchema },
  };
};

const escapePattern = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** `get_data` for a pack: the portal lock's rewrite for the pack's portal,
 *  and, with a dataset in the filter, `dataset_id` fixed to it. */
function packGetData(base: FunctionToolSchema, portal: string, datasetId: string | undefined): FunctionToolSchema {
  const locked = lockedGetData(base, portal);
  if (datasetId === undefined) return locked;
  const pinned = withProperty(locked, 'dataset_id', {
    type: 'string',
    enum: [datasetId],
    description: `The one dataset this source reads, ${datasetId}. Any other value is refused.`,
  });
  return {
    ...pinned,
    function: {
      ...pinned.function,
      description: `${locked.function.description}\n\nThis source reads one dataset only, ${datasetId} on ${portal}: pass it as "dataset_id". A call naming any other dataset is refused and returns no data.`,
    },
  };
}

/** `fetch` for a pack with no search tool: every tool named through `n`,
 *  and the identifier held to the pack's portal (and dataset). */
function packFetch(base: FunctionToolSchema, portal: string, datasetId: string | undefined, n: (name: string) => string): FunctionToolSchema {
  const scope = datasetId === undefined ? `one Socrata portal only, ${portal}` : `one dataset only, ${datasetId} on ${portal}`;
  const refused = datasetId === undefined ? 'any other portal' : 'any other portal or dataset';
  const example = datasetId === undefined ? `dataset:${portal}:<dataset-id>` : `dataset:${portal}:${datasetId}`;
  const id: Record<string, unknown> = {
    type: 'string',
    description: `The identifier of a dataset or a record on ${portal}, e.g. "${example}"`,
    ...(datasetId === undefined
      ? {}
      : { pattern: `^(?:dataset:${escapePattern(portal)}:${escapePattern(datasetId)}|record:${escapePattern(portal)}:${escapePattern(datasetId)}:.+)$` }),
  };
  const withId = withProperty(base, 'id', id);
  return {
    ...withId,
    function: {
      ...withId.function,
      description: `Retrieve a dataset's full metadata, or a single record, by its identifier: dataset:${portal}:<dataset_id> for a dataset, record:${portal}:<dataset_id>:<row_id> for one row.

WHICH TOOL TO USE: this returns metadata and columns, not query results. To read or aggregate rows, use ${n('get_data')} with type=query.

This source reads ${scope}: an identifier or URL naming ${refused} is refused and returns no data.`,
    },
  };
}

/** What a Socrata pack's filter may fix. */
const SOCRATA_FILTER_ARGUMENTS = ['portal', 'dataset_id'];

/** Hold a Socrata pack's `api` to its filter (since 0.9.0): the platform
 *  `socrata`, `host` its `filter.portal`, and `dataset` its
 *  `filter.dataset_id`, or both absent. */
function checkSocrataPackApi(entry: InventoryPackEntry, portal: string, datasetId: string | undefined): void {
  const stated = (value: unknown): string => (value === undefined ? 'absent' : `${JSON.stringify(value)}`);
  const api = entry.api as { platform?: unknown; host?: unknown; dataset?: unknown; [member: string]: unknown } | undefined;
  if (api === null || typeof api !== 'object' || Array.isArray(api)) throw new InventoryLoadError(entry.alias, 'api', 'is missing; a pack states the API it reads');
  const extra = Object.keys(api).filter((member) => !['platform', 'host', 'dataset'].includes(member));
  if (extra.length > 0) throw new InventoryLoadError(entry.alias, `api.${extra[0]}`, 'an api states platform, host and dataset only');
  if (api.platform !== 'socrata') throw new InventoryLoadError(entry.alias, 'api.platform', `is ${stated(api.platform)}; a Socrata pack's platform is "socrata"`);
  if (api.host !== portal) throw new InventoryLoadError(entry.alias, 'api.host', `is ${stated(api.host)}; a Socrata pack's host is its filter.portal, "${portal}"`);
  if (api.dataset !== datasetId) {
    throw new InventoryLoadError(
      entry.alias,
      'api.dataset',
      datasetId === undefined ? `is ${stated(api.dataset)}; the filter fixes no dataset_id` : `is ${stated(api.dataset)}; a Socrata pack's dataset is its filter.dataset_id, "${datasetId}"`,
    );
  }
}

/** The kinds' options: what the instance knows of its servers. */
export interface CivicKindsOptions {
  /** The portal the instance's Socrata server is configured for (its
   *  `search` covers that portal alone), when the instance knows it. A
   *  portal-only pack over that portal exposes `search`; with this absent,
   *  no pack does. */
  readonly socrataPortal?: string;
  /** The inventory's tools files, parsed, each under the path an entry's
   *  `toolsRef.file` states (`tools/<sourceId>.json`; since 0.14.0). An entry
   *  that names a file not here does not load. A file no entry names is
   *  ignored. */
  readonly toolsFiles?: CivicToolsFiles;
}

/** The Socrata kind's pack builder, for an instance that knows `options` of
 *  its servers: a pack's tool names and code over its base's manifest entry.
 *  The loader calls it through `civicKinds(options)`; `./nyc-record.ts`
 *  builds City Record's mirror with it. */
export function socrataPack(options: CivicKindsOptions) {
  return (entry: InventoryPackEntry, base: CivicManifestEntry): PackCode<CivicManifestEntry> => {
    if (entry.toolsRef?.file !== undefined) throw new InventoryLoadError(entry.alias, 'toolsRef.file', "a pack's tools are its base's; it names no tools file");
    const filter = entry.filter;
    if (filter === null || typeof filter !== 'object' || Array.isArray(filter)) throw new InventoryLoadError(entry.alias, 'filter', 'is not an object');
    for (const [key, value] of Object.entries(filter)) {
      if (!SOCRATA_FILTER_ARGUMENTS.includes(key)) {
        throw new InventoryLoadError(entry.alias, `filter.${key}`, `a Socrata pack fixes only ${SOCRATA_FILTER_ARGUMENTS.join(' and ')}`);
      }
      if (typeof value !== 'string' || value === '') throw new InventoryLoadError(entry.alias, `filter.${key}`, 'is not a non-empty string');
    }
    const portal = filter.portal;
    if (portal === undefined) throw new InventoryLoadError(entry.alias, 'filter.portal', 'a Socrata pack fixes its portal');
    const datasetId = filter.dataset_id;
    checkSocrataPackApi(entry, portal, datasetId);
    // `search` takes one argument, `query`, and covers the server's
    // configured portal alone: it can fix neither a portal nor a dataset.
    const withSearch = datasetId === undefined && options.socrataPortal !== undefined && options.socrataPortal === portal;
    const toolNames = SOCRATA_TOOL_NAMES.filter((name) => name !== 'search' || withSearch);

    const toolsFor = (view: SourceView): FunctionToolSchema[] => {
      // The base's schemas, every tool named as the pack's in `view`.
      const packView: SourceView = {
        toolName: (sourceId, name) => view.toolName(sourceId === base.sourceId ? entry.sourceId : sourceId, name),
        sourceText: (sourceId, text) => view.sourceText(sourceId === base.sourceId ? entry.sourceId : sourceId, text),
      };
      const n = (name: string): string => packView.toolName(base.sourceId, name);
      const own = socrataTools(packView);
      const find = (name: string): FunctionToolSchema => own.find((tool) => tool.function.name === n(name))!;
      return own
        .filter((tool) => toolNames.some((name) => n(name) === tool.function.name))
        .map((tool) => {
          if (tool === find('get_data')) return packGetData(tool, portal, datasetId);
          if (tool === find('search')) return lockedSearch(tool, portal, packView);
          return withSearch ? lockedFetch(tool, portal, packView) : packFetch(tool, portal, datasetId, n);
        });
    };

    const guidance = ownGuidance(entry, 'guidance', entry.guidance ?? { kind: 'none' }, 'a pack');
    return {
      toolNames,
      code: {
        tools: toolsFor(BARE_VIEW),
        toolsFor,
        guidance,
        ...promptOf(undefined, promptStringsOf(entry)),
      },
    };
  };
}

/** The guidance an entry carries itself, in its member `field`: its own text
 *  (`kind: inline`, held to its `blockSha256`), as text the router does not
 *  own; or none. A pack's `guidance`, and, since 0.14.0, the `guidanceRef` of
 *  a source whose tools are data. */
function ownGuidance(entry: InventoryPackEntry | InventoryServerEntry, field: string, guidance: unknown, whose: string): GuidanceEntry<CivicGuidanceContext> {
  const ref = guidance as { kind?: unknown; text?: unknown; blockSha256?: unknown } | null | undefined;
  if (ref?.kind === 'none') return NO_GUIDANCE;
  if (ref?.kind !== 'inline' || typeof ref.text !== 'string') throw new InventoryLoadError(entry.alias, field, `${whose} carries its guidance inline, or none`);
  const hash = sha256Hex(ref.text);
  if (ref.blockSha256 !== hash) throw new InventoryLoadError(entry.alias, `${field}.blockSha256`, `the text hashes to ${hash}`);
  const text = ref.text;
  return {
    async fetchText(_context, view = BARE_VIEW) {
      return view.sourceText(entry.sourceId, text);
    },
  };
}

// --- The kinds --------------------------------------------------------------------------

const SOCRATA_SOURCES: Readonly<Record<string, CivicManifestEntry>> = Object.freeze({ socrata: SOCRATA_ENTRY });
const REMOTE_SOURCES: Readonly<Record<string, CivicManifestEntry>> = Object.freeze({
  'data-commons': DATA_COMMONS_ENTRY,
  'boston-opencontext': BOSTON_OPENCONTEXT_ENTRY,
});
const PACKAGE_SOURCES: Readonly<Record<string, CivicManifestEntry>> = Object.freeze({
  'nyc-charter': NYC_CHARTER_ENTRY,
  'nyc-checkbook': NYC_CHECKBOOK_ENTRY,
  'nys-legislation': NYS_LEGISLATION_ENTRY,
});

/** The pinned package the mirror of a hosted source was captured from. */
function mirroredPackage(source: CivicManifestEntry): string {
  const variant = source.hostings.find((v) => v.kind === 'npm-package');
  return variant && variant.kind === 'npm-package' ? `${variant.package}@${variant.version}` : '';
}

/** The code half of an entry whose tools are data (since 0.14.0): the tools
 *  of its file, its own guidance and the file's prompt strings. A hosted
 *  source is offered by its switch alone, so it is `optional`, has no default
 *  address, names its switch in the one form, and pins one package, under the
 *  variant the switch turns on. */
function codeFromFile(entry: InventoryServerEntry, files: CivicToolsFiles): EntryCode<CivicManifestEntry> {
  refuseCodeSource(entry);
  const fail = (field: string, message: string): never => {
    throw new InventoryLoadError(entry.alias, field, message);
  };
  const configuration = entry.configuration as Partial<CivicManifestEntry['configuration']> | undefined;
  if (!configuration) return fail('configuration', 'is missing');
  if (configuration.requirement !== 'optional') fail('configuration.requirement', `is ${JSON.stringify(configuration.requirement)}; a source offered by a switch is optional`);
  if (configuration.defaultAddress !== undefined) fail('configuration.defaultAddress', 'is stated; a source offered by a switch has no address');
  if (typeof configuration.addressVariable !== 'string' || !HOSTING_SWITCH_NAME.test(configuration.addressVariable)) {
    fail('configuration.addressVariable', `is ${JSON.stringify(configuration.addressVariable)}; a hosted source's switch is upper-case words joined by single underscores and ends in _HOSTING`);
  }
  const variants = (entry.hostings ?? []).filter((variant) => variant.kind === 'npm-package');
  const [pinned] = variants;
  if (variants.length !== 1 || !pinned) return fail('hostings', `states ${variants.length} npm-package variants; a source whose tools are data pins one package`);
  if (pinned.variant !== HOSTING_SANDBOX) fail('hostings', `names its npm-package variant ${JSON.stringify(pinned.variant)}; its switch turns on "${HOSTING_SANDBOX}"`);
  return {
    tools: toolsFromFile(entry, files, pinned),
    guidance: ownGuidance(entry, 'guidanceRef', entry.guidanceRef, 'a source whose tools are data'),
    ...promptOf(undefined, promptStringsOf(entry)),
  };
}

const npmPackageKind = (toolsFiles: CivicToolsFiles): EntryKind<CivicManifestEntry> => ({
  server(entry) {
    if (entry.toolsRef.file !== undefined) return codeFromFile(entry, toolsFiles);
    const source = knownSource(PACKAGE_SOURCES, entry);
    if (!source) return heldCode(PACKAGE_SOURCES, 'npm-package', entry);
    // The mirror is one package version's `tools/list`: an entry that pins
    // another version needs its own capture first.
    const variant = (entry.hostings ?? []).find((v) => v.kind === 'npm-package');
    const stated = variant && variant.kind === 'npm-package' ? `${variant.package}@${variant.version}` : '';
    if (stated !== mirroredPackage(source)) {
      throw new InventoryLoadError(entry.alias, 'hostings', `the mirror is ${mirroredPackage(source)}'s tools/list; the entry pins ${stated || 'no package'}`);
    }
    return codeFrom(source, entry, source === NYC_CHARTER_ENTRY ? 'none' : 'embedded');
  },
});

const remoteKind: EntryKind<CivicManifestEntry> = {
  server(entry) {
    refuseToolsFile(entry, 'mcp-remote');
    const source = knownSource(REMOTE_SOURCES, entry);
    return source ? codeFrom(source, entry, 'embedded') : heldCode(REMOTE_SOURCES, 'mcp-remote', entry);
  },
};

const CKAN_SOURCES: Readonly<Record<string, CivicManifestEntry>> = Object.freeze({ [CKAN_SERVER_SOURCE_ID]: CKAN_SERVER_ENTRY });

/** The hosted CKAN server (since 0.11.0): since 0.12.0 its seven tools and
 *  this package's guidance (`embedded`), and no pack. Through 0.11.0 it
 *  declared no tools, had no guidance and took packs (`ckanPack`, removed
 *  with the Boston pack). */
const ckanKind: EntryKind<CivicManifestEntry> = {
  server(entry) {
    refuseToolsFile(entry, 'ckan');
    const source = knownSource(CKAN_SOURCES, entry);
    return source ? codeFrom(source, entry, 'embedded') : heldCode(CKAN_SOURCES, 'ckan', entry);
  },
};

/** The source ids this package has code for: every kind's, and City
 *  Record's pack, which it mirrors (`./nyc-record.ts`) and keys by the
 *  Socrata address (`./env.ts`). */
const codeSourceIds = (): string[] => [SOCRATA_SOURCES, REMOTE_SOURCES, PACKAGE_SOURCES, CKAN_SOURCES].flatMap((table) => Object.keys(table)).concat('nyc-record');

/** The civic kinds, for an instance that knows `options` of its servers. */
export function civicKinds(options: CivicKindsOptions = {}): EntryKinds<CivicManifestEntry> {
  const socrataKind: EntryKind<CivicManifestEntry> = {
    server(entry) {
      refuseToolsFile(entry, 'socrata');
      const source = knownSource(SOCRATA_SOURCES, entry);
      return source ? codeFrom(source, entry, 'prompt') : heldCode(SOCRATA_SOURCES, 'socrata', entry);
    },
    pack: socrataPack(options),
  };
  return Object.freeze({ socrata: socrataKind, 'mcp-remote': remoteKind, 'npm-package': npmPackageKind(options.toolsFiles ?? {}), ckan: ckanKind });
}

/** The civic kinds with nothing known of the instance's servers: no pack
 *  exposes `search`. No tools file is supplied either, so an inventory with an
 *  entry that names one loads with `civicKinds({ toolsFiles })` only. */
export const CIVIC_KINDS: EntryKinds<CivicManifestEntry> = civicKinds();
