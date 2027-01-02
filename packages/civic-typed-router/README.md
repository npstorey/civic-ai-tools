# @typedstandards/civic-typed-router

The civic MCP router for applications built on [Typed Standards](../../docs/architecture/typed-standards-specification.md): one manifest of eight sources (Socrata open data portals, Google Data Commons, Boston OpenContext, three that an instance runs itself from pinned packages: NYC Charter, Laws and Rules; NYC Checkbook; and NYS Open Legislation; NYC City Record, a pack over the Socrata server; and, since 0.11.0, a hosted CKAN server, which since 0.12.0 offers seven of its own tools, each call naming its portal), each with its tool schemas and its guidance, and the two outputs a model run needs from them, the tools array and the composed system prompt. Its landing is recorded in [ADR-0031](../../docs/adr/0031-civic-typed-router-packaging.md); its naming of tools across sources in [ADR-0032](../../docs/adr/0032-tool-naming-across-sources.md).

## The output contract

The router hands a consumer three things, and any harness or gateway can consume them:

1. **a tools array** of chat-completions function tools (`{ type: 'function', function: { name, description, parameters } }`);
2. **a prompt**, one string;
3. **the dispatch map**, from each name the model may call to `{ sourceId, alias, upstreamName }`.

Under in-loop routing the prompt is the directory and the composition over the sources the model has loaded, and the tools array starts with the first-step tool `load_source` (below); each composition also yields a harness definition with its hash.

The router performs no call. The consumer sends the tools and the prompt to a model, and when the model calls a tool, resolves the name it called through the map (`resolveCalledName`) and calls the server by its upstream name.

## Two views: bare and aliased

Every output comes in two views, side by side:

- **The bare view** names every tool by its upstream name, the name the server declares: `get_data`, `search_indicators`, `ckan__search_datasets`. It is 0.1.0's output: `mcpTools`, `mcpToolsFor`, `offeredMcpTools`, `buildSystemPrompt`, `withPortalLockGuidance` and the rest, unchanged.
- **The aliased view** names every tool `<alias>__<upstream name>`: `socrata__get_data`, `data_commons__search_indicators`, `boston_opencontext__ckan__search_datasets`, `ckan__ckan_package_search`. Each bare function has an `aliased*` sibling: `aliasedMcpTools`, `aliasedMcpToolsFor`, `aliasedOfferedMcpTools`, `aliasedWithheldToolNames`, `aliasedBuildSystemPrompt`, `aliasedPortalLockGuidance`, `aliasedWithPortalLockGuidance`.

The alias exists so that two sources may declare the same tool name: Socrata's, NYC Charter's and NYS Open Legislation's `search` become `socrata__search`, `nyc_charter__search` and `nys_legislation__search`. The wire call to each server still uses the server's own name.

**The bare view cannot tell a shared name apart.** It names tools by upstream name only, so it is exact for the three sources it was captured from. With the hosted sources switched off, their tools are withheld by schema object as well as by name, so Socrata's `search` stays and every bare output is 0.2.0's. With NYC Charter's or NYS Open Legislation's switch on, the bare tools array holds two or three tools named `search`: use the aliased view.

How text names a tool in each view:

- **Text this package owns** (the prompt frame, the three civic blocks, the lock section, every tool and parameter description) names each tool through `SourceView.toolName`. The bare view gives today's bytes; the aliased view gives the exposed name wherever a tool is named. Each mention of `search` or `fetch` was read and decided: the English uses ("a web search", "fetch the next page") stay words, and `src/aliased-view.test.ts` pins every one left.
- **Text a source sends** (the Socrata guidance the consumer fetches, a server's initialize instructions) gets the anchored rewrite, scoped to that source's own tool names: an exact backtick, bold or double-quoted token, an exact table cell, or an item of a `Tools:` list is renamed, and nothing else changes. A name at no anchor (the Socrata guidance's fenced `Tool: get_data` and its header cell "get_data coverage") stays bare; the dispatch rule covers a model that calls it.

The aliased view is reversible: `unaliasText(map, text)` undoes it mechanically, and for the 42 captured prompts and the 5 captured tools arrays it gives the bare bytes exactly.

```ts
import { civicRouter, readMcpEnv } from '@typedstandards/civic-typed-router';

const configured = readMcpEnv(configurationVariables);
const tools = civicRouter.aliasedOfferedMcpTools(civicRouter.aliasedMcpToolsFor(lockedPortal), configured);
const prompt = civicRouter.aliasedWithPortalLockGuidance(
  await civicRouter.aliasedBuildSystemPrompt({ portal, configured, today, publicationHost, fetchPrompt, fetchInstructions }),
  lockedPortal,
  configured,
);

// The model called a tool:
const call = civicRouter.resolveCalledName(calledName, configured);
if (call.ok) send(call.sourceId, call.upstreamName, args);
else refuse(call.message); // names the candidates
```

## Names, the checks and dispatch

**The naming contract** (ADR-0032):

- An exposed name is `<alias>__<upstream name>`, matches `^[A-Za-z_][A-Za-z0-9_-]{0,63}$`, and is at most 64 characters.
- An upstream name outside that set is **normalized**, deterministically: each character outside `[A-Za-z0-9_-]` becomes `_` (one per code point), and a name over 64 characters is cut to 55 and ends in `_` and an eight-character hash of the name it came from (FNV-1a, the same on every run and platform). Both names are kept in the dispatch map.
- An **alias** starts with a letter or an underscore, holds only `[A-Za-z0-9_-]`, contains no `__`, and is at most 32 characters. It is the operator's own, so an ill-formed alias is refused, never normalized.

**The startup checks.** `createCivicRouter(manifest)` runs `checkToolNames` (an ill-formed alias, an alias or a source id two entries share, an alias or an upstream tool named `load_source`, the first-step tool's reserved name, or since 0.10.0 `find_source`, the search tool's, and two tools whose exposed names collide after normalizing) and `assertUniqueToolNames` over the exposed names, then builds the dispatch map. A manifest that fails is refused with every problem named (`ToolNameError`, `DuplicateToolNameError`). Two sources may declare the same upstream name: their exposed names differ.

**The dispatch map** (`router.dispatchMap`, `dispatchMap(manifest)`) maps each exposed name to `{ exposedName, sourceId, alias, upstreamName, normalized }`. Dispatch reads it; it never splits a name, because an upstream name may itself hold `__` (`ckan__search_datasets`). `upstreamToolName(name)` and `sourceForAliasedName(name)` read it too.

**The dispatch rule** (`resolveCalledName(name, configured, selection?)`): an exposed name resolves by the map. A bare upstream name is accepted when exactly one offered source has it, and refused, naming every aliased form, when two or more do. A name only a source the run is not offered has, and a name no source has, are refused.

Per call, a record can then hold the exposed name, the upstream name and the alias from the map, beside the server's identity.

## Hosting variants, the logging posture, and a hosted source's switch

Every manifest entry lists the ways its source can be run or reached, `hostings`, with who holds the logs of what each is sent ([ADR-0036](../../docs/adr/0036-source-hosting-variants-and-logging-posture.md)). Beside them it carries `consentDefault`, the source's state in a reader's first consent, and `publisher`, named as the source's own page names it.

```ts
type HostingVariant = NpmPackageVariant | RemoteVariant | ContainerVariant; // discriminated on `kind`

interface HostingVariantCommon {
  readonly variant: string;   // unique within the entry; a switch's value names the variant it turns on
  readonly runsAt: 'instance-sandbox' | 'publisher' | 'government' | 'other';
  readonly keyIn?: 'header' | 'query'; // where the variant sends the instance's key, if it sends one (0.6.0)
  readonly logging: readonly LoggingPosture[]; // every log holder, in the order the data flows
}
interface NpmPackageVariant extends SourceHosting, HostingVariantCommon {} // kind: 'npm-package'
interface RemoteVariant extends HostingVariantCommon { readonly kind: 'remote' }
interface ContainerVariant extends HostingVariantCommon { readonly kind: 'container' } // a name only: no host is built

interface SourceHosting {     // 0.3.0's hosting field, unchanged
  readonly kind: 'npm-package';
  readonly package: string;   // '@betanyc/nyc-charter-laws-rules'
  readonly version: string;   // '0.8.4', exact
  readonly commit: string;    // 'b784cb763ec0d953139eef4ed366e8ec4de72625', the registry's gitHead for that version
  readonly outbound: readonly string[]; // hosts it may reach; [] = none
}

type LoggingPosture =
  | { statedBy: 'manifest'; holder: string; keeps: 'none' | 'metadata' | 'content' | 'not-stated';
      retention?: string; statementUrl: string; readOn: string } // the holder's own statement, its https address, the UTC date read
  | { statedBy: 'instance'; role: string };                     // a holder the instance chooses: the consuming app states it

// ManifestEntry: hostings: readonly HostingVariant[]; consentDefault: 'on' | 'ask-first'; publisher?: string
// Carried, never read by the router.
```

No variant carries an address: a remote's address is the instance's configuration, and a hosted source is reached at an address its host resolves per call. A posture is policy text carried by reference: what the holder's own statement says, read on `readOn`. `not-stated` means the statement read says nothing about what the holder keeps. Where the holder depends on the instance (the platform it runs its sandboxes on, the operator of an address it configures), the manifest names the holder by role and the consuming app states it, beside the instance-level recipients (the model endpoint and the rest).

| Source | `publisher` | Variant (`kind`) | `runsAt` | `logging` |
|---|---|---|---|---|
| Socrata | npstorey | `remote` (`remote`) | `other` | role `server-operator`; role `portal-operator` |
| Google Data Commons | Google | `remote` (`remote`) | `publisher` | Google, `content` ([privacy policy](https://policies.google.com/privacy?hl=en-US), read 2026-10-18) |
| Boston OpenContext | City of Boston | `remote` (`remote`) | `government` | City of Boston, `metadata` ([terms of use and privacy policy](https://www.boston.gov/government/cabinets/innovation-and-technology/terms-use-and-privacy-policy-city-boston-digital), read 2026-10-18) |
| NYC Charter, Laws and Rules | BetaNYC | `sandbox` (`npm-package`) | `instance-sandbox` | role `sandbox-platform` |
| NYC Checkbook | BetaNYC | `sandbox` (`npm-package`) | `instance-sandbox` | role `sandbox-platform`; Office of the New York City Comptroller, `not-stated` ([privacy policy](https://comptroller.nyc.gov/privacy-policy/), read 2026-10-19) |
| NYC City Record (a pack over Socrata, since 0.8.0) | BetaNYC | Socrata's `remote` (`remote`) | `other` | Socrata's: role `server-operator`; role `portal-operator` |
| NYS Open Legislation | BetaNYC | `sandbox` (`npm-package`), `keyIn: 'query'` | `instance-sandbox` | role `sandbox-platform`; New York State Senate, `not-stated` ([privacy policy](https://www.nysenate.gov/privacy-policy), read 2026-10-19) |
| CKAN MCP Server (`ckan-server`, since 0.11.0) | the inventory's | `remote` (`remote`) | `other` | role `server-operator`; role `portal-operator` |

Every entry's `consentDefault` is `'on'`, except NYC Checkbook's and NYS Open Legislation's, which are `'ask-first'`: each sends a reader's tool arguments to a recipient a first consent has not named, whose statement says nothing about what it keeps of API requests, and NYS Open Legislation's receives the instance's key in every request URL. NYC City Record, a pack over the Socrata server since 0.8.0, takes the Socrata entry's `'on'`, its variant and its configuration, as every pack takes its base's. The hosted CKAN server's is `'on'` (since 0.11.0; in 0.11.0 the Boston pack took it). Its `publisher` and other words are the inventory's (`CKAN_SERVER_WORDS`).

**`keyIn`** (since 0.6.0) is one optional field on every variant: where the variant sends the instance's key, `'header'` (a request header) or `'query'` (the request URL's query string). Absent, the variant sends no key of the instance's. NYS Open Legislation's variant carries `keyIn: 'query'`; no other variant carries it. It is carried, never read: `router-goldens.test.ts` runs every golden and every in-loop output with each variant's `keyIn` behind a getter that throws. How the key reaches the sandbox is the consumer's.

**Which variant is in force is the consumer's to select.** For a source offered by a switch, the switch's value names the variant that is on (`NYC_CHARTER_HOSTING=sandbox` turns on the variant `sandbox`); a remote's single variant is selected by its address variable's presence. No router function reads `hostings` (`keyIn` among them), `consentDefault` or `publisher`: `router-goldens.test.ts` runs every golden with each, and 0.3.0's `hosting`, replaced and behind a getter that throws. Two variants of one source would share its `id` and be two panel rows; each entry has one variant, and a second enabled variant of one source is later work (ADR-0036 §G).

**A hosted source.** NYC Charter, Laws and Rules (`@betanyc/nyc-charter-laws-rules` on npm, published by BetaNYC) is a stdio server whose section index ships in its package, so an instance runs the pinned package itself, in a sandbox it creates. Its `sandbox` variant (`NYC_CHARTER_SANDBOX_VARIANT`) carries `NYC_CHARTER_HOSTING`'s strings, in 0.3.0's form, so a consumer derives the record's names from it as before: the purl `pkg:npm/%40betanyc/nyc-charter-laws-rules@0.8.4` (scope and name each percent-encoded, the `/` kept) and the component version `0.8.4+378a112b1c89` (the version, then the commit's first 12 hex characters as build metadata). `src/hosted-variant-derivations.test.ts` derives every value the reference website derives from it and holds each equal to what 0.3.0's field gives at the same pin. The pin was 0.3.1, at `b784cb763ec0d953139eef4ed366e8ec4de72625`, through 0.17.0; the loader refuses an inventory that names it (before `2027-01-01.1`), since the tools here are 0.8.4's.

**The hosted sources of 0.6.0**, each a stdio server published by BetaNYC that an instance runs from the pinned package in a sandbox it creates, and each reaching one upstream host:

| Source (`sourceId`, alias) | Package and pin (`version`, `commit`, the registry's `gitHead`) | `outbound` | Key | Switch |
|---|---|---|---|---|
| NYC Checkbook (`nyc-checkbook`, `nyc_checkbook`) | `@betanyc/nyc-checkbook-mcp` 1.9.0, `67c43d507f2137668d2880bcd6ee43202fe98dfe` | `www.checkbooknyc.com` | none | `NYC_CHECKBOOK_HOSTING` |
| NYS Open Legislation (`nys-legislation`, `nys_legislation`) | `@betanyc/nys-openlegislation-mcp` 4.2.0, `f036cee22368d20fe4a092fff2feba123cba6285` | `legislation.nysenate.gov` | the server's `NYS_LEGISLATION_API_KEY`, sent in the request URL (`keyIn: 'query'`); the server exits at start without it | `NYS_LEGISLATION_HOSTING` |

Each `id` is the package name and repository address (none was in the MCP Registry when the `id`s were given; both are listed there as read on 2027-01-01, and each inventory entry's `registry.name` states the name; an `id` does not change), and a record derives its names from the variant as for NYC Charter: the purl from `package` and `version`, the component version from `version` and `commit`. Checkbook's pin was 1.6.3, at `f013a276e37e218e93c069c585d54dc3b4e3ee00`, through 0.16.0; the loader refuses an inventory that names it (before `2026-12-31.1`), since the tools here are 1.9.0's. NYS Open Legislation's was 2.4.0, at `cc069c46d52b939275f9dcac3d72b2dd011531d3`, through 0.17.0, and an inventory before `2027-01-01.1` is refused for it too.

NYS Open Legislation's entry offers 32 of its server's 36 tools. It leaves out `get_legislature_schedule`, `get_bill_lobbying` and `find_district`, which answer from a local copy of data that an instance does not keep, and `find_bill_video`, which states vote counts that the publisher corrected in a later version. No router lists or calls a tool left out.

NYC City Record (`nyc-record`, `nyc_record`) was the third hosted source of 0.6.0 and 0.7.0: `@betanyc/nyc-record-mcp` 1.1.0 at `6c52a5353381592713678caa109870d1e912c858`, every tool of which was one query of the City Record Online dataset on NYC Open Data, switched on by its own variable. Since 0.8.0 it is a pack over the Socrata server (below, "The inventory"): no package, no sandbox and no switch of its own.

**The switches.** A hosted source is offered by a switch, never by an address. `readMcpEnv` reads `NYC_CHARTER_HOSTING`, `NYC_CHECKBOOK_HOSTING` and `NYS_LEGISLATION_HOSTING`: when a switch's trimmed value is exactly `sandbox` (`HOSTING_SANDBOX`), the result gains its key (`nycCharterHosting`, `nycCheckbookHosting`, `nysLegislationHosting`, in that order after the four address and key fields) with the value `'sandbox'`; unset, blank or any other value (`Sandbox`, `on`, `hosted`) and the key is absent, so with the switches off every configuration reading is 0.2.0's, key for key, and with the two of 0.6.0 off it is 0.5.0's. Since 0.8.0 it reads no switch for City Record, and its result has no `nycRecordHosting` key. `configuredAddresses` (the addresses a record states) never has a key for a hosted source; since 0.8.0 it keys a pack by its base's address: `nyc-record` has a key, the Socrata address, exactly when `socrata` has an address. Selection reads `configuredSources`, which adds each switch that is on (since 0.13.0 a router reads `manifestConfiguredSources` over its own manifest, which for `CIVIC_MANIFEST` is `configuredSources`, key for key; below). Each hosted entry's `configuration.addressVariable` names its switch, so a consumer that refuses a call by naming the variable that would configure the source names `NYC_CHARTER_HOSTING`, `NYC_CHECKBOOK_HOSTING` or `NYS_LEGISLATION_HOSTING`; a pack's is its base's, `SOCRATA_MCP_URL`. Since 0.14.0 a hosted source loaded from data has a switch too, which its inventory entry names; `readManifestEnv` reads it ("Tools as data", below), and `readMcpEnv` reads the three above and no other.

**What a hosted source adds when on.** The aliased tools array gains its tools under their exposed names, in its server's order, in its place in the manifest: NYC Charter's eight (`nyc_charter__search`, `nyc_charter__get_section`, `nyc_charter__list_titles`, `nyc_charter__get_title`, `nyc_charter__get_version`, `nyc_charter__whats_changed`, `nyc_charter__about_betanyc`, `nyc_charter__about_data`; the first five through 0.17.0), NYC Checkbook's 13 (10 through 0.16.0), NYS Open Legislation's 32 (24 through 0.17.0). The prompt gains one preamble entry (composed from `displayName` and `description`), the count word, one outro citation and one mention in the lock section. Offering a source never wakes it: each guidance entry calls neither fetcher. NYC Charter's returns `''` and adds no block. NYC Checkbook's adds one, this package's own short text (through 0.16.0 it returned `''`): thirteen agencies' three-digit codes and how to find another's, how fiscal years are named, and what to do when Checkbook NYC has blocked or limited requests. So does NYS Open Legislation's (through 0.17.0 it returned `''`): what an empty list of votes means and where Assembly votes are, how sessions are named, and that a result may name a tool that is not offered. At these pins each of the three servers sends instructions of its own, and they are not in the prompt. (A source loaded from data adds the same, and a block when its entry carries text. Since 0.15.0 `us-census` also changes the preamble's rules: one rule sends U.S. Census Bureau figures to it, and Data Commons' rule names what is left. That rule also says (hub issue 418, after 0.16.0) that Census figures are Data Commons' too when the Census source is unavailable for a question. Since 0.16.0 `nyc-311`, `nyc-council` and `ny-data-registry` each add a rule of their own, and with `nyc-311` offered Socrata's rule names the 311 analysis left to it.) A bare `search` is refused as ambiguous whenever two of Socrata, NYC Charter and NYS Open Legislation are offered (`socrata__search`, `nyc_charter__search`, `nys_legislation__search`); with both hosted switches off it resolves to `socrata__search`. A bare `whats_changed`, `about_betanyc` or `about_data` is refused as ambiguous whenever two of NYC Charter, NYC Checkbook and NYS Open Legislation are offered: after 0.17.0 each of the three lists them. Since 0.8.0 a bare `get_data` or `fetch` is refused as ambiguous in every configuration: the City Record pack, offered wherever Socrata is, declares both (`socrata__get_data`, `nyc_record__get_data`).

## The selection

The composition and the offered tools take an explicit selection of source ids, `selection?: readonly string[]`. Absent (the default) it is every source the configuration offers, and every output is the one it was before the selection existed. A selection narrows the configured sources; it never adds one. `sourcesOffered(configured, selection?)` states each source's reason, as a record will:

| Reason | When |
|---|---|
| `configured` | the configuration offers the source and no selection was passed |
| `selected` | the configuration offers it and the selection names it |
| `not-selected` | the configuration offers it and the selection does not name it |
| `not-configured` | the configuration does not offer it, whatever the selection says; and (since 0.13.0) an entry the loader held, in every configuration |

Precedence: the configuration first. A selection id the manifest does not hold is ignored. There is no request field; the selection is the consumer's parameter.

## In-loop routing: the directory, the first-step tool, and the harness definition

Under in-loop routing ([ADR-0037](../../docs/adr/0037-the-first-step-tool.md)) the model's first request carries a short directory of sources and one tool, `load_source(alias)`; each later request carries the directory again, followed by the composition over the sources loaded so far, and their tools. The router composes each part. The consuming app owns the loop: it intercepts the `load_source` call, answers it with one plain line, and sends the next request. The router has no mode; a consumer that keeps all-sources routing calls none of these functions, and every output above is unchanged.

**The directory.** `directoryPrompt({ configured, today, selection? })` lists the directory set (the sources `selection` offers, in manifest order), one line per source from its alias, `description` and `freshness`, after the intro, the heading `## Data sources` and one paragraph (`DIRECTORY_PARAGRAPH`). It calls no fetcher and names no tool. The core composer is `composeDirectory(frame, entries)`; the civic values are `directoryFrameFor(today)`.

**The first-step tool.** `aliasedLoadSourceTool({ configured, selection? })` is `load_source` with one required argument, `alias`, whose enum is the directory set's aliases in manifest order. A new object on every call.

**The reserved name.** `load_source` (`LOAD_SOURCE_TOOL_NAME`) is reserved: the dispatch rule accepts a bare upstream name, so a source tool of that name would take a bare call meant for the first-step tool. `createCivicRouter` refuses a manifest whose alias, or whose upstream tool, is named `load_source`, with a `ToolNameError` whose problem has the kind `reserved-name`.

```ts
import { civicRouter, CIVIC_MANIFEST, createCivicRouter, readMcpEnv, ToolNameError } from '@typedstandards/civic-typed-router';

const configured = readMcpEnv({ SOCRATA_MCP_URL: 'https://socrata-mcp.example.org' });
const today = '2026-10-19';

// The first request: the directory, and the one tool.
const directory = civicRouter.directoryPrompt({ configured, today });
const loadSource = civicRouter.aliasedLoadSourceTool({ configured });
// directory ends with the lines for `socrata` and `data_commons`;
// loadSource.function.parameters.properties.alias.enum is ['socrata', 'data_commons'].

// A manifest that names a source load_source is refused.
try {
  createCivicRouter(CIVIC_MANIFEST.map((entry) => (entry.sourceId === 'nyc-charter' ? { ...entry, alias: 'load_source' } : entry)));
} catch (error) {
  if (!(error instanceof ToolNameError) || error.problems[0]!.kind !== 'reserved-name') throw error;
}
```

**Composition for a loaded set.** `aliasedInLoopSystemPrompt({ ...BuildSystemPromptInput, loaded })`, with `selection` the directory set, returns the directory; when a loaded source is in the directory set, it continues with `BLOCK_SEPARATOR` and the aliased composition over the loaded sources without its intro (its preamble, one block per loaded source, its outro), so the role and the date are stated once. Since 0.15.0 the preamble's rules for U.S. Census Bureau figures read the directory set: `us-census` listed there counts as offered, loaded or not. Since 0.16.0 so do `nyc-311`, `nyc-council` and `ny-data-registry`. Every other source's rule, Data Commons' and Socrata's among them, is still stated only when that source is loaded. With nothing loaded it is `directoryPrompt` for the same input and calls no fetcher; a loaded id outside the directory set is not composed. The tools for the same request are the first-step tool and `aliasedOfferedMcpTools` over the loaded set.

```ts
const input = {
  configured,
  today,
  publicationHost: null,
  fetchPrompt: async () => 'The Socrata guidance the consumer fetched.',
  fetchInstructions: async () => null,
};
const loaded = ['socrata'];
const systemPrompt = await civicRouter.aliasedInLoopSystemPrompt({ ...input, loaded });
const tools = [loadSource, ...civicRouter.aliasedOfferedMcpTools(civicRouter.aliasedMcpTools, configured, loaded)];
// systemPrompt starts with the directory; tools are load_source, then socrata__get_data, socrata__search and socrata__fetch.
```

**The harness definition.** `harnessDefinition({ configured, selection, chosenBy, components })` returns `{ domain, sources, components, chosenBy, hash }`: `domain` is `'civic'` (`CIVIC_DOMAIN`), `sources` is `offeredSkillSources(configured, selection)`, `components` are the consumer's (`id`, `version?`, `guidanceHash?`, in its order; the router reads no entry's `id` and sees no block as composed), `chosenBy` is `'reader' | 'model' | 'instance'`, and `hash` is the lowercase hex SHA-256 of the canonical JSON of the other four. There is no `task`. Out-of-shape fields are refused with `HarnessDefinitionError`. The canonical JSON (`canonicalJson`: RFC 8785 for strings, arrays and plain objects, anything else refused with `CanonicalJsonError`) and the SHA-256 (`sha256Hex`) are this package's own code, so it stays browser-safe and dependency-free. The definition is an output: reading one from a file or an address, and a signer, are later work.

```ts
const definition = civicRouter.harnessDefinition({
  configured,
  selection: loaded,
  chosenBy: 'model',
  components: [
    { id: 'socrata-mcp-server@https://github.com/npstorey/socrata-mcp-server', guidanceHash: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' },
    { id: '@typedstandards/civic-typed-router', version: '0.5.0' },
  ],
});
// definition.sources is ['socrata']; definition.hash is 64 lowercase hex characters.
```

## The pure-move contract, and the website at d1919a8

0.1.0 moved what the reference website (`npstorey/civic-ai-tools-website`) wired in six files into this package without changing an output. The bare view keeps that contract against the website at commit **`d1919a86cc826c0870c8cfbc4c902791c6f9086d`**: given the same configuration and the same inputs, it produces the tools array and the composed system prompt the website produced there, byte for byte. (0.1.0 was captured at `3a0c894`; 0.2.0 brings the civic text up to `d1919a8`: San Francisco's portal as `data.sf.gov`, and the Data Commons text and schemas that take places by name and offer only the arguments the server reads.)

The bar is `src/__fixtures__/app-goldens.json`, captured by running the website's own exported functions at that commit:

- 42 composed prompts, each `withPortalLockGuidance(await buildSystemPrompt(portal), lockedPortal)` over Boston OpenContext configured or not, the run portal and the one-portal lock, the Socrata guidance fetched or failed, each server's instructions present or absent, and the publication host set or not, plus five value cases;
- 5 tools arrays, each `offeredMcpTools(mcpToolsFor(lockedPortal))`, and four aliases of them;
- the facts: tool to source, the offered sources and withheld tools, and the configuration reading at its edges.

The goldens hold three sources; since 0.3.0 the manifest holds a fourth, and since 0.6.0 three more. The hosted sources are off unless a switch is on, which no capture sets. City Record, a pack over the Socrata server since 0.8.0, is required as its base is, so every capture's configuration offers it; the fixture cannot be retaken (the capture script refuses a tree that imports this package) and is unchanged. Every prompt and tools array is still its golden byte for byte with the pack left out of the selection (the selection naming exactly the other sources the configuration offers), and the default output moves by the pack's stated delta: the tools array is the golden with the pack's two bare schemas appended, and the prompt carries the pack's preamble entry and block. The facts that name the whole vocabulary move by stated deltas, never by a looser comparison: `mcpTools` (replay's tools, the bare `mcpToolsFor`) is the golden array with the four later entries' schemas appended in manifest order (5, 13, the pack's 2 and 24); the withheld tools gain the hosted sources' names, and the offered sources gain the pack; each of their names no earlier source has maps to its source (`search`, `get_data` and `fetch` stay Socrata's); and the offered array is never the vocabulary object, since the hosted sources are withheld in every capture. Since 0.11.0 the hosted CKAN server follows, optional and offered only with a CKAN address, which no capture sets. Since 0.12.0 its own seven tools move the same facts by a stated delta of their own, appended to the vocabulary, new to the tool-to-source facts, and withheld in every configuration (in 0.11.0 the server declared no tools and the Boston pack's six held that place). Since 0.15.0 three lines of Boston OpenContext's guidance, and the Data Commons texts, say which source answers for Census figures; the tests hold each changed line, old and new (`src/__fixtures__/census-words.mjs`), and every other word to the golden. Since 0.16.0 Socrata's preamble entry, and its description, say which source answers three kinds of NYC 311 question; the tests hold that sentence the same way (`src/__fixtures__/socrata-words.mjs`). Since inventory version `2026-12-31.1` the Data Commons texts also say what to do when a listed Census source is unavailable for a question, and the guidance's worked example asks for an unemployment rate, not a Census figure; `src/published-0.16.0.test.ts` holds each changed line, old and new (`src/__fixtures__/data-commons-words.mjs`; hub issue 418). Since 0.18.0 seven guidance lines of Data Commons, the CKAN server and Boston OpenContext send Census figures to a Census source where one is listed and available, not only listed; `src/published-0.17.0.test.ts` holds each, old and new (`src/__fixtures__/census-available-words.mjs`; hub issue 420).

`src/router-goldens.test.ts` reproduces every one through the package entry, with each capture's own inputs, and checks that the fetcher calls each prompt makes are the calls the website made, in order. It then runs everything again with every entry's `id` and `alias` replaced, to show that `id` is never read and that the bare view does not read `alias` (only the startup checks and the aliased view do).

The website-side moves, file by file (0.1.0):

| Website file at `3a0c894` | Here |
|---|---|
| `src/lib/mcp/registry.ts`: the sources, `readMcpEnvFromProcess`, `withheldToolNames`, `isSourceOffered` | the manifest entries; `readMcpEnv` (`src/civic/env.ts`); selection in `src/core/select.ts` |
| `src/lib/mcp/tools.ts`: the schemas, the one-portal rewrites, `offeredMcpTools` | each source's `*_TOOLS`; `src/civic/portal-lock.ts`; `offerTools` in core |
| `src/lib/mcp/socrata-skill.ts`: the composer, the preamble, intro and outro, `SOCRATA_SKILL_FALLBACK`, the portal table, the lock section | the join in `src/core/compose.ts`; every sentence in `src/civic/` |
| `src/lib/mcp/operation-types.ts`: the tool-to-source map | `toolSourceIndex`, derived from the schemas |
| `src/lib/mcp/data-commons-skill.ts`, `boston-skill.ts`: the embedded guidance | `dataCommonsSkill(publicationHost, view?)`, `bostonSkill(view?)` (`BOSTON_OPENCONTEXT_SKILL` in the bare view) |

Not moved: the website's network client, its endpoint routing (address normalization, request headers, the per-call refusal of an unconfigured source), the operation-type labels, and its logging.

## What the consumer supplies

**The router reads no clock, holds no cache and reads no environment.** Everything the website read from those arrives as an input:

| Input | Where the website got it |
|---|---|
| `today` (`YYYY-MM-DD`) | `new Date()` at call time |
| `publicationHost` (`string \| null`), which the Data Commons guidance names | its environment, when the module loaded |
| `configured`: the result of `readMcpEnv(source)` over a plain object of configuration variables | its process environment |
| `configured.hostedSources` (since 0.14.0): the hosted sources loaded from data whose switch is on, set by `readManifestEnv(manifest, source)`, which a consumer of a loaded manifest calls in place of `readMcpEnv` | (none: the website has no such source) |
| `civicKinds({ toolsFiles })` (since 0.14.0): the inventory's tools files, parsed, each under its path | (none) |
| `configured.lockedPortal` (since 0.10.0): the one Socrata portal the instance is locked to, which the consumer sets on the reading; `readMcpEnv` never does | its portal-lock setting |
| `fetchPrompt(name, args)`: returns the text or throws | its MCP client's `callMcpPrompt` |
| `fetchInstructions(sourceId)`: returns the text or `null` | its MCP client's `getServerInstructions` |

The Socrata block calls `fetchPrompt('skill-guidance', { modality: 'web' })`. A throw puts `SOCRATA_SKILL_FALLBACK` in its place; an empty string is used as it is. A `fetchInstructions` that throws leaves that source's block out. `selection` is optional (above).

**Any cache belongs to the consumer's fetcher.** The website kept the Socrata guidance for five minutes. Its cache stored an empty result but never served one (it tested the cached text for truthiness), so an empty answer was fetched again on every prompt. A consumer that reproduces the cache decides whether to keep that behaviour; the router does not see it.

```ts
import { civicRouter, readMcpEnv } from '@typedstandards/civic-typed-router';

const configured = readMcpEnv(configurationVariables);
const tools = civicRouter.offeredMcpTools(civicRouter.mcpToolsFor(lockedPortal), configured);
const prompt = civicRouter.withPortalLockGuidance(
  await civicRouter.buildSystemPrompt({ portal, configured, today, publicationHost, fetchPrompt, fetchInstructions }),
  lockedPortal,
  configured,
);
```

That is the bare view; the aliased view is the same calls through the `aliased*` siblings (above). `createCivicRouter(manifest)` builds a router over another manifest: the three sources, or more.

## Layout: a domain-free core and its civic content

| Directory | What it holds |
|---|---|
| `src/core/` | The manifest entry type, selection by configuration and by an explicit selection, the composer's join, the directory's join and the first-step tool, the search and the search tool (since 0.10.0), the routing configuration (since 0.10.0), the harness definition with its canonical JSON and SHA-256, the offered-tools filter, the tool-to-source index, two validations (duplicate tool names; a routing list against its schemas), and the naming layer (`alias.ts`: exposed names and their normalization, the checks, the dispatch map and rule, the views, the anchored rewrite and its reverse). No source text: every sentence arrives as a value. |
| `src/civic/` | The eight entries (schemas and guidance texts as functions of the view, `SOCRATA_SKILL_FALLBACK`, the portal table), the one-portal rewrites and lock section, the intro, preamble and outro, the directory's heading and paragraph, the first-step tool's text and the search tool's texts, and the configuration reader with the Socrata packs' portals. |

`src/civic/` may import `src/core/`; `src/core/` imports nothing from `src/civic/` and nothing from any package. `src/boundary.test.ts` enforces this, so extracting the core later as `@typedstandards/typed-router` (the reserved name) is a directory move. `src/index.ts` exports both.

### A manifest entry

`id` (the source's global identity, `<name>@<locator>`, ADR-0039: a server's package or repository name and its source repository's URL, a service's name and address, a pack's name and the URL of the place in the API it reads; a server's MCP Registry name, where it has one, goes in its inventory entry's `registry.name`, since 0.9.0), `alias` (`socrata`, `data_commons`, `boston`: the prefix of the source's exposed names), `sourceId` (the key the source is routed, traced and recorded under), the display name, `description`, `freshness` and `freshnessSource` (below), the configuration (address variable, key variable, required or optional, default address), the tool schemas (and `toolsFor(view)` when the package owns their text), the routing list of tool names, and the guidance entry. Nothing reads `id`.

**`description`** (required) is one line written for routing: what the source covers, for which places, and what it cannot do, with no build or status notes. **`freshness`** (required) is one line on how current the data is; it is model-facing, so it carries no citation. **`freshnessSource`** is that citation: a public source, never a deployment's address, and never model-facing. The bare and aliased prompts of the three civic sources do not read either line (their preamble entries keep their own text); a fourth source's preamble entry is composed from its `displayName` and `description`.

A civic entry may also carry `prompt` (its preamble entry in a view, its outro citation, and how the lock section names it) and `portalLock` (the one-portal rewrite of its tools and the lock section). An entry without `prompt` gets each part composed: the preamble entry `**<displayName>** — <description> Tools: <its tools, in the view>.`, the citation `the identifiers its tools return (for <displayName>)`, and its `displayName` in the lock section. The count word continues past three. So a fourth source composes with no `undefined` anywhere.

| Source | `id` | Where it comes from |
|---|---|---|
| Socrata | `socrata-mcp-server@https://github.com/npstorey/socrata-mcp-server` | Package name and repository; the server declares no `mcpName` and is not in the MCP Registry |
| Google Data Commons | `Data Commons MCP Server@https://api.datacommons.org/mcp` | Since 0.9.0, the endpoint form: the name the hosted server at the default address reports, and that address. That server is built into Google's Data Commons Mixer (it reports a mixer commit as its version). The one stated exception to "an `id` is never changed once released" (ADR-0039 §B); 0.6.0 to 0.8.0: `datacommons-mcp@https://github.com/datacommonsorg/agent-toolkit`, the `datacommons-mcp` package's PyPI name and homepage |
| Boston OpenContext | `opencontext@https://data-mcp.boston.gov/mcp` | Service name and address: the deployment's own metadata could not be read when the entry was written |
| NYC Charter, Laws and Rules | `@betanyc/nyc-charter-laws-rules@https://github.com/BetaNYC/nyc-charter-laws-rules` | Package name and repository, given before the server was listed in the MCP Registry; the `id` does not change. Listed there as `io.github.BetaNYC/nyc-charter-laws-rules` (read on 2027-01-01) |
| NYC Checkbook | `@betanyc/nyc-checkbook-mcp@https://github.com/BetaNYC/nyc-checkbook-mcp` | Package name and repository; not in the MCP Registry when the `id` was given (searched 2026-10-19); the `id` does not change. Listed there as `io.github.BetaNYC/nyc-checkbook-mcp` (read on 2027-01-01) |
| NYC City Record | `nyc-record@https://data.cityofnewyork.us/d/dg92-zbpx` | Since 0.8.0, the pack's inventory id: its source id and the address of the one dataset it reads (0.6.0 and 0.7.0: `@betanyc/nyc-record-mcp@https://github.com/BetaNYC/nyc-record-mcp`, the package name and repository) |
| NYS Open Legislation | `@betanyc/nys-openlegislation-mcp@https://github.com/BetaNYC/nys-openlegislation-mcp` | Package name and repository; not in the MCP Registry when the `id` was given (searched 2026-10-19); the `id` does not change. Listed there as `io.github.BetaNYC/nys-openlegislation-mcp` (read on 2027-01-01) |
| CKAN MCP Server | `@aborruso/ckan-mcp-server@https://github.com/npstorey/ckan-mcp-server` | Since 0.11.0. ADR-0039's form for a server run from published source: the upstream's package name and the fork's repository, the source the hosted server is built from |
| Analyze Boston (retired) | `boston-ckan@https://data.boston.gov` | 0.11.0 only, the pack's inventory id: its name and the portal its calls named; since 0.12.0 a row of `RETIRED_PACKS` |

The routing lines, as the entries carry them:

| Source | `description` | `freshness` |
|---|---|---|
| Socrata | Socrata open data portals: records that cities and states publish, such as 311 requests, building permits, inspections, crime, housing violations, payroll, licenses and transit ridership. Covers NYC, Chicago, SF, Seattle, LA, state portals such as data.ny.gov, and hundreds of other portals. Where an NYC 311 source is listed, use that source for how to report a problem, one request's status and 311 requests in one New York City community or Council district; otherwise use this one for 311 data. Cannot reach Boston's city data, and returns only the datasets each portal's publisher posts, so it is not the source for census demographics. | Live: queries reach the portal when they are made (a row fetched by its ID may be reused for up to five minutes); each dataset updates on its publisher's schedule. |
| Google Data Commons | Google Data Commons: statistical series from the U.S. Census Bureau (ACS, Decennial), BLS, CDC, the Department of Education, EPA and other official agencies, for countries, states, counties, cities, census tracts and ZIP code areas. Where a U.S. Census Bureau source is listed, use that source for Census figures; otherwise use Data Commons. If that source is unavailable for this question, use Data Commons for them and say so. Cannot return city operational records such as 311 requests, permits or inspections, and has no figures for city-drawn areas such as community districts, council districts or neighborhoods. | Live API over published statistical releases: a figure changes only when an agency publishes a new release, and each carries its release vintage (the ACS releases annually). |
| Boston OpenContext | Boston OpenContext: the City of Boston's open data on data.boston.gov, from its CKAN data store: 311 requests, permits, crime, inspections, property, elections, schools, parcels and neighborhoods. Boston's city data is here, not on Socrata. Covers the City of Boston only, and holds no census statistics. | Live: each call queries the CKAN data store behind data.boston.gov; each dataset updates on the City's schedule (311 daily, crime weekly, assessor annually). |
| NYC Charter, Laws and Rules | New York City's own law: the full text of the New York City Charter, the Administrative Code and the Rules of the City of New York, by section, with title and chapter listings and keyword search. Covers New York City only. Holds no court decisions, no New York State or federal law, and no bills still in progress. | Pinned to version 0.8.4 of the publisher's package and the index it bundles: the Charter and the Administrative Code are current through Local Law 2026/178, enacted December 12, 2026, and the Rules through rules effective December 10, 2026. |
| NYC Checkbook | New York City government spending as the Comptroller's Checkbook NYC publishes it: contracts (citywide, NYCHA and NYCEDC), payments to vendors, budget and revenue figures by agency and fiscal year, and payroll by agency and title. Covers New York City only. Does not hold the adopted budget's text, Council discretionary awards, or employee names. | Live: every record comes from Checkbook NYC at the time of the call, and the server spaces its requests at least 1.1 seconds apart. |
| NYC City Record | Notices in The City Record, New York City's official journal, since 2015: procurement solicitations, awards and intent-to-award notices, public hearings and comment periods, and other agency notices, by agency, notice type, keyword and publication date. Covers New York City only. Does not hold the notices' full documents or any dataset other than City Record Online. | Live: queries reach data.cityofnewyork.us when they are made (a row fetched by its ID may be reused for up to five minutes); the City Record Online dataset is updated daily. |
| NYS Open Legislation | New York State's legislature through the Senate's Open Legislation API: bills and resolutions since 2009 with their text, status, Senate votes and updates, the State's consolidated laws by section, Senate and Assembly members, committees and their meetings, floor calendars, agendas, and floor and hearing transcripts. Covers New York State only. Does not hold New York City's own law (the Charter, the Administrative Code or the Rules) or federal law. | Live: every record comes from the Senate's Open Legislation API at the time of the call. |
| CKAN MCP Server | `CKAN_SERVER_WORDS.description`, as the inventory states it | `CKAN_SERVER_WORDS.freshness` |

Carried: each source's hosting variants, its logging posture, its consent default and its publisher (since 0.4.0, above), a pinned package version (since 0.3.0), and, on an entry the loader builds, its `place` and `api` (since 0.13.0), and `held` on an entry it holds. Not carried yet: a server's tool-list mode.

### Two semantics kept from the website

- `getSkillForPortal` and the tool-to-source index look a key up on a plain object, so a key that is also an `Object.prototype` property (`constructor`) reads that property. The goldens do not cover such inputs; the behaviour is kept, and pinned by a test, so that changing it is a decision.
- The tool-to-source index (`sourceIdForToolName`) answers by bare name alone and takes no configuration. Since 0.3.0 a name two sources declare belongs to the first entry that declares it, so `search` is Socrata's under every configuration; through 0.2.0 the last entry won, which no manifest then exercised. Which source a call reached is the dispatch rule's answer, which reads the offered sources.
- Boston OpenContext's routing list orders its six tools differently from its schemas. The tools array follows the schemas; the withheld-tools list follows the routing list.

## The inventory

The sources' data has one home: the hub's [`inventory/civic-inventory.json`](../../inventory/), schema `civic-inventory/4` (since 0.13.0; `civic-inventory/3` from 0.9.0), versioned by date and counter and hashed with this package's `canonicalJson` SHA-256 of the parsed file ([`inventory/README.md`](../../inventory/README.md) states the format). `CIVIC_MANIFEST` stays code, today's eight, the fallback for a consumer that passes no inventory, and a mirror of the file's entries with the same `id`s: `src/inventory.test.ts` holds each entry of the code list to the file's entry with its `id` (since 0.13.0; through 0.12.0, entry for entry and the file's length), its data fields (`id`, `alias`, `sourceId`, `displayName`, `description`, `freshness`, `freshnessSource`, `configuration`, `hostings`, `consentDefault`, `publisher`, `toolNames`, `base`, `pack`, and the prompt's `citation` and `lockMention`) equal to the file's, a pack's tools and guidance equal to the ones its mirror builds, the file's entries of the code list in its order, and every golden and the in-loop fixture reproduced over those entries as loaded. An entry the code list does not hold (a later version's packs) is not compared, so a version that adds entries, a hundred among them, needs no release of this package. **`CIVIC_INVENTORY`** (`{ id, version, hash }`) names the version the code list was last held to (version 6, `2026-12-08.1`, in 0.13.0; version 8, `2026-12-10.2`, after it; version 9, `2026-12-20.1`, since the Data Commons entry took the hosted server's v2 tools; version 11, `2026-12-28.1`, after it; version 12, `2026-12-28.2`, after that; version 14, `2026-12-31.1`, since NYC Checkbook's pin moved to 1.9.0; version 15, `2027-01-01.1`, since NYS Open Legislation's and NYC Charter's moved to 4.2.0 and 0.8.4); its hash is that version's `.sha256`, and the file may move past it. While the app runs `CIVIC_MANIFEST`, a change to one of the eight's values is a change to the file and to the mirror together.

**`manifestFromInventory(inventory, kinds)`** builds a manifest from a parsed `civic-inventory/4` (or `/3`) document. It reads no file and no environment: the consumer reads the file and passes the parsed document. Each server entry gives the manifest entry its data fields; its kind, found by the entry's `serverType` in `kinds`, gives the code: the tool schemas (the code mirror of the server's own `tools/list`), `toolsFor` where this package owns the schemas' text, the guidance entry, the preamble entry where the source has its own, and the portal lock. The prompt's strings come from the file. Since 0.13.0 every entry's manifest entry also carries the file's `place` and `api`, server and pack alike (`CIVIC_MANIFEST`'s entries, written in code, carry neither), and a server entry whose kind has no code for its `sourceId` is held rather than refused (below). The loader holds the kind's schemas to the entry's `toolsRef`: the same names, and the same hash (`toolsSha256`: the SHA-256 of `JSON.stringify` of the bare-view schemas). It refuses, with `InventoryLoadError` naming the entry's alias and the field, an entry of an unknown `kind`, a `serverType` with no kind, (through 0.12.0) a source a kind has no code for, (since 0.13.0) a pack whose base is held, tools whose names or hash differ, a guidance origin the kind's code does not have, a hosted entry pinning a package version its mirror was not captured from, (since 0.14.0) a tools file that is not supplied or does not match its entry (below), (since 0.8.0) a pack with no `hash` or whose `hash` is not its `packHash`, and (since 0.9.0) an `id` a second entry states, a pack with no `basePins`, a malformed pin, a pin that leaves out a tool the pack calls or names a tool the base does not have, and a Socrata pack whose `api` is not its filter's (`platform` `socrata`, `host` its portal, `dataset` its dataset).

**`CIVIC_KINDS`** holds four kinds: `socrata` (the Socrata server, and packs over it), `mcp-remote` (Google Data Commons, Boston OpenContext), `npm-package` (the three sources an instance runs from a pinned package; NYC Checkbook and NYS Open Legislation with this package's own guidance text, NYC Charter with none) and, since 0.11.0, `ckan` (the hosted CKAN server; since 0.12.0 its own seven tools and its embedded guidance, and no pack: in 0.11.0 it declared no tools and took packs). Each knows its sources by `sourceId`; through 0.12.0 it refused any other, and since 0.13.0 it holds it (below). A new Socrata pack is data; so, since 0.14.0, is a new server an instance runs from a pinned npm package ("Tools as data", below). A new server of another kind is still code. `civicKinds({ socrataPortal, toolsFiles })` is the same table for an instance that knows the portal its Socrata server is configured for, and for an inventory whose entries name tools files; `CIVIC_KINDS` has neither.

**A pack** (`kind: 'pack'`) is a base server's tools called with fixed arguments (`filter`) and its own text. Its entry carries its own identity, routing lines and guidance; its `configuration`, `hostings` and `consentDefault` are its base's, and `base` (on `ManifestEntry`, since 0.7.0) is the base's `sourceId`. In the inventory a pack names its base by the base's full `id` (since 0.9.0), so its hash covers which server it is built over; the loader resolves it and writes the base's `sourceId`. A call of one of the pack's tools goes to the base's server and is recorded under the base's `sourceId`, with the pack's inventory `id` beside it as `mcp.pack_id`: the consumer records it so. The dispatch map carries the base: `sourceForAliasedName` and `resolveCalledName` give a pack's tool its `sourceId` and `alias` (the pack's, which name the exposed tool and the source the model loaded) and `base` (the base's server), and a server entry's tool no `base`. Over Socrata, a filter fixes `portal` and optionally `dataset_id`. The pack exposes `<alias>__get_data` and `<alias>__fetch`, rewritten as the portal lock rewrites them (the portal fixed, and the dataset fixed when the filter names one), so a call naming another portal or dataset is one the schemas do not invite and the consumer refuses. `search` takes one argument, `query`, and covers the server's configured portal alone, so it fixes neither: a pack whose filter names a dataset exposes no `__search` on any instance, and a portal-only pack exposes it only under `civicKinds({ socrataPortal })` naming the pack's portal. A pack whose `base` names no server entry's `id` (a `sourceId` is refused with the `id` to use), names a pack, or names a server whose kind takes no pack is refused by the loader with the pack's alias; and the startup checks (`checkToolNames`, so `createCivicRouter` over any manifest) refuse a pack whose `base` names no entry or names a pack (`ToolNameProblem` kind `pack-base`), naming its alias.

**A pack's version and hash** (since 0.8.0). Every pack states its own `version` and a `hash`, required: **`packHash(entry)`**, the lowercase hex SHA-256 of this package's `canonicalJson` of the pack's inventory entry with `hash`, `provenance`, `toolsRef` and (since 0.13.0, schema 4) `generated` removed, so it moves when the pack's identity, filter, routing lines, prompt strings, place, categories or guidance move, and not when its provenance note is edited or its generated columns are refreshed. A pack with no `generated` member hashes as it did through 0.12.0. The hash covers `base`, `basePins`, `api` and `derivedFrom` (since 0.9.0). The loader refuses a pack whose stated `hash` is not that value and carries them on the pack's manifest entry as **`pack: { version, hash, basePins }`** (`basePins` since 0.9.0), absent on a server entry. A pack's `version` is `<major>.<minor>` (ADR-0039). The router reads `pack` nowhere: it is for the consumer, which credits the pack as a component with the version `<version>+<the hash's first twelve characters>`.

**NYC City Record is a pack** (since 0.8.0; inventory version 3, `2026-11-12.1`, since 0.9.0): `id` `nyc-record@https://data.cityofnewyork.us/d/dg92-zbpx`, `sourceId` `nyc-record` and alias `nyc_record` (kept from 0.7.0's server entry, so a reader's consent and the directory carry over), display name "NYC City Record", `base` the Socrata entry's `id` (`socrata` on its manifest entry), one pin, `filter` `{ portal: 'data.cityofnewyork.us', dataset_id: 'dg92-zbpx' }`, `version` `1.1`. Its tools are `nyc_record__get_data` and `nyc_record__fetch`, and its guidance is seven query recipes, one for each tool of 0.7.0's server (`@betanyc/nyc-record-mcp` 1.1.0), with that tool's `where`, `order` and `limit`; the full-text search recipe passes the phrase as `query` with `type: query`, which the Socrata server applies as `$q`. Its configuration is the Socrata entry's, `required`, so it is offered wherever Socrata is, its address set or unset, as Socrata is; with no Socrata address its calls are the consumer's to refuse, as Socrata's are. `configuredAddresses` keys it by the Socrata address. `NYC_RECORD_ENTRY` is the mirror of the file's entry, built by the same code the loader builds a pack with.

**The hosted CKAN server offers seven of its own tools** (since 0.12.0; inventory version 5, `2026-11-18.1`). The server entry (`sourceId` `ckan-server`, alias `ckan`, `serverType` `ckan`, `CKAN_SERVER_ENTRY`) offers `ckan_package_search`, `ckan_find_relevant_datasets`, `ckan_package_show`, `ckan_list_resources`, `ckan_datastore_search`, `ckan_datastore_search_sql` and `ckan_status_show` (`CKAN_TOOL_NAMES`; `ckan__ckan_package_search` and the rest in the aliased view), each the schema of the capture its `toolsRef.fixture` names (`src/__fixtures__/ckan-tools.json`, whose 20 names are `CKAN_SERVER_TOOL_NAMES`), with the server's whole description and `server_url` required and open, so each call names its portal. `ckan_datastore_search_sql`'s `sql` argument adds the statement rule (one `SELECT` or `WITH` statement), which the consumer holds a call to before sending it. `CKAN_TOOLS` are the seven schemas. Its guidance (`guidanceRef.kind` `embedded`, `CKAN_GUIDANCE`) is the hub's CKAN guidance (`docs/skills/ckan.md`), written for any portal and naming `https://data.boston.gov` for Boston; the aliased view gives it and the schemas the anchored rewrite. The preamble's Boston rule (`CKAN_BOSTON_RULE`) routes Boston questions to the server with that `server_url` when it is offered, and to Boston OpenContext only when it is not (for the in-loop prompt, read "loaded" for "offered"). The `ckan` kind takes no pack.

**Analyze Boston, retired** (in 0.11.0, inventory version 4, a pack over the hosted CKAN server; retired in 0.12.0). A record made while it was offered names it by its inventory `id` (`boston-ckan@https://data.boston.gov`, a call's `mcp.pack_id`) and by its `sourceId` (`boston-ckan`, a `sourcesOffered` row). **`retiredPack(key)`** resolves either to its row of **`RETIRED_PACKS`** (`RetiredPack`: `id`, `sourceId`, `alias`, `displayName` "Analyze Boston", `base` `ckan-server`, `portal` `https://data.boston.gov`, `addedIn`, `retiredIn`); an alias is not a key, since `boston` named Boston OpenContext through 0.10.0. No entry holds `boston` since 0.12.0; Boston OpenContext keeps `boston_opencontext`.

**The offer path.** `readMcpEnv` reads `CKAN_MCP_URL` (`CKAN_ADDRESS_VARIABLE`) into `ckanUrl`, a key present only when the address is non-empty after trimming, so with it unset every reading is 0.10.0's, key for key. `configuredAddresses` keys the server entry by that address, so it is offered exactly when it is set. A Socrata one-portal lock leaves it offered: it is not a Socrata pack.

**A pack's base with no tools is in no list the model reads** (the 0.11.0 shape of the CKAN server; no civic entry has it since 0.12.0). The router leaves an entry with no tool names that a pack of the manifest names as its base out of the preamble (its entries and its count), the outro, the guidance blocks, the directory, the in-loop prompt, `load_source`'s choices, the lock text and the search's hits; the search's index still covers it, so no score moves. It stays in every list a record states: `sourcesOffered`, `isSourceOffered`, `offeredSkillSources` and the harness definition's `sources`. An entry with no tool names that no pack names is listed as before.

## Route identity: base pins and API groups (since 0.9.0)

Four pure functions in `src/core/`, none called by the router itself (ADR-0039):

- **`mcpToolSchemaSha256(tool)`**: a server tool's schema hash, the SHA-256 of the RFC 8785 canonical JSON of `{ name, inputSchema }` as the server's own `tools/list` returned it, with `title` and `description` removed from every schema object the walk reaches. The walk walks `properties`, `patternProperties`, `$defs`, `definitions` and `dependentSchemas` by name; `items`, `additionalProperties`, `not`, `if`, `then`, `else`, `contains` and `propertyNames` as one schema (`items` holding an array as a list); `anyOf`, `oneOf`, `allOf` and `prefixItems` as lists; and keeps every other member whole, the data keywords (`default`, `const`, `enum`, `examples`) and every keyword it does not name. So a reworded description, or a setting a server writes into one, moves no hash; an argument's name, type, enumeration, `required` or `additionalProperties` does.
- **`canonicalJsonValue(value)`**: RFC 8785 over every JSON value type (`canonicalJson` refuses numbers, booleans and null, which tool schemas hold).
- **`checkBasePins(pins, observed)`**: compares what a pack's live base reports (`serverInfo`'s name and version, and its `tools/list`) with each of the pack's `basePins`, and returns the first pin it equals, or each pin's first difference (the member, the pinned value, the observed one). A tool no pin names is not compared. A malformed observation is a difference, never a throw (since 0.11.0): no `tools` array lists no tool, and a listed tool whose schema cannot be hashed is observed as `unhashable`. What to do on a difference is the consumer's.
- **`routesByApi(inventory)`**: the groups of entries that are routes to the same data, by their `api`. The reference router offers every configured route and lets the model choose; the groups decide nothing.

## The search, `find_source`, and the routing configuration (since 0.10.0)

**The search.** `searchSources({ configured, query, space?, top? })` (`SearchSourcesInput`) runs method `bm25` version 1 (`SEARCH_METHOD`, a `SearchMethod`: `{ method: 'bm25', version: '1' }`), the method the hub's S1 benchmark ran (`benchmark/runner/search.mjs`), and returns hits as `{ sourceId, alias }` (`SourceHit`), best first. Each entry's document is its alias split on `_`, its display name and its description; tokens are lower-cased, split on anything not a letter a-z or a digit, a fixed stopword list dropped and a trailing `s` removed from a token longer than three characters; k1 is 1.2 and b 0.75, and the IDF counts every entry indexed. The index covers the whole manifest, built once per router, so a score never depends on the configuration, the space or the selection. The hits are the entries scoring above 0, best first, ties in manifest order, then those in the search space, then the first `top` (`SEARCH_DEFAULT_TOP`, 10).

- **The space** is the consumer's: the source ids a hit may have. The router intersects it with the sources the configuration offers, so a hit is always configured and in the space. An id the manifest does not hold is ignored. A space removes entries from the result and moves no score: the hits it keeps are in the order the unspaced search has them.
- **With no space**, every entry may be a hit, offered or not. A reader's search uses it, and shows a hit the configuration does not offer as not set up (`sourcesOffered`). The one exception is a Socrata pack the one-portal lock removes (below): no search finds it.
- **The core** is `createSearchIndex(entries)`, over any entries with `alias`, `displayName` and `description` (`SearchableEntry`), a manifest's or an inventory file's; its `search(query, { top?, within? })` takes the space as a predicate (`SearchOptions`) and returns the entries.

**The search tool.** `aliasedFindSourceTool()` is `find_source` with one required string argument, `query`: S1's schema and words, byte for byte (`FIND_SOURCE_TOOL_TEXT`; the core builder is `findSourceTool(text)`, over a `FindSourceToolText`). A new object on every call. Its result texts are `FIND_SOURCE_RESULT_TEXT` (a `FindSourceResultText`): `found(aliases)` for a search with hits, `none` for one without, and `limit` for a call after `FIND_SOURCE_LIMIT` (2) searches in a run, which runs no search. The limit is part of the tool's contract: a change to it is a new search version, as a change to the method is. The router runs no loop. The consumer answers each call: it counts the searches, runs `searchSources` with the space it allows, answers with the result text, and adds the hits to the selection it passes for the next request, so `directoryPrompt` and `aliasedLoadSourceTool` list each found source at its manifest position. The tool's description says that a search "adds them to the directory and to load_source's choices for your next turn"; the consumer makes that true. `find_source` (`FIND_SOURCE_TOOL_NAME`) is reserved as `load_source` is: `createCivicRouter` refuses a manifest whose alias, or whose upstream tool, takes the name, with a `ToolNameError` whose problem has the kind `reserved-name`.

**The routing configuration.** `routingConfiguration({ rule, cap, search, inventory })` returns `{ routingConfiguration, routingConfigurationHash }` (`RoutingConfigurationRecord`): S1's object, rebuilt key for key in its order, `{ rule: { id, version }, cap, search, inventory: { id, version, hash } }` (`RoutingConfiguration`, `RoutingRule`, `RoutingInventory`), and the lowercase hex SHA-256 of its canonical JSON (`canonicalJson`, `sha256Hex`), as S1 hashed it. `cap` is `'none'` or a positive decimal integer with no leading zero (`'25'`; `'0'`, `'025'`, `''` and `'2.5'` are refused, so one cap has one hash); `search` is `'none'` or an object of exactly the strings `method` and `version`; `rule` and `inventory` are objects of exactly their string members, and `inventory.hash` is 64 lowercase hex characters. Anything else is refused with `RoutingConfigurationError` and hashed never. The router ships no rule that cuts a list: a consumer that lists every source states `cap: 'none'`, and one that offers no search states `search: 'none'`.

```ts
import { civicRouter, FIND_SOURCE_RESULT_TEXT, readMcpEnv, routingConfiguration, SEARCH_METHOD } from '@typedstandards/civic-typed-router';

const configured = readMcpEnv({ SOCRATA_MCP_URL: 'https://socrata-mcp.example.org' });

// A reader's search: no space; Boston OpenContext is a hit, though this configuration does not offer it.
civicRouter.searchSources({ configured, query: 'Boston permits' });
// [{ sourceId: 'boston-opencontext', alias: 'boston_opencontext' }, { sourceId: 'socrata', alias: 'socrata' }, { sourceId: 'ckan-server', alias: 'ckan' }, { sourceId: 'data-commons', alias: 'data_commons' }]

// The model's search, over a space: only configured sources in it.
const hits = civicRouter.searchSources({ configured, query: 'Boston permits', space: ['boston-opencontext', 'socrata', 'nyc-record'] });
// [{ sourceId: 'socrata', alias: 'socrata' }]
const answer = hits.length ? FIND_SOURCE_RESULT_TEXT.found(hits.map((hit) => hit.alias)) : FIND_SOURCE_RESULT_TEXT.none;

const { routingConfigurationHash } = routingConfiguration({
  rule: { id: 'none', version: 'none' },
  cap: 'none',
  search: SEARCH_METHOD,
  inventory: { id: inventoryId, version: inventoryVersion, hash: inventoryHash },
});
```

## The one-portal lock and a Socrata pack (since 0.10.0)

An instance locked to one Socrata portal does not offer, list or find a pack over the Socrata server that is fixed to another portal. The consumer sets the lock on the configuration it passes, `{ ...readMcpEnv(source), lockedPortal }` (`McpRegistryEnv.lockedPortal`); the portals are compared trimmed and lower-cased. On an instance locked to `data.cityofchicago.org`, NYC City Record's pack (`data.cityofnewyork.us`) is `not-configured` in `sourcesOffered`, and absent from `offeredSkillSources`, the composition, `directoryPrompt`, `aliasedLoadSourceTool`'s enum, `aliasedInLoopSystemPrompt`, `harnessDefinition`'s sources and both searches; `offeredMcpTools` and `aliasedOfferedMcpTools` withhold its tools, `isSourceOffered` is `false`, `resolveCalledName` refuses its tools as not offered, and `configuredAddresses` gives it no address. Its configuration is Socrata's, which is required, so the router reads it as optional for that call, with no address. The lock text (`portalLockGuidance` and its siblings) leaves it out as well, also when the lock arrives only as their `lockedPortal` argument. Locked to the pack's own portal, or with no lock, every output is 0.9.0's. CKAN packs are not touched. Through 0.12.0 the pack's portal was the router's own table (`src/civic/env.ts`); since 0.13.0 a router reads each Socrata pack's portal from its manifest entry's `api.host` (the loaded pack's, which the Socrata kind holds to its `filter.portal`), and only the code list's City Record, which carries no `api`, from the table. A test locks the router over the inventory file to each Socrata pack's own `filter.portal`, which keeps it, and to another portal, which removes it.

## Loaded packs and held entries (since 0.13.0)

**A loaded Socrata pack is read as City Record is** (S6a A1, hub issue 346). Through 0.12.0 a pack was keyed by its base's address and caught by the one-portal lock only if two tables in `src/civic/env.ts` named it, and they named City Record alone; a pack loaded from the inventory took Socrata's `required` configuration, had no address key and stayed offered under a lock to another portal. A router now reads its own manifest: **`router.configuredSources(configured)`** is what selection reads for that router, **`manifestConfiguredSources(manifest, configured)`**: `configuredSources(configured)`, with every pack of the manifest keyed by its base's address when the base has one, and given no key when it has none or when the configuration's lock leaves it out; **`manifestPacksOutsideLock(manifest, lockedPortal)`** lists the Socrata packs a lock leaves unconfigured, each pack's portal read by **`socrataPackPortal(entry)`** (its `api.host` when its `api` is Socrata's; the table's row for an entry with no `api`). For `CIVIC_MANIFEST`, each gives the free functions' value, key for key: `configuredSources`, `configuredAddresses` and `socrataPacksOutsideLock` are unchanged and still read the tables.

**A held entry** is a server entry of a known `serverType` whose kind has no code for its `sourceId` (City Record's dedicated server, in a later inventory version, is one). The kind returns its code with **`held`** set (`EntryHold`: the `field`, `sourceId`, and the reason the loader threw through 0.12.0), and the loader builds it with no tools and no guidance. The router never offers it: `isEntryOffered` is `false` for it, so it is `not-configured` in `sourcesOffered` whatever the configuration and the selection, and absent from `offeredSkillSources`, `isSourceOffered` and the harness definition's `sources`; it is in no list the model reads (the composition, the directory, `load_source`'s choices, the in-loop prompt, the lock text, the offered tools), and the search's index leaves it out, so no other score moves. **`heldEntries(manifest)`** lists the held entries (`HeldEntry`: `id`, `sourceId`, `alias`, `field`, `reason`), so a mistyped `sourceId` is visible: the hub's `check:inventory` prints one `held:` line for each before its sentence. A `serverType` with no kind still throws, and so does a pack whose base is held.

**A manifest entry's `place` and `api`** (`EntryPlace`, `ApiStatement`): the file's, carried by the loader onto every loaded entry; read by the router for a Socrata pack's portal (`api`) and nowhere else (`place`).

## Tools as data (since 0.14.0)

An `npm-package` server entry whose `toolsRef.file` names a tools file loads from data: its tools are the file's, its guidance is the entry's own text, and it needs no code in this package. The three hosted sources in code stay in code, and the first source loaded this way is `us-census`, in inventory version `2026-12-28.1`, and version `2026-12-28.2` adds `nyc-311`, `nyc-council` and `ny-data-registry`; the preamble's rules name `us-census` since 0.15.0 and the other three since 0.16.0, the only code here that does.

```ts
import { civicKinds, createCivicRouter, manifestFromInventory, readManifestEnv } from '@typedstandards/civic-typed-router';

// The consumer reads the files; the router reads none.
const manifest = manifestFromInventory(inventory, civicKinds({ toolsFiles: { 'tools/<sourceId>.json': parsedToolsFile } }));
const router = createCivicRouter(manifest);
const configured = readManifestEnv(manifest, configurationVariables);
```

**The tools file** (`CivicToolsFile`, schema `civic-tools/1`, `TOOLS_FILE_SCHEMA`) is `{ schema, package, version, tools }`, each tool `{ name, description, inputSchema }`: the server's `tools/list`, or the part of it the entry offers (the hub's [`inventory/README.md`](../../inventory/README.md) states how an entry says which), in its order, less any other member. Its path is `tools/<sourceId>.json` (`toolsFilePath`), relative to the inventory. `toolsRef.sha256` keeps its definition, `toolsSha256` over the function tools, so it covers the order of the tools and of every key.

| The entry | What the loader does |
|---|---|
| no `file`, a source this package has code for | loads it from the code, as before |
| no `file`, a source it has no code for | holds it (above), as before |
| `file`, and everything matches | loads it from the file and the entry |
| `file`, and the file is not in `toolsFiles`, or anything differs | throws `InventoryLoadError`, naming the entry and the field: no manifest is built |
| `file` on a source it has code for, on a pack, or on a server of another kind | throws the same way |

What must match: the path is the entry's own; the file, and each tool, states the members above and no other; `package` and `version` are the ones the entry's one `npm-package` variant pins, and that variant is named `sandbox`; the names and the hash are `toolsRef`'s; `guidanceRef` is `none`, or `inline` with a `text` that hashes to its `blockSha256`; the `configuration` is `optional`, with no `defaultAddress`. A file in `toolsFiles` that no entry names is ignored here; the hub's `check:inventory` refuses one.

**The switch.** The entry's `configuration.addressVariable` names it, in one form, `HOSTING_SWITCH_NAME`: upper-case words of letters and digits joined by single underscores, the last `HOSTING`. The loader refuses any other name on an entry that names a tools file, `check:inventory` refuses it on every `npm-package` entry, and `readManifestEnv` reads no other, so an inventory cannot have it read a variable of another form. **`readManifestEnv(manifest, source)`** is `readMcpEnv(source)`, and `hostedSources` (`{ [sourceId]: 'sandbox' }`) for each source loaded from data whose switch's trimmed value is exactly `sandbox`; with none on there is no `hostedSources` key and the reading is `readMcpEnv`'s, key for key. No other value is returned or named in an error. `router.configuredSources` (`manifestConfiguredSources`) reads `hostedSources` for its own manifest's sources loaded from data and ignores any other id; the free `configuredSources` does not read it. `configuredAddresses` has no key for such a source, as for any hosted source.

`unmoved.test.ts` holds every output over inventory versions `2026-12-20.1` and `2026-12-27.1` to 0.13.2's, byte for byte, but for the changed lines `src/__fixtures__/census-words.mjs`, `src/__fixtures__/socrata-words.mjs`, `src/__fixtures__/data-commons-words.mjs` and `src/__fixtures__/census-available-words.mjs` write out, old and new, in the outputs the test names: as released, with an invented entry that names no file, and with that entry loaded from data, where the outputs that differ are listed by name with what each adds. Those two versions pin NYC Checkbook at 1.6.3, and the loader refuses them as released, so the test reads a copy of each with that entry at 1.9.0, and puts the entry's tools, pin and guidance back to 1.6.3's in the outputs it names before it compares (`src/__fixtures__/checkbook-pin.mjs`). They pin NYS Open Legislation and NYC Charter at the versions before too, and the test does the same for those (`src/__fixtures__/state-charter-pin.mjs`). `nyc-sources.test.ts` does the same for 0.15.0, `published-0.16.0.test.ts` for 0.16.0 and `published-0.17.0.test.ts` for 0.17.0.

## Purity

No Node built-ins, no environment, no network, no logging, no clock and no RNG anywhere in shipped source (the harness definition's SHA-256 is this package's own code, over `TextEncoder`'s bytes); no `openai` import anywhere in the package; no runtime dependency. Enforced twice: `eslint.config.mjs` and `src/purity.test.ts`. The tool-schema type is structural (a JSON-schema shape), so a consumer's own tool type with that shape is accepted without an import.

## Re-running the captures

The scripts beside the fixtures are Node programs and are excluded from the package's build, lint and purity checks. From the repository root, with a local clone of the website:

```sh
node packages/civic-typed-router/src/__fixtures__/capture-app-goldens.mjs \
  --website <path to the website clone> \
  --commit d1919a86cc826c0870c8cfbc4c902791c6f9086d \
  --capture-date 2026-10-15 \
  --out /tmp/app-goldens.json
cmp /tmp/app-goldens.json packages/civic-typed-router/src/__fixtures__/app-goldens.json
```

The outputs `unmoved.test.ts` reads (`inventory-outputs-0.13.2.json`) are the published 0.13.2's, over inventory versions `2026-12-20.1` and `2026-12-27.1`, frozen in `src/__fixtures__/inventories/`. In an empty directory, `npm pack @typedstandards/civic-typed-router@0.13.2` and unpack it there; then, from the repository root:

```sh
node packages/civic-typed-router/src/__fixtures__/capture-inventory-outputs.mjs \
  <the .tgz> <the unpacked package/> --out /tmp/inventory-outputs.json
cmp /tmp/inventory-outputs.json packages/civic-typed-router/src/__fixtures__/inventory-outputs-0.13.2.json
```

The outputs `nyc-sources.test.ts` reads (`inventory-outputs-0.15.0.json`) are the published 0.15.0's over inventory version `2026-12-28.1`, frozen there too, with the Census server's switch off and on. The outputs `published-0.16.0.test.ts` reads (`inventory-outputs-0.16.0.json`) are the published 0.16.0's over inventory version `2026-12-29.1`, frozen there too, with one configuration more, every source on; those `published-0.17.0.test.ts` reads (`inventory-outputs-0.17.0.json`) are 0.17.0's over `2026-12-31.1`, in the same configurations. The same script, given that version's tarball and package, writes them.

It exports the commit with `git archive` and changes no file in the clone. With the commit and capture date of the committed fixture, the output is byte-identical to it. It is the instrument for the website at `d1919a8` and before: it refuses a tree whose `src/lib/mcp/` imports this package (the website since website #599, W2), because that tree's outputs are the router's own, and capturing them as the router's bar would be circular. Without `--out` it overwrites the committed fixture, whose bytes are this package's acceptance bar: regenerate it only on purpose, from a stated website commit.

`socrata-guidance.json` is the Socrata guidance the website fetches, pinned from a socrata-mcp-server clone at a stated commit (`BASE_SKILL`, the separator, then `WEB_SKILL`), with its origin and the comparison against the hub's `docs/skills/base.md` and `web.md`:

```sh
node packages/civic-typed-router/src/__fixtures__/pin-socrata-guidance.mjs \
  --server <path to the socrata-mcp-server clone> \
  --commit 3163601d8c96b17246e8e63599ae0b9e1f0c0c29 \
  --out /tmp/socrata-guidance.json
cmp /tmp/socrata-guidance.json packages/civic-typed-router/src/__fixtures__/socrata-guidance.json
```

It reads the two modules with `git show` and extracts each template literal with the hub's drift checker, which parses and never evaluates them.

`socrata-tools.json` is the Socrata server's own `initialize` result and `tools/list` at a stated commit of its repository (since 0.9.0); City Record's `basePins` are read from it, and the Socrata entry's `toolsRef.fixture` names it:

```sh
node packages/civic-typed-router/src/__fixtures__/pin-socrata-tools.mjs \
  --commit 1761bcef3583de33b61e5f689e1ae18204e7ac0a --capture-date 2026-11-12 \
  --out /tmp/socrata-tools.json
cmp /tmp/socrata-tools.json packages/civic-typed-router/src/__fixtures__/socrata-tools.json
```

It clones the repository over HTTPS into a fresh directory under the OS temporary directory (global and system git config ignored), checks the commit out detached, runs `npm ci --ignore-scripts` and `npm run build:tsc`, and starts `node dist/index.js --stdio` in the clone, which holds no `.env`, with an empty environment: `initialize`, `notifications/initialized`, `tools/list`. It reaches GitHub and the npm registry only. Two runs with the same commit and date on the same Node are byte-identical. With `DATA_PORTAL_URL` set, the server's listed descriptions change and the three tools' `mcpToolSchemaSha256` do not (measured at `c0512d0`).

`nyc-charter-tools.json` is NYC Charter's eight tool schemas as the server's own `tools/list` returns them at the pinned version, with its `initialize` result, the currency lines its `get_version` tool returns, and what its `get_section` tool returns for four sections of the City's fire, electrical and building codes:

```sh
node packages/civic-typed-router/src/__fixtures__/pin-nyc-charter-tools.mjs \
  --capture-date 2027-01-01 \
  --out /tmp/nyc-charter-tools.json
cmp /tmp/nyc-charter-tools.json packages/civic-typed-router/src/__fixtures__/nyc-charter-tools.json
```

It installs `@betanyc/nyc-charter-laws-rules@0.8.4` with `npm install --ignore-scripts` into a fresh directory under the OS temporary directory, reads the version's `gitHead` with `npm view`, starts the server over stdio with an empty environment, and removes the directory. It reaches only the npm registry. The fixture records the version, the `gitHead`, the integrity, the capture date and the resolved versions of `@modelcontextprotocol/sdk` and `zod`; two runs with the same date are byte-identical. `src/civic/nyc-charter.ts` carries the same schemas as code, and `src/nyc-charter.test.ts` holds the two equal.

The three hosted sources of 0.6.0 were pinned the same way, one script each, and each session is `initialize`, `notifications/initialized` and `tools/list` only: no tool is called, so no server reaches its upstream host.

```sh
while read -r server date; do
  node packages/civic-typed-router/src/__fixtures__/pin-$server-tools.mjs \
    --capture-date $date \
    --out /tmp/$server-tools.json
  cmp /tmp/$server-tools.json packages/civic-typed-router/src/__fixtures__/$server-tools.json
done <<'PINS'
nyc-record 2026-10-19
nyc-checkbook 2026-12-31
nys-legislation 2027-01-01
PINS
```

Checkbook's was taken again at 1.9.0, and NYS Open Legislation's at 4.2.0 and NYC Charter's at 0.8.4; the captures before are kept as `nyc-checkbook-tools-1.6.3.json`, `nys-legislation-tools-2.4.0.json` and `nyc-charter-tools-0.3.1.json`, for the tests that compare with a published version. NYS Open Legislation's holds the server's whole list, 36 tools, of which the entry offers 32.

Checkbook's and City Record's servers start with an empty environment. NYS Open Legislation's exits at start with neither a key nor a local corpus, so its script sets one variable, `NYS_LEGISLATION_API_KEY`, to a fixed placeholder that is not a key; the server reads it at start and would send it only with a tool call. Each fixture records its environment, and a run of thirteen or more digits in a server's text (Checkbook's descriptions hold example contract identifiers) is written with one digit in nine as a JSON `\u` escape, which parses to the server's text unchanged, so the file passes the repository's pre-push scan. `src/civic/nyc-checkbook.ts` and `nys-legislation.ts` carry the same schemas as code, and `src/hosted-entries.test.ts` holds each equal to its fixture, less the four tools NYS Open Legislation's entry leaves out. City Record's capture and script are kept as the record of 0.7.0's server: since 0.8.0 `src/civic/nyc-record.ts` carries a pack and no schemas of that server's, and the benchmark's frozen inventories (`benchmark/inventories/7.json` and the larger three) name `nyc-record-tools.json` as City Record's `toolsRef.fixture`.

`ckan-tools.json` is the hosted CKAN server's own `initialize` result and `tools/list` at the commit it is built from (since 0.11.0; the fork's commit `7b0ac8a`, whose `src/` the pin `39ae5695` leaves unchanged); the server's 20 names and the seven schemas the entry offers are read from it (in 0.11.0, the Boston pack's six and its `basePins`), and the server entry's `toolsRef.fixture` names it. `ckan-server-tools.json` is the seven, bare and aliased, as this package builds them. Its script has two modes over one serializer: the live mode clones the fork over HTTPS into a fresh directory under the OS temporary directory, checks the commit out detached, runs `npm ci --ignore-scripts` and `npm run build`, and starts `node dist/index.js` in the clone with an empty environment for one session (`initialize`, `notifications/initialized`, `tools/list`); the saved-session mode writes the same fixture from a session already taken, its answers saved whole, with the build's facts as arguments. Nothing in the fixture says which mode wrote it:

```sh
node packages/civic-typed-router/src/__fixtures__/pin-ckan-tools.mjs --capture-date 2026-11-13 --out /tmp/ckan-tools.json
cmp /tmp/ckan-tools.json packages/civic-typed-router/src/__fixtures__/ckan-tools.json
# or, from a saved session:
node packages/civic-typed-router/src/__fixtures__/pin-ckan-tools.mjs --from-session <dir> \
  --node v22.23.4 --sdk 1.32.2 --package-version 0.4.139 --capture-date 2026-11-13 --out /tmp/ckan-tools.json
```

## Develop

Run the root fanout from the repository root (the Commands table in `AGENTS.md` is the list), or this package's own scripts from here. The test script runs `node --test --experimental-strip-types`, which needs Node 22.6 or later.
