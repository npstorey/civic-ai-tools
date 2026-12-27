#!/usr/bin/env node
/**
 * inventory-portal-packs.mjs — the portal-pack generator (S6a A2, hub issue 346).
 *
 * Writes one inventory version from four inputs, and from nothing else:
 *
 *   1. the inventory file (`inventory/civic-inventory.json`): its curated
 *      entries are kept as they are, in their order; its portal packs (a pack
 *      whose `provenance.from` is `portal-catalog`) and its held entries are
 *      dropped and written again;
 *   2. the portal directory: a copy of the website's `data/portals/socrata.json`
 *      in this repository, held to the git blob hash the seed names;
 *   3. the live-check log (`scripts/inventory-live-check.mjs`), which covers
 *      every domain the directory gives;
 *   4. the seed (`inventory/sources/version-seed.json`): the version, the date,
 *      the number of entries, the directory's and the log's paths and hashes,
 *      the held entries' files, the domains it excludes and why, the reads,
 *      and the versions of the packs that have moved past `1.0`.
 *
 * Deterministic: the same inputs give the same bytes. Nothing here reads a
 * clock, a network or an environment variable.
 *
 * THE CUT. The domains are the directory's United States rows marked `active`
 * (the live check's `candidates`). The seed's `exclude`, where it has one, is
 * a list of rules, each stated in words, that leave some out: each rule lists
 * the domains it leaves out, each with its reason (`excluded`). A rule with a
 * `pattern` (a regular expression) must list exactly the domains the pattern
 * finds; a rule with `keeps` names, for each domain it leaves out, the host
 * kept in its place. A domain left in passes when its log result passes
 * (`passes`: it answered, with a count of 1 or more). Passing domains are
 * ranked by the log's count, largest first, and ties by domain in code-point
 * order. Packs are taken in rank order until the version holds the seed's
 * number of entries: the kept entries, then the held entries, then the packs.
 *
 * THE TEMPLATE. A pack is a function of its directory row, its log result, the
 * Socrata server entry, the Socrata capture and the seed's date. Its routing
 * lines (`displayName`, `description`, `freshness`, `prompt.citation`) carry
 * directory fields only (`name`, `owner_name`, `id`), never a generated value
 * (the seat's D1 condition). The names:
 *   - `sourceId`: the domain, each `.` written `-` (`data-cityofnewyork-us`);
 *   - `alias`: the domain, each `.` and `-` written `_`, runs of `_` as one,
 *     `_` first where it would begin with a digit; past 32 characters, the
 *     first 23 (less a closing `_`), `_`, and the first 8 hex characters of the
 *     domain's SHA-256;
 *   - `id`: `<sourceId>@https://<domain>`, a pack's name and the place in the
 *     API it reads (ADR-0039), as City Record's `nyc-record@...` is.
 * `filter` is `{ portal }` and `api` `{ platform: socrata, host }`. The one
 * base pin is the Socrata capture's `serverInfo` and the
 * `mcpToolSchemaSha256` of each tool the Socrata entry lists (`search` among
 * them: a portal-only pack calls it where the instance's Socrata server is
 * configured for its portal). `generated` is the log's count and the
 * directory's status, refreshed on the log's start date. `hash` is the
 * router's `packHash`. `categories` is empty: a read sets them.
 *
 * THE READS. The seed's `reads` names, per domain, each read in order: who,
 * when, and the curated members it sets (`displayName`, `description`,
 * `freshness`, `prompt.citation`, `prompt.lockMention`, `place.names`,
 * `place.level`, `categories`). The pack's `provenance.read` records each read
 * with `changed`, the members whose value the read moved, in code-point order.
 * A read naming a domain the cut did not take is refused. Where a row's own
 * text cannot be trusted (`readsRequired`), a read must set the member. A read
 * must set every pack's `categories`: a pack whose reads set none is refused.
 *
 * THE VERSIONS. A pack's `version` is the one the seed's `versions` states for
 * its domain, `<major>.<minor>` (ADR-0039), and `1.0` where it states none. A
 * version for a domain the cut did not take is refused.
 *
 * THE PLACE LINE. After the reads, a pack's description ends with its place,
 * from its `place` members (`placeLine`): the country in words, a local pack's
 * state, or for a place tied to no one country the body or region its names
 * hold; a place the description already names is left out. It is drawn from
 * curated members (the owner's ruling on hub issue 346: one rule for every
 * place the schema admits), never from a generated value.
 *
 * Usage, from the repository root:
 *   node scripts/inventory-portal-packs.mjs --seed <seed.json> [--out <dir>] [--check] [--table <file.tsv>]
 * `--out` (default `inventory`) receives `civic-inventory.json` and its
 * `.sha256`; `--check` writes nothing and fails when either differs from the
 * file there; `--table` writes the ranked domains, one per line, for the read.
 *
 * Tests: `scripts/inventory-portal-packs.test.mjs`, against stubs; no network.
 */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { byCodePoint, candidates, catalogUrl, digests, FORM as LOG_FORM, passes } from './inventory-live-check.mjs';

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const GENERATOR = 'scripts/inventory-portal-packs.mjs';
export const SEED_FORM = 'civic-inventory-version-seed/1';

/** The curated members a read may set, by dotted path. */
export const READABLE = Object.freeze(['displayName', 'description', 'freshness', 'prompt.citation', 'prompt.lockMention', 'place.names', 'place.level', 'categories']);

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const VERSION = /^\d{4}-\d{2}-\d{2}\.[1-9]\d*$/;
/** A pack's version (ADR-0039): `<major>.<minor>`, neither with a leading zero. */
const PACK_VERSION = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const DIGITS = /^[1-9]\d*$/;
const SHA1 = /^[0-9a-f]{40}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const LEVELS = new Set(['federal', 'state', 'local', 'international', 'multiple', 'unstated']);

// --- Names -----------------------------------------------------------------------------

/** A pack's sourceId: the domain, each `.` written `-`. */
export const sourceIdOf = (domain) => domain.replaceAll('.', '-');

/** A pack's alias (the router's ALIAS_PATTERN, and no `__`). */
export function aliasOf(domain) {
  let alias = domain.replace(/[.-]/g, '_').replace(/_+/g, '_');
  if (/^[0-9]/.test(alias)) alias = `_${alias}`;
  if (alias.length > 32) {
    const hash = createHash('sha256').update(domain).digest('hex').slice(0, 8);
    alias = `${alias.slice(0, 23).replace(/_+$/, '')}_${hash}`;
  }
  return alias;
}

/** A pack's id: its name and the place in the API it reads. */
export const idOf = (domain) => `${sourceIdOf(domain)}@https://${domain}`;

// --- Place names (the benchmark's place-name rule, benchmark/inventories/rules.mjs) -----

const GOVERNMENT_PREFIX =
  /^(?:the\s+)?(?:(?:city\s+and\s+county|city|town|village|county|state|commonwealth|borough|township|parish|municipality|district|province|region|republic|government)\s+of\s+(?:the\s+)?)/i;
const GENERIC = new Set(
  'open data opendata portal portals catalog catalogue hub site the of and for performance dashboard dashboards datos abiertos dados abertos donnees données ouvertes geoportal gis repository library platform official public government city town village county state commonwealth borough township parish municipality district province region national portale de del la le les di der die das satu dati aperti offene daten'.split(
    ' ',
  ),
);
function nameLead(name) {
  const head = name.split(/\s*[|:,(—–]\s*|\s+-\s+/)[0].trim();
  const words = head.split(/\s+/);
  const stop = words.findIndex((w, i) => i > 0 && GENERIC.has(w.toLowerCase()));
  return (stop === -1 ? words : words.slice(0, stop)).join(' ');
}
const stripGovernment = (text) => text.replace(GOVERNMENT_PREFIX, '').trim();

/** A row's place names, in order, distinct, each kept only if one of its
 *  words is not generic: the owner's name as given, the owner's name less a
 *  government's kind, and the lead of the portal's name less the same. When
 *  none is kept, the owner's name as given. */
export function placeNames(row) {
  const owner = row.owner_name.trim();
  const kept = [];
  for (const c of [owner, stripGovernment(owner), stripGovernment(nameLead(row.name.trim()))]) {
    if (!c || kept.includes(c)) continue;
    if (c.split(/\s+/).every((w) => GENERIC.has(w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')) || !/\p{L}/u.test(w))) continue;
    kept.push(c);
  }
  return kept.length > 0 ? kept : [owner];
}

// --- The template ----------------------------------------------------------------------

/** An owner as running text names it: "the" before a government's form
 *  ("City and County of", "City of", "Town of", "Village of", "County of",
 *  "State of", "Commonwealth of", "Borough of", "Township of", "Parish of",
 *  "Municipality of", "District of", "Government of": the forms
 *  GOVERNMENT_PREFIX lists, less "Province", "Region" and "Republic"), and a leading "The"
 *  lower-cased; any other owner as given. */
export function ownerPhrase(owner) {
  if (/^The\s/.test(owner)) return `the${owner.slice(3)}`;
  if (/^(?:City and County|City|Town|Village|County|State|Commonwealth|Borough|Township|Parish|Municipality|District|Government) of\s/.test(owner)) return `the ${owner}`;
  return owner;
}

/** The pack's routing lines from its row: directory fields only. */
export function templateLines(row) {
  const domain = row.id;
  const name = row.name.trim();
  const owner = ownerPhrase(row.owner_name.trim());
  return {
    displayName: name,
    description: `Open data that ${owner} publishes on its Socrata portal, ${name} (${domain}): the portal's catalog of datasets, searched and queried with the portal fixed to ${domain}. Covers this one portal only.`,
    freshness: `Live: queries reach ${domain} when they are made (a row fetched by its ID may be reused for up to five minutes); each dataset updates on its publisher's schedule.`,
    citation: `the dataset ID on ${domain} (for ${name})`,
  };
}

/**
 * The members a row's template text cannot be trusted for, each with why: a
 * read of the row must set each of them (the template guards).
 *   - a `name` holding " | " (a page title, not a portal's name): `displayName`;
 *   - an `owner_name` beginning "Unknown": `description`;
 *   - an `owner_type` of Academy or Business, or an owner beginning "State of"
 *     that the row marks `local`: `place.level`.
 */
export function readsRequired(row) {
  const required = [];
  if (row.name.includes(' | ')) required.push(['displayName', 'its name holds " | "']);
  if (/^Unknown/.test(row.owner_name.trim())) required.push(['description', 'its owner_name begins "Unknown"']);
  if (row.owner_type === 'Academy' || row.owner_type === 'Business') required.push(['place.level', `its owner_type is ${row.owner_type}`]);
  else if (/^State of\s/.test(row.owner_name.trim()) && row.government_level === 'local') required.push(['place.level', 'its owner begins "State of" and the row marks it local']);
  return required;
}

/** Each country a pack's `place.country` may name, in words. The place line
 *  refuses a country this table does not hold. */
export const COUNTRIES = Object.freeze({
  AU: 'Australia',
  CA: 'Canada',
  CO: 'Colombia',
  ES: 'Spain',
  GB: 'United Kingdom',
  IT: 'Italy',
  NL: 'Netherlands',
  NZ: 'New Zealand',
  US: 'United States',
});

/** The states of a country, by name, where the place line names a local
 *  pack's state: the state is the member of `place.names` this list holds. */
export const STATES = Object.freeze({
  US: Object.freeze(
    'Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|District of Columbia|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming|Puerto Rico|Guam|U.S. Virgin Islands|American Samoa|Northern Mariana Islands'.split('|'),
  ),
});

/** The words the place line writes for a state whose name alone is also a
 *  city's ("New York", New York City; "Washington", Washington, D.C.), as the
 *  state's own portals name it. `place.names` keeps the state's name. */
export const STATE_WORDS = Object.freeze({
  US: Object.freeze({ 'New York': 'New York State', Washington: 'Washington State' }),
});

const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The place line: the sentence a pack's description ends with, naming its
 * place from its `place` members, or '' when the description already names
 * all of it.
 *   - Tied to no one country (`country` multiple, or `level` international):
 *     "Place: <the first of place.names>, tied to no one country."
 *   - A `country` of unstated is refused, as a country `COUNTRIES` does not
 *     hold is refused.
 *   - Otherwise: "Place: [<state>, ]<country>.", the state for a local pack
 *     only (the member of place.names that is one of the country's states,
 *     in the words `STATE_WORDS` gives where it gives any), and the country
 *     from `COUNTRIES`.
 * A place the description already names is left out: a state written ", X",
 * "State of X", "Commonwealth of X" or "X State"; a country or region by its
 * words.
 */
export function placeLine(place, description) {
  const said = (pattern) => new RegExp(pattern, 'u').test(description);
  if (place.country === 'multiple' || place.level === 'international') {
    const region = place.names?.[0];
    if (typeof region !== 'string' || region === '') throw new Error(`${GENERATOR}: a place tied to no one country needs a body or region in place.names`);
    return said(`\\b${escapeRe(region)}\\b`) ? '' : `Place: ${region}, tied to no one country.`;
  }
  if (place.country === 'unstated') throw new Error(`${GENERATOR}: the place line refuses the country "unstated": state the country's code, or "multiple" for a place tied to no one country`);
  const country = COUNTRIES[place.country];
  if (country === undefined) throw new Error(`${GENERATOR}: the place line has no name for the country ${JSON.stringify(place.country)}; add it to COUNTRIES`);
  const parts = [];
  if (place.level === 'local') {
    const state = place.names.find((name) => (STATES[place.country] ?? []).includes(name));
    if (state !== undefined && !said(`(?:, |\\bState of |\\bCommonwealth of )${escapeRe(state)}\\b|\\b${escapeRe(state)} State\\b`)) parts.push(STATE_WORDS[place.country]?.[state] ?? state);
  }
  if (!said(`\\b${escapeRe(country)}\\b`)) parts.push(country);
  return parts.length > 0 ? `Place: ${parts.join(', ')}.` : '';
}

/** `pack` with its place line ended onto its description. */
export function withPlaceLine(pack) {
  const line = placeLine(pack.place, pack.description);
  return line === '' ? pack : { ...pack, description: `${pack.description} ${line}` };
}

/** One pack from its row, before any read: every member but `hash`. Its
 *  `categories` is empty, which no written pack's may be: a read sets them. */
export function templatePack(row, { socrata, pin, result, addedOn, refreshedOn, directory, version = '1.0' }) {
  const domain = row.id;
  const lines = templateLines(row);
  const level = LEVELS.has(row.government_level) ? row.government_level : 'unstated';
  return {
    kind: 'pack',
    id: idOf(domain),
    alias: aliasOf(domain),
    sourceId: sourceIdOf(domain),
    displayName: lines.displayName,
    description: lines.description,
    freshness: lines.freshness,
    base: socrata.id,
    basePins: [pin],
    filter: { portal: domain },
    api: { platform: 'socrata', host: domain },
    author: 'civic-ai-tools: the portal-pack template',
    version,
    prompt: { citation: lines.citation },
    place: { country: row.country, level, names: placeNames(row), portalDomain: domain },
    categories: [],
    provenance: {
      addedOn,
      from: 'portal-catalog',
      by: `${GENERATOR}, the portal-pack template over the portal directory's row ${domain} (${directory.path}: the website's ${directory.file} at ${directory.commit.slice(0, 12)}, blob ${directory.gitBlob.slice(0, 12)})`,
      sourceUrl: row.url,
    },
    generated: {
      refreshedOn,
      from: 'portal-catalog',
      sourceUrl: catalogUrl(domain),
      datasetCount: result.count,
      status: row.status,
    },
  };
}

const getPath = (entry, path) => path.split('.').reduce((value, key) => value?.[key], entry);
const setPath = (entry, path, value) => {
  const keys = path.split('.');
  const last = keys.pop();
  const holder = keys.reduce((value, key) => value[key], entry);
  holder[last] = structuredClone(value);
};

/** `pack` with `reads` applied in order, each recorded with what it moved. */
export function applyReads(pack, reads, domain) {
  const out = structuredClone(pack);
  const recorded = [];
  for (const [i, read] of reads.entries()) {
    const at = `reads.${domain}[${i}]`;
    if (typeof read?.by !== 'string' || read.by === '') throw new Error(`${GENERATOR}: ${at}.by is not a non-empty string`);
    if (typeof read.readOn !== 'string' || !DATE.test(read.readOn)) throw new Error(`${GENERATOR}: ${at}.readOn is not YYYY-MM-DD`);
    const set = read.set ?? {};
    if (set === null || typeof set !== 'object' || Array.isArray(set)) throw new Error(`${GENERATOR}: ${at}.set is not an object`);
    const changed = [];
    for (const [path, value] of Object.entries(set)) {
      if (!READABLE.includes(path)) throw new Error(`${GENERATOR}: ${at}.set names ${JSON.stringify(path)}; a read sets ${READABLE.join(', ')} only`);
      const text = (v) => typeof v === 'string' && v !== '';
      if (!(text(value) || (Array.isArray(value) && value.length > 0 && value.every(text)))) {
        throw new Error(`${GENERATOR}: ${at}.set.${path} is not a non-empty string or a non-empty list of them`);
      }
      if (JSON.stringify(getPath(out, path)) !== JSON.stringify(value)) changed.push(path);
      setPath(out, path, value);
    }
    recorded.push({ by: read.by, readOn: read.readOn, changed: changed.sort(byCodePoint) });
  }
  if (recorded.length > 0) out.provenance = { ...out.provenance, read: recorded };
  return out;
}

// --- The version -----------------------------------------------------------------------

/** Hold the seed to its form. */
export function checkSeed(seed) {
  const fail = (what) => {
    throw new Error(`${GENERATOR}: the seed's ${what}`);
  };
  if (seed?.form !== SEED_FORM) fail(`form is not ${SEED_FORM}`);
  if (typeof seed.version !== 'string' || !VERSION.test(seed.version)) fail('version is not YYYY-MM-DD.N');
  if (typeof seed.addedOn !== 'string' || !DATE.test(seed.addedOn)) fail('addedOn is not YYYY-MM-DD');
  if (typeof seed.entries !== 'string' || !DIGITS.test(seed.entries)) fail('entries is not a whole number');
  if (typeof seed.note !== 'string' || seed.note === '') fail('note is not a non-empty string');
  const d = seed.directory;
  if (typeof d?.path !== 'string' || typeof d.file !== 'string' || typeof d.commit !== 'string' || !SHA1.test(d.commit) || typeof d.gitBlob !== 'string' || !SHA1.test(d.gitBlob)) {
    fail('directory is not { path, file, commit, gitBlob }');
  }
  if (typeof seed.log?.path !== 'string' || typeof seed.log.sha256 !== 'string' || !SHA256.test(seed.log.sha256)) fail('log is not { path, sha256 }');
  if (!Array.isArray(seed.held) || !seed.held.every((p) => typeof p === 'string')) fail('held is not a list of paths');
  if (seed.reads === null || typeof seed.reads !== 'object' || Array.isArray(seed.reads)) fail('reads is not an object');
  if (seed.versions !== undefined) {
    if (seed.versions === null || typeof seed.versions !== 'object' || Array.isArray(seed.versions)) fail("versions is not an object of domains, each with its pack's version");
    for (const [domain, version] of Object.entries(seed.versions)) {
      if (typeof version !== 'string' || !PACK_VERSION.test(version)) fail(`versions.${domain} is not <major>.<minor>`);
    }
  }
  if (seed.exclude !== undefined) {
    const text = (v) => typeof v === 'string' && v !== '';
    const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
    if (!Array.isArray(seed.exclude) || seed.exclude.length === 0) fail('exclude is not a non-empty list of rules');
    const names = new Set();
    seed.exclude.forEach((x, i) => {
      const at = `exclude[${i}]`;
      if (!object(x) || !text(x.name) || !text(x.rule)) fail(`${at} is not { name, rule, pattern?, domains, keeps? }`);
      if (names.has(x.name)) fail(`${at}.name ${JSON.stringify(x.name)} names an earlier rule`);
      names.add(x.name);
      if (x.pattern !== undefined) {
        if (!text(x.pattern)) fail(`${at}.pattern is not a non-empty string`);
        try {
          new RegExp(x.pattern, 'u');
        } catch {
          fail(`${at}.pattern is not a regular expression`);
        }
      }
      if (!object(x.domains) || Object.keys(x.domains).length === 0 || !Object.values(x.domains).every(text)) {
        fail(`${at}.domains is not an object of domains, each with its reason`);
      }
      if (x.keeps !== undefined) {
        const listed = Object.keys(x.domains).sort(byCodePoint);
        if (!object(x.keeps) || !Object.values(x.keeps).every(text) || JSON.stringify(Object.keys(x.keeps).sort(byCodePoint)) !== JSON.stringify(listed)) {
          fail(`${at}.keeps does not name, for each listed domain, the host kept in its place`);
        }
      }
    });
  }
}

/**
 * The domains the seed's `exclude` rules leave out, each with its reason.
 * Every listed domain is one of `domains`; no domain is listed by two rules;
 * a rule with a `pattern` lists exactly the domains the pattern finds; a rule
 * with `keeps` names, for each domain it leaves out, the host kept in its
 * place, which is one of `domains` and left out by no rule.
 */
export function excluded(seed, domains) {
  const left = new Map();
  if (seed.exclude === undefined) return left;
  for (const x of seed.exclude) {
    const listed = Object.keys(x.domains);
    const unknown = listed.filter((domain) => !domains.includes(domain));
    if (unknown.length > 0) throw new Error(`${GENERATOR}: the seed's rule ${x.name} excludes ${unknown.join(', ')}, which the directory does not list`);
    if (x.pattern !== undefined) {
      const pattern = new RegExp(x.pattern, 'u');
      const found = domains.filter((domain) => pattern.test(domain));
      const unlisted = found.filter((domain) => !listed.includes(domain));
      const unfound = listed.filter((domain) => !found.includes(domain));
      if (unlisted.length > 0 || unfound.length > 0) {
        throw new Error(`${GENERATOR}: the seed's rule ${x.name}: its pattern and its domains differ: the pattern finds ${unlisted.join(', ') || 'none'} unlisted; it does not find ${unfound.join(', ') || 'none'} listed`);
      }
    }
    for (const domain of listed) {
      if (left.has(domain)) throw new Error(`${GENERATOR}: the seed excludes ${domain} by two rules`);
      left.set(domain, x.domains[domain]);
    }
  }
  for (const x of seed.exclude) {
    for (const [domain, kept] of Object.entries(x.keeps ?? {})) {
      if (!domains.includes(kept)) throw new Error(`${GENERATOR}: the seed's rule ${x.name} keeps ${kept} in place of ${domain}, and the directory does not list ${kept}`);
      if (left.has(kept)) throw new Error(`${GENERATOR}: the seed's rule ${x.name} keeps ${kept} in place of ${domain}, and a rule excludes ${kept}`);
    }
  }
  return left;
}

/**
 * The version, and its ranking (for the table and the report).
 *
 * - `inventory`: the parsed inventory file;
 * - `directoryBytes`: the directory copy's bytes;
 * - `logBytes`: the live-check log's bytes;
 * - `seed`: the parsed seed;
 * - `held`: the parsed held entries, in the seed's order;
 * - `capture`: the parsed Socrata capture (the Socrata entry's toolsRef.fixture);
 * - `router`: `{ packHash, mcpToolSchemaSha256, canonicalJson, sha256Hex }`.
 */
export function generateVersion({ inventory, directoryBytes, logBytes, seed, held, capture, router }) {
  checkSeed(seed);
  const found = digests(directoryBytes).gitBlob;
  if (found !== seed.directory.gitBlob) throw new Error(`${GENERATOR}: the directory copy's git blob hash is ${found}; the seed names ${seed.directory.gitBlob}`);
  const logSha256 = createHash('sha256').update(logBytes).digest('hex');
  if (logSha256 !== seed.log.sha256) throw new Error(`${GENERATOR}: the log's SHA-256 is ${logSha256}; the seed names ${seed.log.sha256}`);

  const rows = JSON.parse(Buffer.from(directoryBytes).toString('utf8'));
  const domains = candidates(rows);
  const rowOf = new Map(rows.filter((row) => domains.includes(row?.id) && row.country === 'US' && row.status === 'active').map((row) => [row.id, row]));

  const log = JSON.parse(Buffer.from(logBytes).toString('utf8'));
  if (log?.form !== LOG_FORM) throw new Error(`${GENERATOR}: the log's form is not ${LOG_FORM}`);
  if (log.directory?.gitBlob !== seed.directory.gitBlob) throw new Error(`${GENERATOR}: the log checked the directory ${log.directory?.gitBlob}; the seed names ${seed.directory.gitBlob}`);
  const logged = Array.isArray(log.results) ? log.results.map((r) => r?.domain) : [];
  if (JSON.stringify(logged) !== JSON.stringify(domains)) throw new Error(`${GENERATOR}: the log's domains are not the directory's ${domains.length}, in order`);
  if (typeof log.startedAt !== 'string' || !DATE.test(log.startedAt.slice(0, 10))) throw new Error(`${GENERATOR}: the log's startedAt is not a UTC time`);
  const resultOf = new Map(log.results.map((r) => [r.domain, r]));

  const heldIds = new Set(held.map((entry) => entry.id));
  const kept = inventory.entries.filter((entry) => !(entry.kind === 'pack' && entry.provenance?.from === 'portal-catalog') && !heldIds.has(entry.id));
  const socrata = kept.find((entry) => entry.kind === 'server' && entry.serverType === 'socrata' && entry.sourceId === 'socrata');
  if (!socrata) throw new Error(`${GENERATOR}: the inventory holds no Socrata server entry (sourceId socrata)`);
  const tool = (name) => {
    const t = capture.tools.find((x) => x.name === name);
    if (!t) throw new Error(`${GENERATOR}: the Socrata capture lists no ${name}`);
    return t;
  };
  const pin = {
    serverName: capture.initialize.serverInfo.name,
    serverVersion: capture.initialize.serverInfo.version,
    tools: Object.fromEntries(socrata.toolsRef.toolNames.map((name) => [name, router.mcpToolSchemaSha256(tool(name))])),
  };

  const left = excluded(seed, domains);
  const ranked = domains
    .filter((domain) => !left.has(domain) && passes(resultOf.get(domain)))
    .sort((a, b) => {
      const ca = BigInt(resultOf.get(a).count);
      const cb = BigInt(resultOf.get(b).count);
      return ca > cb ? -1 : ca < cb ? 1 : byCodePoint(a, b);
    });
  const fixed = kept.length + held.length;
  const room = Number(seed.entries) - fixed;
  if (room < 0) throw new Error(`${GENERATOR}: the kept and held entries are ${fixed}, more than the seed's ${seed.entries}`);
  if (ranked.length < room) throw new Error(`${GENERATOR}: ${ranked.length} domains passed the live check; the version needs ${room}`);
  const taken = ranked.slice(0, room);

  for (const domain of Object.keys(seed.reads)) {
    if (!taken.includes(domain)) throw new Error(`${GENERATOR}: the seed reads ${domain}, which the cut did not take`);
  }
  for (const domain of Object.keys(seed.versions ?? {})) {
    if (!taken.includes(domain)) throw new Error(`${GENERATOR}: the seed states a version for ${domain}, which the cut did not take`);
  }
  const refreshedOn = log.startedAt.slice(0, 10);
  const packs = taken.map((domain) => {
    const draft = templatePack(rowOf.get(domain), { socrata, pin, result: resultOf.get(domain), addedOn: seed.addedOn, refreshedOn, directory: seed.directory, version: seed.versions?.[domain] });
    const reads = seed.reads[domain] ?? [];
    for (const [member, why] of readsRequired(rowOf.get(domain))) {
      if (!reads.some((r) => Object.hasOwn(r?.set ?? {}, member))) {
        throw new Error(`${GENERATOR}: ${domain}: ${why}, so a read must set ${member}, and none does`);
      }
    }
    if (!reads.some((r) => Object.hasOwn(r?.set ?? {}, 'categories'))) {
      throw new Error(`${GENERATOR}: ${domain}: the template gives no categories, so a read must set categories, and none does`);
    }
    const read = withPlaceLine(applyReads(draft, reads, domain));
    const { provenance, generated, ...covered } = read;
    return { ...covered, hash: router.packHash(read), provenance, generated };
  });

  const entries = [...kept, ...held, ...packs];
  for (const member of ['id', 'sourceId', 'alias']) {
    const seen = new Map();
    for (const entry of entries) {
      if (seen.has(entry[member])) throw new Error(`${GENERATOR}: ${member} ${JSON.stringify(entry[member])} is stated by ${seen.get(entry[member])} and ${entry.sourceId}`);
      seen.set(entry[member], entry.sourceId);
    }
  }
  const doc = { schema: inventory.schema, id: inventory.id, version: seed.version, note: seed.note, entries };
  const ranking = domains
    .map((domain) => ({ domain, result: resultOf.get(domain), row: rowOf.get(domain) }))
    .sort((a, b) => {
      const pa = ranked.indexOf(a.domain);
      const pb = ranked.indexOf(b.domain);
      if (pa !== -1 || pb !== -1) return pa === -1 ? 1 : pb === -1 ? -1 : pa - pb;
      return b.row.dataset_count - a.row.dataset_count || byCodePoint(a.domain, b.domain);
    })
    .map(({ domain, result, row }) => ({
      rank: ranked.includes(domain) ? String(ranked.indexOf(domain) + 1) : '',
      domain,
      directoryCount: String(row.dataset_count),
      logCount: result.count ?? '',
      verdict: passes(result) ? 'answered' : `refused: ${result.reason ?? result.verdict}`,
      taken: taken.includes(domain) ? 'taken' : left.has(domain) ? `excluded: ${left.get(domain)}` : '',
    }));
  return { doc, sha256: router.sha256Hex(router.canonicalJson(doc)), ranking, taken };
}

/** The file's bytes: two-space JSON and a closing newline, the form of the
 *  versions before it. */
export const serialize = (doc) => `${JSON.stringify(doc, null, 2)}\n`;

/** The ranking as tab-separated lines, a header first. */
export const rankingTable = (ranking) =>
  [['rank', 'domain', 'directoryCount', 'logCount', 'verdict', 'taken'].join('\t'), ...ranking.map((r) => [r.rank, r.domain, r.directoryCount, r.logCount, r.verdict, r.taken].join('\t'))].join('\n') + '\n';

/** The inputs a seed names, read from `root`. */
export function readInputs(seedPath, root = REPO) {
  const read = (path) => readFileSync(resolve(root, path));
  const seed = JSON.parse(readFileSync(resolve(root, seedPath), 'utf8'));
  checkSeed(seed);
  const inventory = JSON.parse(read('inventory/civic-inventory.json').toString('utf8'));
  const socrata = inventory.entries.find((entry) => entry.kind === 'server' && entry.sourceId === 'socrata');
  return {
    inventory,
    directoryBytes: read(seed.directory.path),
    logBytes: read(seed.log.path),
    seed,
    held: seed.held.map((path) => JSON.parse(read(path).toString('utf8'))),
    capture: JSON.parse(read(socrata?.toolsRef?.fixture ?? 'packages/civic-typed-router/src/__fixtures__/socrata-tools.json').toString('utf8')),
  };
}

export function parseArgs(argv) {
  const out = { out: 'inventory', check: false };
  for (let i = 0; i < argv.length; i += 1) {
    const name = argv[i];
    if (name === '--check') {
      out.check = true;
      continue;
    }
    const value = argv[i + 1];
    if (!['--seed', '--out', '--table'].includes(name) || value === undefined || value.startsWith('--')) {
      throw new Error(`${GENERATOR}: usage: --seed <seed.json> [--out <dir>] [--check] [--table <file.tsv>] (at ${JSON.stringify(name)})`);
    }
    out[name.slice(2)] = value;
    i += 1;
  }
  if (!out.seed) throw new Error(`${GENERATOR}: --seed is required`);
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const router = await import('@typedstandards/civic-typed-router');
  const { doc, sha256, ranking, taken } = generateVersion({ ...readInputs(args.seed), router });
  const outDir = resolve(REPO, args.out);
  const files = [
    [join(outDir, 'civic-inventory.json'), serialize(doc)],
    [join(outDir, 'civic-inventory.json.sha256'), `${sha256}\n`],
  ];
  if (args.check) {
    const differ = files.filter(([path, text]) => {
      try {
        return readFileSync(path, 'utf8') !== text;
      } catch {
        return true;
      }
    });
    for (const [path] of differ) console.error(`${GENERATOR}: ${path} is not what the seed generates`);
    if (differ.length > 0) process.exit(1);
    console.log(`${GENERATOR}: the version ${doc.version} is what the seed generates (${doc.entries.length} entries, ${taken.length} portal packs).`);
    return;
  }
  for (const [path, text] of files) writeFileSync(path, text);
  if (args.table) writeFileSync(resolve(REPO, args.table), rankingTable(ranking));
  console.log(`${GENERATOR}: wrote the version ${doc.version}: ${doc.entries.length} entries, ${taken.length} portal packs; sha256 ${sha256}.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    await main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
