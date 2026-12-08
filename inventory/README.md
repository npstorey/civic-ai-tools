# The civic inventory

`civic-inventory.json` is the source of truth for the sources the civic router offers: one versioned, hashed file of
entries, each a source's identity, routing lines, configuration, hosting variants with their logging postures, and its
tools by name and hash. The router builds a manifest from it by entry kind (`manifestFromInventory(inventory, kinds)`
in `@typedstandards/civic-typed-router`); the router's own `CIVIC_MANIFEST` stays code, today's eight, each entry held
to this file's entry with the same `id` by the router's tests (hub #309, G0-5 A; by `id`, not by the file's length,
since router 0.13.0), and the router's `CIVIC_INVENTORY` names the version it was last held to. Version `2026-12-08.1`
(version 6, router 0.13.0, schema `civic-inventory/4`) holds version 5's eight entries with no entry's data changed
(S6a A1, hub issue 346). Version `2026-11-18.1` (version 5, router 0.12.0, schema `civic-inventory/3`)
held the router's eight sources in `CIVIC_MANIFEST`'s order: seven `server` entries, among them the hosted CKAN server
(`ckan-server`), which offers seven of its own tools, and City Record (`nyc-record`) as a `pack` over the Socrata
server, named by its base's `id` and pinned (CKAN-2 P2, hub issue 329). Version 4, `2026-11-13.1`, added the hosted
CKAN server with no tools of its own and Analyze Boston (`boston-ckan`) as a pack over it, which version 5 retires (the
router's `RETIRED_PACKS`); version 3, `2026-11-12.1`, introduced schema 3; version 2, `2026-11-09.1`, introduced the
pack; version 1, `2026-11-06.1`, held the seven as `server` entries.

| File | What it is |
|---|---|
| `civic-inventory.json` | The inventory, `civic-inventory/4` |
| `civic-inventory.json.sha256` | Its hash (below), one line |
| `schema.json` | The schema, `$id: civic-inventory/4` (JSON Schema draft-07) |
| `CHANGELOG.md` | One line per version |

## The format and the hash

`{ schema, id, version, note?, entries }`, each entry a `server` or a `pack` (`schema.json`; the sources-at-scale
design §3.2). Every value is a string, an array or an object: the router's `canonicalJson`, which hashes the file,
refuses numbers, booleans and null, so a field with nothing to say is left out. No entry of versions 1 to 6 has a value of
another type (each was checked: the router's entries carry none in the fields the file states, and the tool schemas,
which do hold booleans and numbers, are referenced by hash, never carried).

- **The file's `id`** is `civic`. **`version`** is `YYYY-MM-DD.N`: the UTC date the version was written, a calendar date, and a
  counter with no leading zero (`2026-11-09.1`, never `2026-11-09.01`), with one `CHANGELOG.md` line. It is the
  harness's form for a record's `considered.inventory.version` less its build metadata (`<version>+<hash12>`).
- **The hash** is the SHA-256 of the router's `canonicalJson` of the parsed file, not of its bytes (S1's definition,
  `benchmark/README.md`, kept so the hash can become a content node's hash later, hub #299). It is computed by the
  same code that hashes a harness definition, so re-indenting the file does not move it. `civic-inventory.json.sha256`
  states it, and the router's `CIVIC_INVENTORY.hash` names it.
- **The release.** Each version is served raw at the hub tag `civic-inventory/<version>`, its own tag family (the
  bundle's pattern, ADR-0038 §5), so a reader resolves a cited version by its tag and checks its hash.
- **Curation.** One editor merges; an entry arrives by pull request with its `provenance`. Every column of versions 1
  to 6 is curated (a person read and dated it): no entry is a portal pack (City Record, and Analyze Boston in version
  4, are packs written by hand), so
  no column is generated from a catalog, and the refresh script for generated columns lands with the first portal packs
  (S6). From schema 4 the two column classes are named in the file (design §3.3): an entry's generated columns, which
  that script refreshes from a portal's catalog or a server's registry entry and no person edits, are its `generated`
  member and nothing else; every other member is curated. Each read of an entry is recorded in `provenance.read`: who
  read it, the date, and which curated members the read changed (none, an empty list). A read names no generated
  column (`check:inventory`).
- **Logging postures** keep ADR-0036's rule: a posture is stated by the manifest (`statedBy: manifest`) only where a
  holder's statement was read, with its `statementUrl` and `readOn` date; where the instance decides the holder, the
  entry names it by role (`statedBy: instance`). The schema requires both fields of a stated posture.

## Names, `api` and base pins (the conventions, ADR-0039)

**Three names, each with its job.** An entry's `id` is its global identity, the one a record carries; `sourceId` is
the key for routing, traces, addresses and consent rows within one inventory; `alias` is the prefix of the tool names the
model sees (ADR-0032). **Each is unique in the file:** `check:inventory` refuses a second holder of any of the three;
the router's loader refuses a second `id`, and the router's startup checks a second `sourceId` or `alias`.

**The `id` form is `<name>@<locator>`.** A server an operator can run from published source: its package name (or its
repository's name) and the source repository's URL. A service one party runs at a fixed address: its name and that
address. A pack: its name and the URL of the place in the API it reads. A server's MCP Registry name, where it has one,
goes in `registry.name`, never in the `id`. From schema 3 on, an `id` a released version carries is never changed. The
one stated exception is made in version 3 itself: the Data Commons entry's `id` moves from
`datacommons-mcp@https://github.com/datacommonsorg/agent-toolkit`, a repository whose server is not the hosted one, to
the endpoint form `Data Commons MCP Server@https://api.datacommons.org/mcp` (G0-C1 = A; ADR-0039 §B). Two
packs of one dataset over different bases share a locator; uniqueness is held within one file only, and a record tells
such packs apart by the pack's hash characters in its credit.

**A pack names its base by the base's full `id`,** not its `sourceId`, so the pack's hash covers which server it is
built over. The loader resolves the `id` and sets the manifest entry's `base` to that entry's `sourceId`, as before.

**`basePins`** (required on a pack, inside its hash): what the base reported when each pin was captured, its
`serverInfo` `name` and `version` and `mcpToolSchemaSha256` of each base tool the pack calls. One pin normally, two while
a base release is staged. The capture the values were read from is named once, in the base entry's `toolsRef.fixture`.
Every pinned tool is one of the base's: its entry's `toolNames`, or, where the entry declares none (the hosted CKAN
server in version 4), the names its kind states from that capture.
The router carries the pins on the pack's manifest entry, and a consumer compares the live base with them
(`checkBasePins`) before it sends a pack's call.

**`api`** (required on every entry): the API the entry reads, `{ platform, host?, dataset? }`, `platform` one of
`socrata`, `ckan`, `arcgis`, `data-commons`, `custom-api` and `bundled-data`. A server's `api` is the curator's
statement; a pack's is held to its `filter` by its base's kind at load (for a Socrata pack: `socrata`, its portal and
its dataset; for a CKAN pack: `ckan` and the host of its `server_url`). Entry A contains entry B when their platforms are equal and A states no `host` or B's, and no `dataset`
or B's; the router's `routesByApi` gives the groups, and decides nothing.

**`derivedFrom`** (optional on a pack, inside its hash): each pinned source the pack's text is drawn from, its `id` and
page, and its version, commit, file and file hash where it has them. `provenance` keeps who curated the entry and from
what, outside the hash.

**A pack's `version`** is `<major>.<minor>`: the minor moves when the pack's hashed entry changes and its recipes do not;
the major moves when a recipe changes. The version `1`, released before this rule, reads as `1.0`.

## What an entry is

**A server entry** is the router's manifest entry as data: `id`, `alias`, `sourceId`, `displayName`, `description`,
`freshness`, `freshnessSource`, `configuration`, `hostings`, `consentDefault`, `publisher`, and the prompt frame's
strings (`prompt.citation`, `prompt.lockMention`); then the design's columns, `serverType`, `place`, `categories`,
`authentication`, `provenance`, `toolsRef` and `guidanceRef`; and, from schema 4, `generated` where a script refreshes
any column of it. `serverType` names the entry's kind: the code the router
supplies for it (the tool schemas as a code mirror of the server's own `tools/list`, `toolsFor`, the guidance entry,
the preamble entry where a source has its own, the portal lock). A kind is code; a new instance of a known kind is
data.

**A pack** is a base server's tools called with fixed arguments (`filter`), plus text (design §4.1's three-part rule).
Its `configuration`, hosting variants and consent default are its base's; it names its base by the base's `id`, and the
loader sets `base` on its manifest entry to the base's `sourceId`,
and a call of one of its tools goes to the base's server and is recorded under the base's `sourceId`, with the pack's
`id` beside it (`mcp.pack_id`). Over the Socrata server a filter fixes `portal` and optionally `dataset_id`; the pack's
`get_data` and `fetch` are rewritten for them as the one-portal lock rewrites a portal, and its `search` exists only
for a portal-only pack over the portal the server is configured for (`search` takes one argument and covers that portal
alone). In version 4, over the hosted CKAN server, a filter fixed `server_url` only, an `https` URL: the Boston pack
called six of the server's tools, each with `server_url` an `enum` of that one value; since version 5 the server
offers its own tools, `server_url` open in each, and its kind takes no pack. A pack's own text is its **`guidance`** member (a `guidanceRef` object of kind `inline`, or `none`), held to its
`blockSha256`. Its **`version`** is the pack's own, and its **`hash`** is required: the SHA-256 of the router's
`canonicalJson` of the entry with `hash`, `provenance`, `toolsRef` and (from schema 4) `generated` removed (the router's
`packHash`), so it moves when the pack's identity, filter, routing lines, prompt strings, place, categories or guidance
move, and not when its provenance note is edited or its generated columns are refreshed. `check:inventory` and the router's loader each refuse a pack whose `hash` is not that
value; the loader carries them on the pack's manifest entry as `pack: { version, hash, basePins }`, and a record
credits the pack as `<version>+<the hash's first twelve characters>`. The hash covers `base`, `basePins`, `api` and
`derivedFrom`. A pack has no `configuration` of its own, and the router
keys it by its base's address. Version 1 holds no pack; versions 2 and 3 hold City Record, `get_data` and `fetch` over
the dataset `dg92-zbpx` on `data.cityofnewyork.us`, with seven query recipes as its guidance (version 3: version `1.1`,
named "NYC City Record"). Version 4 adds the Boston pack over the hosted CKAN server, version `1.0`: six tools with
`server_url` fixed to `https://data.boston.gov`, the hub's Boston guidance rewritten for them as its guidance. Version
5 retires it: a record that names it reads through the router's `retiredPack`, by the pack's `id` or `sourceId`.

## Against civic-inventory/3

`/4` (version 6) keeps `/3`'s vocabulary, its hash definitions and every entry of version 5, and differs as follows.

**Added:**
- `generated`, optional on a server entry and a pack: the entry's generated columns, `{ refreshedOn, from, sourceUrl,
  datasetCount?, status?, latestVersion?, remotes? }`, `from` one of `portal-catalog` and `registry` (design §3.3: a
  portal's dataset count and status; a registry entry's latest version and remotes). A dataset count is a string of
  digits: the router's `canonicalJson` refuses numbers. Outside a pack's hash.
- `provenance.read`, optional: a list of reads, each `{ by, readOn, changed }`, `changed` the names of the curated
  members the read changed (a nested member as a dotted path, `place.names`), possibly none.

**Changed:**
- The schema's `schema` member is `civic-inventory/4`.
- A pack's hash leaves out `generated` as it leaves out `provenance`: every pack of version 5 hashes as it did.

**What the router reads.** Its loader (router 0.13.0) carries each entry's `place` and `api` onto its manifest entry,
reads neither `generated` nor `provenance`, and holds a server entry whose kind has no code for its `sourceId`: the
entry loads, is never offered, and is listed by the router's `heldEntries`. Schema 4 adds no posture member (G0-4 = A
on hub issue 346): a portal pack's logging posture is its base's.

## Against civic-inventory/2

`/3` (version 3) keeps `/2`'s vocabulary and its hash definitions, and differs as follows.

**Added:**
- `api` on every entry, required (above).
- On a pack: `basePins`, required, and `derivedFrom`, optional (above).

**Changed:**
- A pack's `base` is the base server entry's full `id` (in `/2`, its `sourceId`).
- `toolsRef.toolNames` may be empty, on a server entry only when some pack names that entry as its base
  (`check:inventory`; hub #314; the hosted CKAN server's, in version 4 only). The loader still holds a server's
  tools to its kind's schemas.
- `toolsRef.fixture` also names the capture a pack's `basePins` over the server were read from.

**Dropped:**
- `file`, `commit` and `fileSha256` from `provenance`: a pack's pinned source is its `derivedFrom`, inside the hash.

## Against civic-inventory/1

`civic-inventory/1` (`benchmark/inventories/schema.json`, S1's, unchanged) is the benchmark's format. `/2` kept its
vocabulary (`text`, `alias`, `sha256`, `date`, `configuration`, `place`, `categories`, `registry`, `authentication`,
`provenance`) and the hash definition, and differs as follows.

**Added:**
- `hostings[]` on a server entry, required: the router's hosting variants (`npm-package`, `remote`, and `container`,
  which is a name in the type only), each with its `logging` postures, `keyIn` where a variant sends a key, and for a
  package its `package`, `version`, `commit` and `outbound` hosts.
- `prompt` on any entry: the prompt frame's strings, `citation` and `lockMention`.
- On a pack: `id` (required), `publisher`, `freshnessSource` and `prompt`; `base` and `filter` as the loader reads them
  (`base` a server entry's `sourceId`; `filter` one or more fixed arguments, each a non-empty string); `hash`, required
  since version 2 (above).
- `guidanceRef.kind: inline` with `text`, held to its `blockSha256`: a pack's own guidance, carried in the pack's
  `guidance` member.

**Changed:**
- `toolsRef` is `{ toolNames, sha256, fixture? }`: no `kind`, `package` or `sourceId`. `guidanceRef` is
  `{ kind, fetch?, text?, blockSha256? }`, with no `pinned`, `pinnedSha256`, `instructions`, `publicationHost` or
  `path`. The reasons are under "Decisions" below.
- `toolsRef` is optional on a pack; when present, the loader holds the pack's built tools to it.
- `guidanceRef` is required on a server entry: the loader holds it to the origin of the kind's guidance.

**Dropped:**
- `catalog`, `synthetic` and `distractor` on a pack (benchmark-only members);
- the registry entry (`tools: not-captured`): every `/2` entry has tools a kind supplies;
- `hosting: container` on a pack: a pack's hosting variants are its base's.

## Decisions (S2-A P0)

1. **What `toolsRef` carries: names and the tools' hash, and no package.** `7.json`'s `toolsRef` names the router
   package and its version (`@typedstandards/civic-typed-router@0.6.0`); written into this file, that string would
   move the file's hash on every router release whether or not a source changed, against D3 = A ("a data change
   should not need a package release"). The hash already says which schemas the entry means: a router release whose
   mirror gives the same schemas loads the same file, and one that changes a schema fails to load it until the file's
   `sha256` moves, which is a data change. `fixture` names the pinned `tools/list` capture a hosted source's mirror is
   held to. Each entry's `provenance.by` names the manifest version the entry was copied from; that is a fixed
   statement of where the data came from, not a reference that follows releases.
2. **The tools' hash: S1's definition, written once.** The SHA-256 of `JSON.stringify` of the bare-view schemas
   (`benchmark/inventories/build.mjs`, `toolsSha256`), not `canonicalJson`'s, which refuses the booleans and numbers
   tool schemas hold. It is written once, as the router's `toolsSha256` (`src/core/inventory.ts`): the loader checks
   every entry with it, the router's mirror test uses it (and finds each entry's hash equal to `7.json`'s), and
   `scripts/check-inventory.mjs` reaches it through `manifestFromInventory` over the built package.
3. **Booleans and numbers.** None exists in the fields version 1 carries, so nothing is re-encoded; the checker refuses
   any (`check:inventory`'s self-test has the decoy). Had one existed, it would have been reported, not quoted into a
   string.
4. **The version string** is `2026-11-06.1`, the date from `date -u` on the day the file was written.
5. **Guidance is referenced by origin, not by hash.** The embedded guidance texts and the Socrata fallback are code
   (the guidance fetchers stay code), and a block's hash moves with the publication host a consumer passes, so the
   file states each server's guidance origin (`prompt` with its prompt's name, `embedded`, `none`) and the loader holds
   it to the kind's. A pack's guidance is data, carried inline with its hash.

## Adding a source today

Until the onboarding kit (S6, G0-9 A), a source the instance runs from a pinned npm package takes four steps, each in
the repository named:

1. **Pin its tools** (hub): a capture script under `packages/civic-typed-router/src/__fixtures__/`
   (`pin-<server>-tools.mjs`, one per server) installs the exact package version into a temporary directory, reads its
   `gitHead`, runs `initialize` and `tools/list` over stdio, and writes `<server>-tools.json`. The router carries the
   same schemas as code (`src/civic/<server>.ts`), held equal to the fixture by its tests (router README, "Re-running
   the captures").
2. **Generate its lockfile** (website): `scripts/generate-hosted-lockfiles.ts` resolves the pin's `package.json` with
   `npm install --package-lock-only` and writes `src/lib/mcp/hosting/lockfiles.generated.ts`; the sandbox installs from
   it with `npm ci --ignore-scripts`.
3. **Create its sandbox** (website): `src/lib/mcp/hosting/lifecycle.ts` (`wakeHostedSource`) creates one named sandbox
   per source and pinned version on first use, installs the pin and the bridge from the committed lockfiles while the
   package registry is the only host it may reach, then applies the entry's `outbound` list as its network policy; the
   instance turns the source on with its switch (`<SOURCE>_HOSTING=sandbox`), which the website's preflight and
   deployment notes list.
4. **Write its inventory entry** (hub): a `server` entry here with its hosting variant, logging postures read and
   dated, consent default, `toolsRef` (names and `toolsSha256` of the schemas) and a `CHANGELOG.md` line under a new
   version; and, while the app runs `CIVIC_MANIFEST` (until S3), the same values in the router's mirror and an
   `npm-package` kind entry for its `sourceId`.

## Checks

`npm run check:inventory` (`scripts/check-inventory.mjs`) prints `Inventory check passed.` when the file validates
against `schema.json` (ajv 6.15.0), holds only strings, arrays and objects, has a `.sha256` equal to its
`canonicalJson` SHA-256, a `YYYY-MM-DD.N` version (a calendar date, a counter with no leading zero) with a
`CHANGELOG.md` line, a `hash` on every pack equal to its `packHash`, an `id`, a `sourceId` and an `alias` each unique
across the entries, no server entry with no tools that no pack names as its base, no read (`provenance.read`) naming a
generated column, the provenance or the hash, and loads with the router's `manifestFromInventory(file, CIVIC_KINDS)`.
For each entry the loader holds, it prints a `check-inventory: held: ...` line before its sentence. Its self-test,
`check:inventory:self-test`, runs it on the file, on decoys, and on a hundred-entry version (the eight and 92
synthetic portal-only Socrata packs, `packages/civic-typed-router/src/__fixtures__/hundred-inventory.mjs`).
