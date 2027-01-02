// The Google Data Commons source: its tool schemas, its guidance block and the
// embedded Data Commons guidance.
//
// Moved from the reference website at 3a0c894, and brought up to its text and
// schemas at d1919a8 (places by name, website #578; only the arguments the
// server reads, website #579): the schemas from
// `src/lib/mcp/tools.ts:150-264`, the guidance from
// `src/lib/mcp/data-commons-skill.ts:21-131`, and the registry entry's text
// from `src/lib/mcp/socrata-skill.ts:610-619`.
//
// Then moved to the hosted server's v2 tool surface (hub issue 255): the
// server behind the unversioned /mcp route serves v2 (datacommonsorg/mixer at
// f9d6832, `internal/server/mcp/version.go`, `DefaultVersionID = "v2"`), whose
// input schemas set `additionalProperties: false` and name none of the v1
// arguments (`variable_dcid`, `place_dcid`, `places`). The
// entry offers three of its four tools, `resolve_entities`,
// `search_indicators` and `get_observations` (ruling D1 = A; not
// `get_variable_metadata`), each with exactly the arguments the server reads:
// `data-commons-v2.test.ts` holds them to `__fixtures__/data-commons-tools.json`,
// the server's own `tools/list` read on 2026-12-18. The descriptions are the
// router's, naming each tool through the view.
//
// The guidance names the instance's publication host. The website read it
// from its environment when the module loaded; here it is the consumer's
// input (`CivicGuidanceContext.publicationHost`), and the text is built per
// call. With no host, the mention is left out, as before.

import { BARE_VIEW } from '../core/alias.ts';
import type { FunctionToolSchema, SourceView } from '../core/types.ts';
import type { CivicGuidanceContext, CivicManifestEntry } from './context.ts';
import { civicCitation, civicPreambleEntry } from './prompt-frame.ts';
import {
  DATA_COMMONS_ADDRESS_VARIABLE,
  DATA_COMMONS_DEFAULT_ADDRESS,
  DATA_COMMONS_KEY_VARIABLE,
} from './env.ts';

/** The Data Commons source's id, as the website's registry keys it. */
const SOURCE_ID = 'data-commons';

/** A Data Commons tool's name in `view`. */
const namer =
  (view: SourceView) =>
  (name: string): string =>
    view.toolName(SOURCE_ID, name);

// --- Google Data Commons MCP (US demographic + federal statistical data) ---
// Three-tool path: resolve place names to DCIDs with `resolve_entities`, find
// variables for those DCIDs with `search_indicators`, then get observed values
// with `get_observations`. Tools hit the hosted endpoint at
// https://api.datacommons.org/mcp. Full aggregation-semantics guidance
// (variable DCIDs, place hierarchies, vintage, margins of error) lives in the
// skill prompt, not the tool descriptions.
export function dataCommonsTools(view: SourceView = BARE_VIEW): FunctionToolSchema[] {
  const d = namer(view);
  return [
    {
      type: 'function',
      function: {
        name: d('resolve_entities'),
        description: `Resolve place and other entity names (countries, states, counties, cities, schools, organizations) to Google Data Commons DCIDs (Data Commons identifiers).

Call this first for every place the question names: ${d('search_indicators')} and ${d('get_observations')} take entity DCIDs in entity_dcids, never names, and a guessed DCID silently returns wrong data or none.

Write each name fully qualified, with its type word and parent places: "Cook County, Illinois, United States", not "Cook". Each name returns up to 3 candidates (dcid, name, types); check the name and type before using a DCID. An empty dcid means the name was not resolved.

For the places inside a place (every county of a state, every tract of a county), resolve only the parent and set child_entity_type_hints. The result's candidate_child_entity_types gives a child_entity_type_dcid (e.g. "County") to pass, with the parent's DCID, to ${d('search_indicators')} and ${d('get_observations')}. Do not resolve the children one by one.

Examples:
- { "entities": [{ "name": "Cook County, Illinois, United States", "entity_type_hints": ["county"] }] }
- { "entities": [{ "name": "New York State, United States", "child_entity_type_hints": ["county"] }] }  // for its counties`,
        parameters: {
          type: 'object',
          properties: {
            entities: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: {
                    type: 'string',
                    description: 'Fully qualified name with its type word and parent places, e.g. "Cook County, Illinois, United States", "New York City, New York, United States".',
                  },
                  entity_type_hints: {
                    type: 'array',
                    items: { type: 'string' },
                    description: 'Optional: the one specific type of the entity, e.g. ["county"], ["state"], ["public school"].',
                  },
                  child_entity_type_hints: {
                    type: 'array',
                    items: { type: 'string' },
                    description: 'Optional: up to 3 terms, most specific first, for the type of the places inside this one, e.g. ["county"] or ["census tract"]; pair a local term with its administrative level (e.g. ["county", "administrative area 1"]). The result then lists candidate_child_entity_types.',
                  },
                },
                required: ['name'],
                additionalProperties: false,
              },
              description: 'Entities to resolve, up to 20 per call.',
            },
          },
          required: ['entities'],
          additionalProperties: false,
        },
      },
    },
    {
      type: 'function',
      function: {
        name: d('search_indicators'),
        description: `Find the statistical variables (indicators) and topics in Google Data Commons that match one concept — the knowledge graph aggregating US Census Bureau (ACS, Decennial), BLS, CDC, Department of Education, EPA, and many international statistical sources.

Use this before ${d('get_observations')} whenever you do not already have the exact variable DCID from an earlier result: a guessed variable DCID silently returns wrong data.

- query: one concept per call (e.g. "median household income"); for a question with several concepts, make one call per concept. Results are the closest matches, returned even when none fits, so compare their names against the question.
- entity_dcids: the place DCIDs from ${d('resolve_entities')}, so only variables with data for at least one of them are returned (entities_with_data shows which). Pass them for any question about specific places, and do not retry without them when nothing fits.
- topic_dcids: topics to browse (e.g. an earlier result's member_topics), in place of query; never both. With neither, the top-level topics are listed.
- child_entity_type_dcid: for the places inside a place, pass the parent as the only DCID in entity_dcids and a type from ${d('resolve_entities')}' candidate_child_entity_types.

Each variable_candidates row carries observation_properties; variables that share them can go to ${d('get_observations')} in one call.

Examples:
- { "query": "median household income", "entity_dcids": ["geoId/17031"] }  // Cook County, Illinois
- { "query": "population", "entity_dcids": ["geoId/36"], "child_entity_type_dcid": "County" }  // the counties of New York State`,
        parameters: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'One concept, e.g. "median household income", "poverty rate", "asthma prevalence". Not with topic_dcids.',
            },
            topic_dcids: {
              type: 'array',
              items: { type: 'string' },
              description: 'Topic DCIDs to browse, e.g. ["dc/topic/Health"]. Up to 10. Not with query.',
            },
            entity_dcids: {
              type: 'array',
              items: { type: 'string' },
              description: `Entity DCIDs from ${d('resolve_entities')}, e.g. ["geoId/36061", "country/USA"]. Up to 20, or exactly one (the parent) with child_entity_type_dcid.`,
            },
            child_entity_type_dcid: {
              type: 'string',
              description: `A child type DCID from ${d('resolve_entities')}' candidate_child_entity_types, e.g. "County". Needs exactly one DCID in entity_dcids, the parent: variables are then kept when they have data for the parent's child places of this type.`,
            },
          },
          additionalProperties: false,
        },
      },
    },
    {
      type: 'function',
      function: {
        name: d('get_observations'),
        description: `Get statistical observations, with their source, for Data Commons variables at places (or other entities).

Requires variable_dcids (from ${d('search_indicators')}) and entity_dcids (from ${d('resolve_entities')}), both lists: 1 to 10 variables that share the same observation_properties, and 1 to 20 entities. Put related variables and all target places in one call rather than one call each.

Common place DCID patterns, to read what ${d('resolve_entities')} returns (take DCIDs from its results, never build one from a pattern):
- Country: "country/USA"
- State: "geoId/36" (NY)
- County: "geoId/36061" (New York County)
- Census Tract: "geoId/36061013700" (state + county + tract FIPS)
- ZCTA: "zip/10001"

For every place of a type inside a place (every county of a state, every tract of a county), pass only the parent in entity_dcids and set child_entity_type_dcid to a type from ${d('resolve_entities')}' candidate_child_entity_types; the result has one row per child place, and the call takes at most 2 variables. Never report a parent place's value as if it were each child's.

Dates: omit date for the latest observation; pass an ISO date ("2020"), "all" for the whole series (not with child_entity_type_dcid), or date_range_start and date_range_end for a range. For a variable whose observation_properties name more than one role (e.g. donor and recipient), set entity_property and additional_entities. source_override pins one source by the source_id from source_metadata or alternative_sources.

CRITICAL: Data Commons returns wrong data silently if you pick the wrong variable, time range, or place type. Prefer the latest observation unless the user asks for a historical series. Cite the variable DCID, the observation date and the source_metadata (import_name, and provenance_url when present) in your summary.

Examples:
- Latest median household income for New York County (Manhattan):
  { "variable_dcids": ["Median_Income_Household"], "entity_dcids": ["geoId/36061"] }
- Two places in one year:
  { "variable_dcids": ["Count_Person"], "entity_dcids": ["geoId/06", "geoId/36"], "date": "2020" }
- Every county in New York State, latest:
  { "variable_dcids": ["Median_Income_Household"], "entity_dcids": ["geoId/36"], "child_entity_type_dcid": "County" }
- Historical range:
  { "variable_dcids": ["Count_Person"], "entity_dcids": ["country/USA"], "date_range_start": "2015", "date_range_end": "2023" }`,
        parameters: {
          type: 'object',
          properties: {
            variable_dcids: {
              type: 'array',
              items: { type: 'string' },
              description: `Variable DCIDs from ${d('search_indicators')} that share the same observation_properties, e.g. ["Count_Person", "Median_Income_Household"]. 1 to 10 per call (1 to 2 with child_entity_type_dcid). Never topic DCIDs, never guessed ones.`,
            },
            entity_dcids: {
              type: 'array',
              items: { type: 'string' },
              description: `Entity DCIDs from ${d('resolve_entities')}, e.g. ["geoId/36061", "country/USA"]. 1 to 20 per call, or exactly 1 parent with child_entity_type_dcid.`,
            },
            child_entity_type_dcid: {
              type: 'string',
              description: `A child type DCID from ${d('resolve_entities')}' candidate_child_entity_types, e.g. "County": expands the one parent in entity_dcids to its child places of this type. At most 2 variable_dcids then.`,
            },
            entity_property: {
              type: 'string',
              description: 'For a variable with more than one role in its observation_properties: the role entity_dcids constrains, e.g. "donor". Defaults to "observationAbout".',
            },
            additional_entities: {
              type: 'object',
              additionalProperties: { type: 'array', items: { type: 'string' } },
              description: 'Other roles to constrain, each mapped to 1 to 20 entity DCIDs, e.g. {"recipient": ["country/KEN"]}. Up to 2 roles, not entity_property.',
            },
            date: {
              type: 'string',
              description: 'Omit for the latest observation. Or "all" (not with child_entity_type_dcid), "range", or an ISO date ("YYYY", "YYYY-MM" or "YYYY-MM-DD", e.g. "2020"). Omitted with date_range_start or date_range_end, it means "range".',
            },
            date_range_start: {
              type: 'string',
              description: 'Inclusive start ("YYYY", "YYYY-MM" or "YYYY-MM-DD", e.g. "2015") of a range. Required for a range with child_entity_type_dcid.',
            },
            date_range_end: {
              type: 'string',
              description: 'Inclusive end ("YYYY", "YYYY-MM" or "YYYY-MM-DD", e.g. "2023") of a range.',
            },
            source_override: {
              type: 'string',
              description: 'A source_id from an earlier result\'s source_metadata or alternative_sources, to read every variable in variable_dcids from that source.',
            },
          },
          required: ['variable_dcids', 'entity_dcids'],
          additionalProperties: false,
        },
      },
    },
  ];
}

/** The three Data Commons tool schemas in the bare view. */
export const DATA_COMMONS_TOOLS: FunctionToolSchema[] = dataCommonsTools();

/** The routing list: the website routes a call by these names
 *  (`DATA_COMMONS_TOOL_NAMES`, `src/lib/mcp/registry.ts`). */
export const DATA_COMMONS_TOOL_NAMES: readonly string[] = ['resolve_entities', 'search_indicators', 'get_observations'];

/** The embedded Data Commons guidance, naming `publicationHost` when it is
 *  non-empty and every tool through `view`. The source of truth is the hub's
 *  `docs/skills/data-commons.md`; this copy is it with code spans unmarked
 *  (`data-commons-v2.test.ts` holds the two equal). */
export function dataCommonsSkill(publicationHost: string | null, view: SourceView = BARE_VIEW): string {
  const d = namer(view);
  return `
# Data Commons Companion Skill — Base Guidance

Universal guidance for querying federal and international statistical data through the Google Data Commons MCP server.

## Purpose and when to use

Data Commons is a unified knowledge graph of aggregated statistics from authoritative sources: U.S. Census Bureau (ACS, Decennial), BLS, CDC, Department of Education, EPA, and many international statistical agencies. Use it for demographic, labor, health, education, and environment indicators — anything that answers "how many people / what share / what rate" for a place and a time. Where a U.S. Census Bureau source is listed, use that source for Census figures (ACS, Decennial); otherwise use Data Commons. If that source is unavailable for this question, use Data Commons for them and say so.

- **Use Data Commons when** the question needs a BLS / CDC / NCES / EPA figure with an auditable source and vintage, or an ACS / Decennial figure when no U.S. Census Bureau source is listed or the one listed is unavailable for this question.
- **Use Socrata when** the question is about city operational data (311, permits, crime, inspections, licenses, payroll, violations) or data that changes daily.
- **Use both when** equity questions need operational data joined against demographic context; where a U.S. Census Bureau source is listed and available, take Census figures from that source. See *Cross-source decision logic* below.

## Three-tool workflow

Data Commons exposes three tools:

| Tool | Purpose |
|------|---------|
| ${d('resolve_entities')} | Resolve place and other entity names to DCIDs, and name the types of the places inside a place |
| ${d('search_indicators')} | Find the variable DCIDs matching one concept, kept to variables with data for the entity DCIDs given |
| ${d('get_observations')} | Retrieve values, with their source, for variable DCIDs at entity DCIDs (latest, a date, or a date range) |

**The default workflow is three steps: resolve the places, find the variable, then get the observations.** A place goes to ${d('search_indicators')} and ${d('get_observations')} as an entity DCID in entity_dcids, never as a name, and every DCID comes from a tool result. Do not skip ${d('search_indicators')}: Data Commons has hundreds of thousands of statistical variables with precise, non-obvious names, and a guessed DCID burns tool calls on empty responses or returns the wrong series.

### Worked example

User: *"What is the unemployment rate in Manhattan?"*

1. Call ${d('resolve_entities')} with the qualified name "New York County, New York, United States" (Manhattan). Check the candidate's name and type: its DCID is geoId/36061.
2. Call ${d('search_indicators')} with the query "unemployment rate" and entity_dcids ["geoId/36061"]. The response lists candidate variable DCIDs, such as UnemploymentRate_Person, kept to those with data for that county.
3. Call ${d('get_observations')} with variable_dcids ["UnemploymentRate_Person"] and entity_dcids ["geoId/36061"], and no date, for the latest observation. The response gives the value, its date, and its source_metadata.
4. Report the figure with its source (import_name, and provenance_url when present) and its date.

Give ${d('resolve_entities')} every name fully qualified, with its type word and parent places ("Cook County, Illinois, United States", not "Cook"), and check each candidate's name and type before using its DCID. A row with an empty dcid means the name was not resolved.

Echo the DCIDs you picked back to the user so selection mistakes get caught before they propagate.

## DCID patterns

Every place and every statistical variable in Data Commons has a **DCID** (Data Commons identifier). Two families matter most. The patterns below help you read and check the DCIDs that ${d('resolve_entities')} and ${d('search_indicators')} return; take each DCID from a tool result, never build one from a pattern.

### Place DCIDs

| Pattern | Example | Meaning |
|---------|---------|---------|
| country/USA | country/USA | Country |
| geoId/XX | geoId/36 | US state (2-digit FIPS — 36 = New York) |
| geoId/XXXXX | geoId/36061 | US county (5-digit FIPS — 36061 = NY County / Manhattan) |
| geoId/XXXXXXX | geoId/3651000 | US city or incorporated place (7-digit FIPS — 3651000 = New York City) |
| geoId/<11-digit FIPS> | geoId/36061010100 | US census tract |
| geoId/<12-digit FIPS> | geoId/360610101001 | US census block group |
| zip/XXXXX | zip/10001 | ZIP Code Tabulation Area (ZCTA) |

Place hierarchies nest: block group → tract → county → state → country. Always pass ${d('get_observations')} the most specific DCID the question permits, and verify with the user whether "Manhattan" means the county (geoId/36061), the borough neighborhood, or a narrower slice before committing.

### Variable DCIDs

Variable DCIDs are mixed-case, loosely snake-case-ish, and often long and descriptive:

- Count_Person — total population
- Median_Income_Household — median household income
- Count_Person_BelowPovertyLevelInThePast12Months — persons below poverty (ACS count)
- Percent_Person_BelowPovertyLevelInThePast12Months — same, as a percent

Never invent a variable DCID from pattern-matching against similar-looking ones. Always discover it with ${d('search_indicators')}.

## Small-area coverage and limitations

Data Commons natively supports **US census tract**, **US census block group**, **ZCTA** (zip/XXXXX), county, state, and country place types.

For every place of a type inside a place ("every county in New York State", "every tract in Manhattan"), resolve only the parent place, with child_entity_type_hints (e.g. ["county"]). The result's candidate_child_entity_types names the types the places under the parent have, each with a child_entity_type_dcid (e.g. County). Pass the parent as the only DCID in entity_dcids and that type as child_entity_type_dcid to ${d('search_indicators')}, then to ${d('get_observations')}, which returns one row per child place (with at most 2 variables per call). Do not resolve the children one by one, and never report a parent place's value as if it were each child's.

Data Commons does **NOT** natively support NYC community districts, city council districts, Neighborhood Tabulation Areas, Chicago community areas, or arbitrary municipal boundaries beyond incorporated-place FIPS codes.

For civic analyses that need community-district or council-district resolution, the current pattern is to **work at the census tract level** and state the geography choice explicitly in the output. A tract-to-admin-geography crosswalk utility is planned as follow-up work and tracked separately; do not emulate it by guessing tract memberships.

## Aggregation semantics — silent wrong answers

**This is the single biggest risk of Data Commons queries.** Unlike a SoQL error that returns 0 rows or a 400 status, a wrong Data Commons query returns a plausible-looking but incorrect number. No exception, no warning, no hint that the variable, time range, or place type was off.

To prevent silent wrong answers:

1. **Verify the variable matches intent.** If the user asks for "poverty rate," return the percent variable (Percent_Person_BelowPovertyLevelInThePast12Months), not the raw count. When ${d('search_indicators')} returns multiple candidates, echo the top 2-3 and narrate your choice.
2. **Confirm the place type.** A "Manhattan" answer at county resolution is a different number than at block-group resolution. State which place type you queried: *"I queried at the county level (NY County, geoId/36061)."*
3. **Surface the vintage.** ACS releases annually; "2023" could be ACS 1-Year 2023 or ACS 5-Year 2019-2023 depending on availability. Put the vintage inline with the value, not in a footnote.
4. **Cite the source.** Each variable in a ${d('get_observations')} result carries source_metadata: import_name (the dataset), provenance_url (where its publisher serves it), and its unit and measurement method. Surface these alongside the number. A figure without its source is not a Data Commons answer.
5. **Read the scale.** A scaling_factor in source_metadata is the denominator of a rate: a value of 28.4 with scaling_factor "100" is 28.4%.
6. **Flag ambiguity.** If ${d('search_indicators')} returns several plausible variables and you cannot confidently narrow, stop and ask the user to clarify before returning a number.

## Cross-source decision logic

When a question touches both demographic data (a U.S. Census Bureau source where one is listed and available, otherwise Data Commons) and civic operational data (Socrata), plan the work before making tool calls:

1. **Split the question.** Which part is demographic, which is operational?
2. **Fetch operational data from Socrata** at the most specific geography it supports.
3. **Fetch demographic data from a U.S. Census Bureau source where one is listed and available, otherwise from Data Commons**, at census tract, or the nearest supported geography.
4. **Join on tract DCID** (or the tract GEOID, from a U.S. Census Bureau source), not on mismatched place types. If a question cannot be answered at tract resolution (e.g., "by community district"), explain the geography gap rather than joining across mismatched units.
5. **Attribute each number to its source in the output.** The reader should see at a glance which figures came from which source.

If a question is genuinely ambiguous — "how many New Yorkers earn under $50k?" could be ACS or NYC payroll — ask one brief clarifying question before querying.

## Attribution and provenance

Attribute every Data Commons observation with the **source dataset** (its import_name, from source_metadata), the **statistical agency** (e.g., "U.S. Census Bureau"), the provenance_url when present, and the **entity DCID** and **variable DCID** used, so the answer is reproducible.

When a Data Commons call is part of an analysis published as a record package${publicationHost ? ` on ${publicationHost}` : ''}, the provenance graph captures the DCIDs, variable, vintage, and place type automatically. It emits Data Commons as a distinct prov:Agent alongside Socrata agents so a reader verifying the package can tell exactly which numbers came from which source.

## Empty or unrelated results

${d('search_indicators')} returns its closest matches even when none of them fits, so compare their names against the question. If it returns nothing, or nothing that fits, it usually means one of:

1. The variable exists but is suppressed at that resolution (ACS small-area non-publication)
2. The place is wrong — re-check what ${d('resolve_entities')} returned for it (an empty dcid, or a candidate of another type). Do not drop entity_dcids and retry: the variables it leaves out have no data for that place
3. The question cannot be answered from Data Commons and needs a different source (Socrata, a direct API, or web search)

Stop after three attempts at one concept that find nothing that fits. Do not fabricate a value. Report the empty result, state the DCID and query you tried, and suggest a narrower geography or an alternative source.
`;
}

/** The Data Commons block of the composed prompt, in `view` (the bare view
 *  when absent). The server's instructions are text the router does not own:
 *  the view gives them its treatment of a source's own text. */
export async function dataCommonsGuidanceText(ctx: CivicGuidanceContext, view: SourceView = BARE_VIEW): Promise<string> {
  const instructions = await ctx.fetchInstructions(SOURCE_ID);
  const instructionsBlock = instructions
    ? `# Data Commons server instructions (from initialize response)\n\n${view.sourceText(SOURCE_ID, instructions)}`
    : '# Data Commons server instructions\n\n(The Data Commons MCP server did not advertise per-server instructions on initialize — composing with the embedded Data Commons skill only.)';
  return `${instructionsBlock}\n\n---\n\n${dataCommonsSkill(ctx.publicationHost, view)}`;
}

/**
 * The Google Data Commons source. Its `id` (since 0.9.0, inventory version 3)
 * is the endpoint form of ADR-0039: the name the hosted server at its default
 * address reports (`serverInfo.name`, "Data Commons MCP Server") and that
 * address. That server is the one built into Google's Data Commons Mixer,
 * not the `datacommons-mcp` package the `id` named through 0.8.0
 * (`datacommons-mcp@https://github.com/datacommonsorg/agent-toolkit`). The one
 * stated exception to "an `id` is never changed once released". Required,
 * with Google's hosted endpoint as its default address.
 */
export const DATA_COMMONS_ENTRY: CivicManifestEntry = {
  id: 'Data Commons MCP Server@https://api.datacommons.org/mcp',
  alias: 'data_commons',
  sourceId: 'data-commons',
  displayName: 'Google Data Commons MCP Server',
  description:
    'Google Data Commons: statistical series from the U.S. Census Bureau (ACS, Decennial), BLS, CDC, the Department of Education, EPA and other official agencies, for countries, states, counties, cities, census tracts and ZIP code areas. Where a U.S. Census Bureau source is listed, use that source for Census figures; otherwise use Data Commons. If that source is unavailable for this question, use Data Commons for them and say so. Cannot return city operational records such as 311 requests, permits or inspections, and has no figures for city-drawn areas such as community districts, council districts or neighborhoods.',
  freshness:
    'Live API over published statistical releases: a figure changes only when an agency publishes a new release, and each carries its release vintage (the ACS releases annually).',
  freshnessSource:
    "The Data Commons guidance this package embeds (src/civic/data-commons.ts, hand-synced from the hub's docs/skills/data-commons.md): \"ACS releases annually\" and \"Surface the vintage\". The server at the default address is the MCP server built into Google's Data Commons Mixer (github.com/datacommonsorg/mixer, internal/server/mcp): it reported its version as 8aed5d1, a mixer commit, on 2026-11-12, and mixer's deploy/apigee/README.md states that it \"runs inside Mixer and is served by the same Cloud Endpoints (ESP) service as the Mixer API\".",
  configuration: {
    addressVariable: DATA_COMMONS_ADDRESS_VARIABLE,
    keyVariable: DATA_COMMONS_KEY_VARIABLE,
    requirement: 'required',
    defaultAddress: DATA_COMMONS_DEFAULT_ADDRESS,
  },
  tools: DATA_COMMONS_TOOLS,
  toolsFor: dataCommonsTools,
  toolNames: DATA_COMMONS_TOOL_NAMES,
  guidance: { fetchText: dataCommonsGuidanceText },
  prompt: {
    preambleEntry: (view) => civicPreambleEntry('data-commons', view),
    citation: civicCitation('data-commons'),
    lockMention: 'Data Commons',
  },
  // One variant: Google's hosted endpoint, the default address. Its posture
  // is the privacy policy the Data Commons documentation links, read on the
  // date below.
  hostings: [
    {
      variant: 'remote',
      kind: 'remote',
      runsAt: 'publisher',
      logging: [
        {
          statedBy: 'manifest',
          holder: 'Google',
          keeps: 'content',
          retention: 'Varies by kind of data and use; the statement gives no period.',
          statementUrl: 'https://policies.google.com/privacy?hl=en-US',
          readOn: '2026-10-18',
        },
      ],
    },
  ],
  consentDefault: 'on',
  // The Data Commons documentation: "Data Commons by Google".
  publisher: 'Google',
};
