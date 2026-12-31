// The civic text around the source blocks: the intro, the cross-source
// preamble and the outro; and the directory's heading and paragraph. Core
// joins them; every sentence is here.
//
// Moved from the reference website at 3a0c894,
// `src/lib/mcp/socrata-skill.ts:462-590`.
//
// The preamble and the outro are composed from the offered entries (F4): each
// entry brings its own preamble entry and citation, and an entry that brings
// none (a fourth source) gets them composed from its `displayName` and
// `description`. The three civic sources' texts below are kept byte for byte,
// with every tool they name going through the view.

import { BARE_VIEW } from '../core/alias.ts';
import type { DirectoryFrame, FindSourceResultText, FindSourceToolText, LoadSourceToolText } from '../core/directory.ts';
import type { SourceView } from '../core/types.ts';
import { CKAN_BOSTON_RULE } from './ckan-words.ts';

/** The civic source ids, as the website's registry keys them. */
export type SourceId = 'socrata' | 'data-commons' | 'boston-opencontext';

/** Every civic source, in the order the prompt names them. */
export const ALL_SOURCES: readonly SourceId[] = ['socrata', 'data-commons', 'boston-opencontext'];

/** The ids the outro has a citation for: the three, and City Record's pack,
 *  which the router offers wherever Socrata is (since 0.8.0). */
export type CitedSourceId = SourceId | 'nyc-record';

/** `table[sourceId]`, or a refusal naming the id: an `Error` whose message
 *  holds the id in double quotes, the shape of the reference website's
 *  guard. So no helper here writes `undefined` into a prompt. */
function lookUp<T>(table: Readonly<Record<string, T>>, sourceId: string, what: string, whose: string): T {
  if (!Object.hasOwn(table, sourceId)) {
    throw new Error(`${what}: "${sourceId}" is not one of ${Object.keys(table).join(', ')}; ${whose}`);
  }
  return table[sourceId]!;
}

/** A `Tools:` list: each name through the view, comma-separated. */
const toolsList = (view: SourceView, sourceId: string, names: readonly string[]): string =>
  names.map((name) => view.toolName(sourceId, name)).join(', ');

/** Each civic source's numbered entry in the cross-source preamble, in a
 *  view. */
const PREAMBLE_ENTRIES: Record<SourceId, (view: SourceView) => string> = {
  socrata: (view) =>
    `**Socrata open data portals** — city operational data such as 311 requests, building permits, inspections, crime, housing violations, payroll, and licenses. Covers NYC, Chicago, SF, Seattle, LA, and hundreds of other portals — but not Boston. Where an NYC 311 source is listed, use that source for how to report a problem, one request's status and 311 requests in one New York City community or Council district; otherwise use this one for 311 data. Tools: ${toolsList(view, 'socrata', ['get_data'])}.`,
  'data-commons': (view) =>
    `**Google Data Commons** — authoritative federal and international statistical data from the U.S. Census Bureau (ACS, Decennial), BLS, CDC, Department of Education, EPA, and other official agencies. Where a U.S. Census Bureau source is listed, use that source for Census figures; otherwise use Data Commons. If that source is unavailable for this question, use Data Commons for them and say so. Tools: ${toolsList(view, 'data-commons', ['resolve_entities', 'search_indicators', 'get_observations'])}.`,
  'boston-opencontext': (view) =>
    `**Boston OpenContext** — the City of Boston's CKAN-native open-data MCP, fronting data.boston.gov. 311, permits, crime, inspections, property, elections, schools, parcels, and neighborhoods for Boston specifically. Tools: ${toolsList(view, 'boston-opencontext', ['ckan__search_datasets', 'ckan__get_dataset', 'ckan__query_data', 'ckan__get_schema', 'ckan__execute_sql', 'ckan__aggregate_data'])}.`,
};

/** A civic source's preamble entry (without its number), in `view`. */
export function civicPreambleEntry(sourceId: SourceId, view: SourceView = BARE_VIEW): string {
  return lookUp(PREAMBLE_ENTRIES, sourceId, "civicPreambleEntry has the three code sources' entries only", "another source's entry is its manifest entry's")(view);
}

/** The ids a preamble rule routes to: the three code sources, the hosted CKAN
 *  server (since 0.12.0; in 0.11.0, the Boston pack over it), and four
 *  sources loaded from the inventory's data. */
type RuleSourceId = SourceId | 'ckan-server' | ListedRuleSourceId;

/** The ids a rule reads from the listed sources too, not from the composed
 *  ones alone: the U.S. Census server (since 0.15.0), and NYC 311, the NYC
 *  Council and the NY Data Registry (since 0.16.0). */
const LISTED_RULE_SOURCES = ['us-census', 'nyc-311', 'nyc-council', 'ny-data-registry'] as const;
type ListedRuleSourceId = (typeof LISTED_RULE_SOURCES)[number];

/** The preamble's source-selection rules, in order. A rule is stated when the
 *  source it routes to is offered, the source in `when` is offered too, and
 *  the source in `unless` is not; the last rule names none and is always
 *  stated. Offered means composed: the source has an entry in the preamble.
 *  For `LISTED_RULE_SOURCES` it means composed or listed: the in-loop prompt
 *  lists its whole directory and composes only the loaded sources, and Data
 *  Commons' entry says to use a U.S. Census Bureau source where one is listed,
 *  Socrata's to use an NYC 311 source where one is listed.
 *
 *  Since 0.12.0 the CKAN server's Boston rule leads (in 0.11.0, the Boston
 *  pack's), and Boston OpenContext's is stated only when the server is not
 *  offered. Since 0.15.0, with the U.S. Census server offered, Census figures
 *  are its, and Data Commons' rule names what is left, and (since hub issue
 *  418) Census figures too when that source is unavailable for a question.
 *  Since 0.16.0 NYC 311, the NYC Council and the NY Data Registry have a rule
 *  each, and with NYC 311 offered Socrata's rule names the 311 analysis left
 *  to it. With none of these offered every rule line is 0.10.0's. */
const PREAMBLE_RULES: ReadonlyArray<{ routesTo?: RuleSourceId; when?: RuleSourceId; unless?: RuleSourceId; text: string }> = [
  { routesTo: 'ckan-server', text: CKAN_BOSTON_RULE },
  { routesTo: 'boston-opencontext', unless: 'ckan-server', text: '- **Boston civic questions** → Boston OpenContext. Boston is not on Socrata.' },
  { routesTo: 'socrata', when: 'nyc-311', text: '- **Other-city civic questions** (NYC, Chicago, SF, Seattle, LA, ...), **and 311 analysis the NYC 311 source does not cover** → Socrata.' },
  { routesTo: 'socrata', unless: 'nyc-311', text: '- **Other-city civic questions** (NYC, Chicago, SF, Seattle, LA, ...) → Socrata.' },
  { routesTo: 'nyc-311', text: '- **Reporting a problem to NYC 311, the status of one NYC 311 request, and NYC 311 requests in one community or City Council district** → the NYC 311 source.' },
  { routesTo: 'nyc-council', text: '- **New York City Council bills, votes, meetings and members** → the NYC Council source.' },
  { routesTo: 'ny-data-registry', text: "- **Which portal publishes a New York dataset** → the NY Data Registry, then the portal's own source for the data itself." },
  { routesTo: 'us-census', text: '- **U.S. Census Bureau figures** (population, income, poverty, housing, educational attainment, commuting, health insurance coverage) for U.S. geographies → the U.S. Census Bureau source.' },
  { routesTo: 'data-commons', when: 'us-census', text: '- **Labor, health, environment, education outcomes** for any geography, **and international series** → Data Commons. **U.S. Census Bureau figures too, if the U.S. Census Bureau source is unavailable for this question.**' },
  { routesTo: 'data-commons', unless: 'us-census', text: '- **Demographics, poverty, income, education, health, labor, environment** for any geography → Data Commons.' },
  { text: '- **Multi-source equity questions** that join operational data against demographic context → plan a multi-step analysis, attribute each figure to its source, and mind geography alignment (Boston neighborhoods and city council districts are not standard census geographies — state the mismatch rather than silently imputing).' },
];

const SOURCE_COUNT_WORDS = ['NO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN'];

/** The count the preamble states: a word up to ten, then the numeral. */
export function sourceCountWord(count: number): string {
  return SOURCE_COUNT_WORDS[count] ?? String(count);
}

/** One source as the preamble and the outro name it. */
export interface PromptSource {
  readonly sourceId: string;
  /** Its preamble entry, without the number. */
  readonly preambleEntry: string;
  /** What the outro asks the model to cite for it. */
  readonly citation: string;
}

/**
 * The cross-source preamble for exactly these sources, in order: one numbered
 * entry per source, and the selection rules (`PREAMBLE_RULES`) they call for.
 *
 * `listed` (since 0.15.0) is the source ids the prompt lists outside the
 * preamble: the in-loop prompt's directory. Only `LISTED_RULE_SOURCES` are
 * read from it: listed there, such a source's own rule is stated; with
 * `us-census` listed, Data Commons' rule, and with `nyc-311` listed,
 * Socrata's, where that source is one of `sources`, names what is left. No id
 * in it adds an entry or moves another source's rule. Absent, the rules read
 * `sources` alone.
 */
export function composePreamble(sources: readonly Pick<PromptSource, 'sourceId' | 'preambleEntry'>[], listed: readonly string[] = []): string {
  const ids = sources.map((source) => source.sourceId);
  const offered = (id: RuleSourceId): boolean => ids.includes(id) || (LISTED_RULE_SOURCES.some((read) => read === id) && listed.includes(id));
  const entries = sources.map((source, i) => `${i + 1}. ${source.preambleEntry}`);
  const rules = PREAMBLE_RULES.filter(
    (rule) =>
      (rule.routesTo === undefined || offered(rule.routesTo)) &&
      (rule.when === undefined || offered(rule.when)) &&
      (rule.unless === undefined || !offered(rule.unless)),
  ).map((rule) => rule.text);
  return `You have access to ${sourceCountWord(sources.length)} MCP data sources through the tools below.

${entries.join('\n')}

Source selection rules:
${rules.join('\n')}

See the Cross-source decision logic section in the Data Commons guidance below for the join pattern.`;
}

/**
 * The cross-source preamble for exactly these civic sources, in the bare
 * view: one numbered entry per source, and the selection rules that route to
 * a source listed. Every line it can produce is a line of
 * `CROSS_SOURCE_PREAMBLE` except the first, which states the count.
 *
 * It composes the three code sources' entries only (`ALL_SOURCES`). A pack's
 * entry and a hosted source's are the router's, composed by `composePrompt`
 * from the manifest; such an id is refused by name (since 0.9.0), as the
 * reference website's own guard refuses it, rather than written as
 * `undefined`.
 */
export function crossSourcePreamble(sources: readonly SourceId[]): string {
  return composePreamble(
    sources.map((sourceId) => ({
      sourceId,
      preambleEntry: lookUp(PREAMBLE_ENTRIES, sourceId, "crossSourcePreamble composes the three code sources' entries only", "its entry is the router's")(BARE_VIEW),
    })),
  );
}

/** The preamble with every source this codebase has — what an instance that
 *  configures every optional source sends. */
export const CROSS_SOURCE_PREAMBLE = crossSourcePreamble(ALL_SOURCES);

/** The opening block, stating today's date (`YYYY-MM-DD`, the consumer's). */
export const introFor = (today: string): string =>
  `You are a helpful assistant with access to civic and statistical data via MCP tools.

Today's date is ${today}. Always use this as the current date for interpreting relative time expressions like "last year" or "past two months."`;

/** What the outro asks the model to cite, per civic source, and for City
 *  Record's pack (its inventory entry's `prompt.citation`, which the mirror
 *  in `./nyc-record.ts` reads from here). */
const OUTRO_CITATIONS: Record<CitedSourceId, string> = {
  socrata: 'the dataset ID (for Socrata)',
  'data-commons': 'the variable DCID + source dataset (for Data Commons)',
  'boston-opencontext': 'the resource UUID + dataset title (for Boston OpenContext)',
  'nyc-record': 'the agency, notice type and publication date of each notice (for The City Record)',
};

/** A civic source's outro citation. Refuses, by name, an id with none. */
export function civicCitation(sourceId: CitedSourceId): string {
  return lookUp(OUTRO_CITATIONS, sourceId, 'civicCitation has a citation for these only', "another source's citation is its manifest entry's");
}

/** The closing instruction, citing these, in order. */
export function composeOutro(citations: readonly string[]): string {
  const list =
    citations.length <= 2
      ? citations.join(' or ')
      : `${citations.slice(0, -1).join(', ')}, or ${citations[citations.length - 1]}`;
  return `When you get results, summarize clearly and cite ${list}.`;
}

/** The closing instruction, citing exactly these civic sources, City
 *  Record's pack among them where listed. Refuses, by name, an id it has no
 *  citation for (since 0.9.0; before, such an id was cited as `undefined`,
 *  or as nothing). */
export function outroFor(sources: readonly CitedSourceId[]): string {
  return composeOutro(sources.map((sourceId) => lookUp(OUTRO_CITATIONS, sourceId, 'outroFor cites these only', "another source's citation is its manifest entry's")));
}

// --- The directory (ADR-0037) ---------------------------------------------------

/** The heading above the directory's paragraph. */
export const DIRECTORY_HEADING = '## Data sources';

/** The directory's paragraph: R5's, with its one sentence about the load
 *  result stating where a loaded source's tools and guidance arrive (the
 *  next turn's tools, and this system prompt). The quote test of 2026-10-19
 *  measured this text as shape S2. */
export const DIRECTORY_PARAGRAPH =
  'The data sources below are available to you, but none of their tools are loaded yet. To use a source, call `load_source` with its alias; its tools are added for your next turn, and its guidance then appears in this system prompt. Load every source the question needs; you may call `load_source` more than once. If the question needs no data, answer without loading anything.';

/** The label before each directory line's freshness. */
export const DIRECTORY_FRESHNESS_LABEL = 'Freshness:';

/** The civic directory frame for `today` (`YYYY-MM-DD`): the same intro as
 *  the composed prompt, the heading and the paragraph. No outro. */
export function directoryFrameFor(today: string): DirectoryFrame {
  return {
    intro: introFor(today),
    heading: DIRECTORY_HEADING,
    paragraph: DIRECTORY_PARAGRAPH,
    freshnessLabel: DIRECTORY_FRESHNESS_LABEL,
  };
}

/** The first-step tool's text: R5's frozen `load_source` schema's, byte for
 *  byte. */
export const LOAD_SOURCE_TOOL_TEXT: LoadSourceToolText = Object.freeze({
  description:
    "Load one data source from the directory in the system prompt, by its alias. The source's tools and guidance are added to this conversation, and you can call those tools on your next turn. Call it once per source; call it more than once to load several sources.",
  aliasDescription: 'The alias of the source to load, exactly as the directory lists it.',
});

/** The search tool's text (since 0.10.0): S1's `find_source` (the hub's
 *  `benchmark/runner/texts.mjs`), byte for byte. "Up to 10" is
 *  `SEARCH_DEFAULT_TOP`; "adds them to the directory and to load_source's
 *  choices" is the consumer's to make true, by adding the hits to the
 *  selection it passes for the next request. */
export const FIND_SOURCE_TOOL_TEXT: FindSourceToolText = Object.freeze({
  description:
    "Search every source this assistant can load, including sources the directory does not list, by what they hold and where. Returns up to 10 sources, best match first, and adds them to the directory and to load_source's choices for your next turn. Use it when no source in the directory fits the question.",
  queryDescription: 'The records the question needs and the place they are for, in a few words.',
});

/** What a `find_source` call returns (since 0.10.0): S1's three texts, byte
 *  for byte. `found` for a search with hits (their aliases, best first),
 *  `none` for one without, and `limit` for a call after `FIND_SOURCE_LIMIT`
 *  (two) searches, which runs no search: "at most twice" is that limit. */
export const FIND_SOURCE_RESULT_TEXT: FindSourceResultText = Object.freeze({
  found: (aliases: readonly string[]) =>
    `Found ${aliases.length} ${aliases.length === 1 ? 'source' : 'sources'}, best match first: ${aliases.map((a) => `\`${a}\``).join(', ')}. Each is now listed in the directory in the system prompt, and load_source accepts its alias on your next turn.`,
  none: 'No source matched that search. The directory is unchanged.',
  limit: 'The search limit for this question is reached: find_source runs at most twice. Load a source from the directory, or answer without one.',
});
