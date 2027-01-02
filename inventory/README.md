# The civic inventory

`civic-inventory.json` is the source of truth for the sources the civic router offers: one versioned, hashed file of
entries, each a source's identity, routing lines, configuration, hosting variants with their logging postures, and its
tools by name and hash. The router builds a manifest from it by entry kind (`manifestFromInventory(inventory, kinds)`
in `@typedstandards/civic-typed-router`); the router's own `CIVIC_MANIFEST` stays code, today's eight, each entry held
to this file's entry with the same `id` by the router's tests (hub #309, G0-5 A; by `id`, not by the file's length,
since router 0.13.0), and the router's `CIVIC_INVENTORY` names the version it was last held to. Version `2026-12-10.1`
(version 7, schema `civic-inventory/4`, no router release) holds a hundred entries: version 6's eight unchanged, City
Record's dedicated server as a held server entry, and 91 Socrata portal packs generated from the portal directory
("Portal packs", below; S6a A2, hub issue 346). Version `2026-12-10.2` (version 8) corrects two curated freshness lines, the Socrata server's and City Record's pack's (now 1.2), and changes nothing else. Version `2026-12-20.1` (version 9) moves the Data Commons server's `toolsRef` to the hosted server's v2 tools (`resolve_entities`, `search_indicators`, `get_observations`; hub issue 255) and changes nothing else. Version `2026-12-27.1` (version 10, no router release) puts the category `general` on 53 portal packs, each now at version `1.1`, and on four servers ("The categories", below; hub issue 371) and changes nothing else. Version `2026-12-28.1` (version 11) adds the U.S. Census server (`us-census`), the first entry whose tools are data ("What an entry is", below; hub issue 379), and holds 101 entries; it adds to the Data Commons server's `description` which source answers for Census figures, and changes nothing else. Version `2026-12-28.2` (version 12) adds three more servers whose tools are data, NYC 311 (`nyc-311`), the New York City Council (`nyc-council`) and the NY Data Registry (`ny-data-registry`; hub issue 409), and holds 104 entries; it adds to the Socrata server's `description` which source answers three kinds of NYC 311 question, and changes nothing else. Version `2026-12-29.1` (version 13, no router release) changes the logging lines of four entries, each new line from the holder's own page: BetaNYC in `nyc-311`, Granicus and the New York City Council in `nyc-council`, GitHub in `ny-data-registry`, and one line for the City of New York in `nyc-311` and `nyc-record-server`; it adds the portal directory's credit ("Portal packs", below; hub issue 411) and changes nothing else. Version `2026-12-31.1` (version 14) moves NYC Checkbook's pin to version 1.9.0 of its package, 13 tools, and gives that entry guidance, the router's own text (hub issue 419); it adds to the Data Commons server's `description` what to do when a listed Census source is unavailable for a question (hub issue 418), and changes nothing else. Version `2027-01-01.1` (version 15) moves the pins of two sources (hub issue 420): NYS Open Legislation to version 4.2.0 of its package, of whose 36 tools the entry offers 32, with guidance, the router's own text; and NYC Charter, Laws and Rules to version 0.8.4 of its package, eight tools. Those two entries and NYC Checkbook's state their servers' names in the MCP Registry (`registry.name`), as read on 2027-01-01; no `id` changes. It changes nothing else. Version `2026-12-08.1`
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
| `tools/` | The tools files entries name, `civic-tools/1` ("What an entry is", below); version 11 holds the first, version 12 three more |
| `sources/` | The generator's inputs: the portal directory, the live check's log, the seed and the held entry ("Portal packs", below) |

## The format and the hash

`{ schema, id, version, note?, entries }`, each entry a `server` or a `pack` (`schema.json`; the sources-at-scale
design §3.2). Every value is a string, an array or an object: the router's `canonicalJson`, which hashes the file,
refuses numbers, booleans and null, so a field with nothing to say is left out. No entry of versions 1 to 7 has a value of
another type (each was checked: the router's entries carry none in the fields the file states, and the tool schemas,
which do hold booleans and numbers, are referenced by hash, never carried).

- **The file's `id`** is `civic`. **`version`** is `YYYY-MM-DD.N`: the UTC date the version was written, a calendar date, and a
  counter with no leading zero (`2026-11-09.1`, never `2026-11-09.01`), with one `CHANGELOG.md` line. It is the
  harness's form for a record's `considered.inventory.version` less its build metadata (`<version>+<hash12>`).
- **The hash** is the SHA-256 of the router's `canonicalJson` of the parsed file, not of its bytes (S1's definition,
  `benchmark/README.md`, kept so the hash can become a content node's hash later, hub #299). It is computed by the
  same code that hashes a harness definition, so re-indenting the file does not move it. `civic-inventory.json.sha256`
  states it, and the router's `CIVIC_INVENTORY.hash` is the hash of the version `CIVIC_INVENTORY` names, which may be an
  earlier one.
- **The release.** Each version is served raw at the hub tag `civic-inventory/<version>`, its own tag family (the
  bundle's pattern, ADR-0038 §5), so a reader resolves a cited version by its tag and checks its hash.
- **Curation.** One editor merges; an entry arrives by pull request with its `provenance`. Every column of versions 1
  to 6 is curated (a person read and dated it): no entry of those versions is a portal pack (City Record, and Analyze
  Boston in version 4, are packs written by hand), so no column of theirs is generated from a catalog. Version 7 holds
  the first portal packs, written by the generator ("Portal packs", below): their generated columns come from the live
  check's log, and a refresh is a new run of the generator over a new log; their curated columns come from the
  template and the reads the seed records. From schema 4 the two column classes are named in the file (design §3.3): an
  entry's generated columns, which a script refreshes from a portal's catalog or a server's registry entry and no
  person edits, are its `generated`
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
the major moves when a recipe changes. The version `1`, released before this rule, reads as `1.0`. A portal pack's version
is `1.0` until the seed's `versions` states another ("Portal packs", below).

## What an entry is

**A server entry** is the router's manifest entry as data: `id`, `alias`, `sourceId`, `displayName`, `description`,
`freshness`, `freshnessSource`, `configuration`, `hostings`, `consentDefault`, `publisher`, and the prompt frame's
strings (`prompt.citation`, `prompt.lockMention`); then the design's columns, `serverType`, `place`, `categories`,
`authentication`, `provenance`, `toolsRef` and `guidanceRef`; and, from schema 4, `generated` where a script refreshes
any column of it. `serverType` names the entry's kind: the code the router
supplies for it (the tool schemas as a code mirror of the server's own `tools/list`, `toolsFor`, the guidance entry,
the preamble entry where a source has its own, the portal lock). A kind is code; a new instance of a known kind is
data.

**A server whose tools are data** (router 0.14.0) is an `npm-package` entry the router has no code for. Its
`toolsRef.file` is `tools/<sourceId>.json`, a path relative to this directory: the tools file, released with the
inventory at its tag, `{ schema: "civic-tools/1", package, version, tools: [{ name, description, inputSchema }] }`, in
the server's own order, with no other member at either level. **A tools file may hold part of the server's list**: the
tools the entry offers, each as the server states it, and no other, so no router lists or calls a tool left out. The entry
says so in `provenance.by`: how many of the server's tools the file holds, and the name of each one left out. Where
`provenance.by` names none, the file is the whole list. An entry whose tools are the router's code may offer part of its
server's list too, since version 15 (`nys-legislation`): its `toolsRef` names and hashes the tools it offers, the read in
`provenance.read` that changed `toolsRef` says how many of the server's they are and names each one left out, and the
capture `toolsRef.fixture` names keeps the server's whole list. `toolsRef.sha256` is `toolsSha256` over the function
tools read from the tools file, as on every entry, so the entry's hash holds the file. `package` and `version` are the ones its
`npm-package` variant pins. The file is JSON as the server states it, numbers and booleans included: it is not hashed
with `canonicalJson`. Its `guidanceRef` is `none` or `inline` (`text`, `blockSha256`), and its
`configuration.addressVariable` is its switch, in the one form the router reads: upper-case words joined by single
underscores, the last `HOSTING`. Version `2026-12-28.1` holds the first such entry, `us-census`; version
`2026-12-28.2` adds three, one of them, `ny-data-registry`, with 12 of its server's 13 tools. An older router holds one
(router 0.13) and offers it nowhere.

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

## The categories

`categories` lists the subjects an entry covers, one or more of the values `schema.json` names. **`general`** is the value
for a source that is not limited to a few subjects, such as a city's or a state's whole open data portal, and it is alone
when present: the schema refuses it beside another value.

`general` is in the vocabulary from inventory version `2026-12-27.1` (version 10) on, and the schema's id stays
`civic-inventory/4`. **A file that holds `general` does not pass the `/4` schema of an earlier tag**
(`civic-inventory/2026-12-08.1` to `civic-inventory/2026-12-20.1`), so check a file against the `schema.json` of its own
tag or a later one. Every earlier `/4` file passes this one.

In version 10, 57 entries hold `general`: 53 portal packs, and the Socrata, Data Commons, Boston OpenContext and hosted
CKAN servers. Each pack's read names what was read, the portal's category list, or its dataset list where it had no usable
category list. Four of those reads rest on partial evidence and say how much was read: `data.austintexas.gov`,
`data.fultoncountyga.gov`, `data.sandiegocounty.gov` and `data.sf.gov`. Version 12 adds one, the NY Data Registry
(`ny-data-registry`), a registry of portals on any subject.

## Portal packs (version 7)

`scripts/inventory-portal-packs.mjs` writes the version from four inputs and nothing else: this file's curated entries,
and the three files below; it reads no clock, network or environment variable. A rebuild from the same inputs is
byte-equal, and `--check` fails when the file and its `.sha256` are not what the seed generates.

| File | What it is |
|---|---|
| `sources/socrata-portals.json` | The portal directory: the website's `data/portals/socrata.json` at `d040fb7161f4`, byte-equal (blob `719cf64d65ce`), 364 rows |
| `sources/live-check.log.json` | The live check's log (`scripts/inventory-live-check.mjs`, run once from a terminal that reaches the portals): one catalog request to each of the directory's 217 United States portals marked `active`, and its answer |
| `sources/version-seed.json` | The seed: the version, the date, the number of entries, the two files' hashes, the held entries, the exclusion rules and each domain they leave out, the packs' versions past `1.0`, and the reads |
| `sources/nyc-record-server.json` | City Record's dedicated server, the held entry |

**The portal directory's credit.** Portal names, owners, places and types come in part from dataportals-registry by Dateno (Common Data Index), https://github.com/datenoio/dataportals-registry, licensed CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. This project selected and changed the data.

**The cut.** The directory's United States rows marked `active`, less the domains the seed's exclusion rules leave out.
Each rule is stated in words and lists each domain it leaves out with its reason; the generator refuses a listed domain
the directory does not hold, or one that two rules list. Version 7 states three:

- **Not a public production portal:** a host named as a demonstration, internal or pre-staging host, or a host not on
  Socrata. Its pattern must find exactly the domains it lists. 13 domains, 8 of which answered.
- **One host per catalog:** where two hosts serve one catalog (the live check's count and the directory's count are each
  the same for both), the government's own domain is kept over its platform-hosted address, and an agency's general
  catalog over its topic catalog. Each host left out names the host kept (`keeps`), which must be in the directory and
  left out by no rule. 3 domains, all of which answered.
- **The platform vendor's own catalog:** not a government's or a public agency's portal. 1 domain, which answered.

A domain passes when it answered the live check with a count of 1 or more. Passing domains are ranked by the log's
count, largest first, ties by domain in code-point order, and taken until the file holds the seed's number of entries:
the curated entries, then the held entries, then the packs. In version 7, 151 domains pass, and the first 91 are taken.

**The template.** A pack's routing lines (`displayName`, `description`, `freshness`, `prompt.citation`) are drawn from
its directory row's `name`, `owner_name` and `id`, and the description's place line from its `place` (below), never
from a generated value. `sourceId` is the domain with
each `.` written `-`; `alias` is the domain with each `.` and `-` written `_` (past 32 characters, its first 23, `_`
and 8 hex characters of the domain's SHA-256); `id` is `<sourceId>@https://<domain>`. `filter` is `{ portal }`, `api`
`{ platform: socrata, host }`, and the one base pin is read from the Socrata entry's capture. `place` is the row's
country and `government_level`, its names by the benchmark's place-name rule, and its `portalDomain`; `categories` is
empty, and a read sets it. The description writes "the" before an owner in a government's form ("the City of Austin", "the
Town of Dumfries": City and County, City, Town, Village, County, State, Commonwealth, Borough, Township, Parish,
Municipality, District or Government, each followed by "of"). The freshness line is "Live: queries reach <domain> when
they are made (a row fetched by its ID may be reused for up to five minutes); each dataset updates on its publisher's
schedule." At the server version the base pin names (0.9.2), the server keeps a row fetched by its ID for five minutes
and reads a dataset's metadata from the portal on each request.

**The read.** An agent reads every generated row and corrects what the template gets wrong: `displayName`,
`description`, `freshness`, `prompt.citation`, `prompt.lockMention`, `place.names`, `place.level` and `categories`, and
no other member. Each read is written in the seed; the pack's `provenance.read` records who read it, when, and which
members the read changed. Where a row's own text cannot be trusted, the generator refuses to write the pack unless a
read sets the member: a `name` holding " | " (`displayName`), an `owner_name` beginning "Unknown" (`description`), and an
`owner_type` of Academy or Business, or a "State of" owner the row marks local (`place.level`). No row states what its
portal covers, so a read must set every pack's `categories`: the generator refuses, by its domain, a pack whose reads set
none.

**The versions.** The seed's `versions`, optional, maps a domain to its pack's `version`, `<major>.<minor>`; a pack it does
not name is at `1.0`. When a new read changes a released pack's hashed entry, its minor moves there (ADR-0039). The
generator refuses a domain the cut did not take, and a value of another form.

**The place line.** After the reads, each pack's description ends with its place, from its `place` members: "Place:
Texas, United States." for a local pack (its state, the member of `place.names` that is one of its country's states,
then its country); "Place: United States." for a state or federal pack; "Place: European Union, tied to no one
country." for a place tied to no one country (`place.country` `multiple`, or level `international`), from the first of
its names. Two states whose names are also cities' are written as their own portals write them, "New York State" and
"Washington State"; `place.names` keeps "New York" and "Washington". A place the description already names is left
out. A country the generator's table does not hold is refused, so a portal outside the United States needs no template
change; the country `unstated` is refused too. The line is drawn from curated members, never from a generated value.
In version 7 every local pack's state was added to its `place.names` by its read.

**`generated`.** `{ refreshedOn, from: portal-catalog, sourceUrl, datasetCount, status }`: the log's start date, the
catalog request, the log's count and the directory's status. `datasetCount` is the catalog search's `resultSetSize` for
the portal with `search_context` set to its domain. It counts every asset the portal's catalog search returns, which
can include asset types other than datasets and assets that other domains share into the portal's catalog, so it is
not the directory's `dataset_count` and is often larger. Version 7's log holds one count of exactly 10000
(`healthdata.gov`, whose directory count is 0). Whether 10000 is the most the search reports is not measured, so that
count reads as 10000 or more; the portal ranks first either way, since the next count is 5406.

## Against civic-inventory/3

`/4` (version 6) keeps every value of `/3`'s vocabulary, its hash definitions and every entry of version 5, and differs
as follows.

**Added:**
- `generated`, optional on a server entry and a pack: the entry's generated columns, `{ refreshedOn, from, sourceUrl,
  datasetCount?, status?, latestVersion?, remotes? }`, `from` one of `portal-catalog` and `registry` (design §3.3: a
  portal's dataset count and status; a registry entry's latest version and remotes). A dataset count is a string of
  digits: the router's `canonicalJson` refuses numbers. Outside a pack's hash.
- `provenance.read`, optional: a list of reads, each `{ by, readOn, changed }`, `changed` the names of the curated
  members the read changed (a nested member as a dotted path, `place.names`), possibly none.

- `general` in the values of `categories`, from version 10, alone when present ("The categories", above).
- `toolsRef.file`, optional, from router 0.14.0: the entry's tools file ("What an entry is", above); and
  `guidanceRef.kind: inline` on the server entry that states one. The schema keeps its id: every earlier version
  validates as it did.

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
the repository named. Since router 0.14.0 the hub's two are data: no router code and no router release.

1. **Pin its tools** (hub): install the exact package version into a temporary directory, read its `gitHead`, run
   `initialize` and `tools/list` over stdio, and write the tools file, `inventory/tools/<sourceId>.json`, the whole list or
   the part the entry offers ("What an entry is", above). The capture scripts of the three sources in code
   (`packages/civic-typed-router/src/__fixtures__/pin-<server>-tools.mjs`) do the first three; no script writes a
   tools file yet.
2. **Generate its lockfile** (website): `scripts/generate-hosted-lockfiles.ts` resolves the pin's `package.json` with
   `npm install --package-lock-only` and writes `src/lib/mcp/hosting/lockfiles.generated.ts`; the sandbox installs from
   it with `npm ci --ignore-scripts`.
3. **Create its sandbox** (website): `src/lib/mcp/hosting/lifecycle.ts` (`wakeHostedSource`) creates one named sandbox
   per source and pinned version on first use, installs the pin and the bridge from the committed lockfiles while the
   package registry is the only host it may reach, then applies the entry's `outbound` list as its network policy; the
   instance turns the source on with its switch (`<SOURCE>_HOSTING=sandbox`), which the website's preflight and
   deployment notes list.
4. **Write its inventory entry** (hub): a `server` entry here with its hosting variant, logging postures read and
   dated, consent default, `toolsRef` (names, `toolsSha256` of the schemas, and `file`), `guidanceRef` (`none`, or its
   own text) and a `CHANGELOG.md` line under a new version. A consumer passes the file to the router
   (`civicKinds({ toolsFiles })`) and reads the switch with `readManifestEnv`.

## Checks

`npm run check:inventory` (`scripts/check-inventory.mjs`) prints `Inventory check passed.` when the file validates
against `schema.json` (ajv 6.15.0), holds only strings, arrays and objects, has a `.sha256` equal to its
`canonicalJson` SHA-256, a `YYYY-MM-DD.N` version (a calendar date, a counter with no leading zero) with a
`CHANGELOG.md` line, a `hash` on every pack equal to its `packHash`, an `id`, a `sourceId` and an `alias` each unique
across the entries, no server entry with no tools that no pack names as its base, no read (`provenance.read`) naming a
generated column, the provenance or the hash, every tools file an entry names in `tools/` and no file there that no
entry names, a switch of the one form on every `npm-package` entry and on no two the same, and loads with the router's
`manifestFromInventory(file, civicKinds({ toolsFiles }))`, which holds each tools file to its entry.
For each entry the loader holds, it prints a `check-inventory: held: ...` line before its sentence. Its self-test,
`check:inventory:self-test`, runs it on the file, on decoys, and on a hundred-entry version (the eight and 92
synthetic portal-only Socrata packs, `packages/civic-typed-router/src/__fixtures__/hundred-inventory.mjs`).
