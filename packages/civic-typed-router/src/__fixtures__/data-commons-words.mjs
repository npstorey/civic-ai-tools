// The words that changed so that a declined U.S. Census Bureau source leaves
// Data Commons in use (hub issue 418), and the worked example that no longer
// asks for a Census figure: each changed line, by the text it is in, as the
// published 0.16.0 states it and as this package does, both written out. An
// output that differs from 0.16.0's in anything else fails its test.
//
// A guidance text's line is the whole line, its code spans unmarked, as the
// router composes it; a line that names a tool is given twice, by the tool's
// own name and by its exposed one. The preamble entry is given up to its
// `Tools:` list, which did not change. The rule is the one stated with the
// U.S. Census server offered.
//
// Pure: it imports nothing.

/** The sentence that says what to do when the Census source is unavailable. */
export const DECLINED_SENTENCE =
  "If that source is unavailable for this question, use Data Commons for them and say so.";

/** Data Commons' rule with the U.S. Census server offered. */
export const DATA_COMMONS_RULE_WITH_CENSUS =
  "- **Labor, health, environment, education outcomes** for any geography, **and international series** → Data Commons. **U.S. Census Bureau figures too, if the U.S. Census Bureau source is unavailable for this question.**";

/** The end of the guidance's "Use Data Commons when" line. */
export const USE_WHEN_ENDING =
  "or an ACS / Decennial figure when no U.S. Census Bureau source is listed or the one listed is unavailable for this question.";

/** The guidance's worked example, as `docs/skills/data-commons.md` states it:
 *  its question and its four steps. */
export const WORKED_EXAMPLE = [
  "User: *\"What is the unemployment rate in Manhattan?\"*",
  "",
  "1. Call `resolve_entities` with the qualified name \"New York County, New York, United States\" (Manhattan). Check the candidate's name and type: its DCID is `geoId/36061`.",
  "2. Call `search_indicators` with the query \"unemployment rate\" and `entity_dcids` `[\"geoId/36061\"]`. The response lists candidate variable DCIDs, such as `UnemploymentRate_Person`, kept to those with data for that county.",
  "3. Call `get_observations` with `variable_dcids` `[\"UnemploymentRate_Person\"]` and `entity_dcids` `[\"geoId/36061\"]`, and no `date`, for the latest observation. The response gives the value, its date, and its `source_metadata`.",
  "4. Report the figure with its source (`import_name`, and `provenance_url` when present) and its date.",
].join('\n');

/** Each changed line: the text it is in, and its words before and after. */
export const DATA_COMMONS_WORDS = Object.freeze([
  {
    place: "data-commons guidance",
    before: "Data Commons is a unified knowledge graph of aggregated statistics from authoritative sources: U.S. Census Bureau (ACS, Decennial), BLS, CDC, Department of Education, EPA, and many international statistical agencies. Use it for demographic, labor, health, education, and environment indicators — anything that answers \"how many people / what share / what rate\" for a place and a time. Where a U.S. Census Bureau source is listed, use that source for Census figures (ACS, Decennial); otherwise use Data Commons.",
    after: "Data Commons is a unified knowledge graph of aggregated statistics from authoritative sources: U.S. Census Bureau (ACS, Decennial), BLS, CDC, Department of Education, EPA, and many international statistical agencies. Use it for demographic, labor, health, education, and environment indicators — anything that answers \"how many people / what share / what rate\" for a place and a time. Where a U.S. Census Bureau source is listed, use that source for Census figures (ACS, Decennial); otherwise use Data Commons. If that source is unavailable for this question, use Data Commons for them and say so.",
  },
  {
    place: "data-commons guidance",
    before: "- **Use Data Commons when** the question needs a BLS / CDC / NCES / EPA figure with an auditable source and vintage, or an ACS / Decennial figure when no U.S. Census Bureau source is listed.",
    after: "- **Use Data Commons when** the question needs a BLS / CDC / NCES / EPA figure with an auditable source and vintage, or an ACS / Decennial figure when no U.S. Census Bureau source is listed or the one listed is unavailable for this question.",
  },
  {
    place: "data-commons guidance",
    before: "User: *\"What was the median household income for Manhattan?\"*",
    after: "User: *\"What is the unemployment rate in Manhattan?\"*",
  },
  {
    place: "data-commons guidance",
    before: "2. Call search_indicators with the query \"median household income\" and entity_dcids [\"geoId/36061\"]. The response lists candidate variable DCIDs — typically Median_Income_Household and close relatives — kept to those with data for that county.",
    after: "2. Call search_indicators with the query \"unemployment rate\" and entity_dcids [\"geoId/36061\"]. The response lists candidate variable DCIDs, such as UnemploymentRate_Person, kept to those with data for that county.",
  },
  {
    place: "data-commons guidance",
    before: "2. Call data_commons__search_indicators with the query \"median household income\" and entity_dcids [\"geoId/36061\"]. The response lists candidate variable DCIDs — typically Median_Income_Household and close relatives — kept to those with data for that county.",
    after: "2. Call data_commons__search_indicators with the query \"unemployment rate\" and entity_dcids [\"geoId/36061\"]. The response lists candidate variable DCIDs, such as UnemploymentRate_Person, kept to those with data for that county.",
  },
  {
    place: "data-commons guidance",
    before: "3. Call get_observations with variable_dcids [\"Median_Income_Household\"] and entity_dcids [\"geoId/36061\"], and no date, for the latest observation. The response gives the value, its date, and its source_metadata.",
    after: "3. Call get_observations with variable_dcids [\"UnemploymentRate_Person\"] and entity_dcids [\"geoId/36061\"], and no date, for the latest observation. The response gives the value, its date, and its source_metadata.",
  },
  {
    place: "data-commons guidance",
    before: "3. Call data_commons__get_observations with variable_dcids [\"Median_Income_Household\"] and entity_dcids [\"geoId/36061\"], and no date, for the latest observation. The response gives the value, its date, and its source_metadata.",
    after: "3. Call data_commons__get_observations with variable_dcids [\"UnemploymentRate_Person\"] and entity_dcids [\"geoId/36061\"], and no date, for the latest observation. The response gives the value, its date, and its source_metadata.",
  },
  {
    place: "data-commons guidance",
    before: "4. Report the figure with its source (import_name, and provenance_url when present) and its vintage (e.g., 2020-2024).",
    after: "4. Report the figure with its source (import_name, and provenance_url when present) and its date.",
  },
  {
    place: "data-commons preamble entry",
    before: "**Google Data Commons** — authoritative federal and international statistical data from the U.S. Census Bureau (ACS, Decennial), BLS, CDC, Department of Education, EPA, and other official agencies. Where a U.S. Census Bureau source is listed, use that source for Census figures; otherwise use Data Commons.",
    after: "**Google Data Commons** — authoritative federal and international statistical data from the U.S. Census Bureau (ACS, Decennial), BLS, CDC, Department of Education, EPA, and other official agencies. Where a U.S. Census Bureau source is listed, use that source for Census figures; otherwise use Data Commons. If that source is unavailable for this question, use Data Commons for them and say so.",
  },
  {
    place: "data-commons description",
    before: "Google Data Commons: statistical series from the U.S. Census Bureau (ACS, Decennial), BLS, CDC, the Department of Education, EPA and other official agencies, for countries, states, counties, cities, census tracts and ZIP code areas. Where a U.S. Census Bureau source is listed, use that source for Census figures; otherwise use Data Commons. Cannot return city operational records such as 311 requests, permits or inspections, and has no figures for city-drawn areas such as community districts, council districts or neighborhoods.",
    after: "Google Data Commons: statistical series from the U.S. Census Bureau (ACS, Decennial), BLS, CDC, the Department of Education, EPA and other official agencies, for countries, states, counties, cities, census tracts and ZIP code areas. Where a U.S. Census Bureau source is listed, use that source for Census figures; otherwise use Data Commons. If that source is unavailable for this question, use Data Commons for them and say so. Cannot return city operational records such as 311 requests, permits or inspections, and has no figures for city-drawn areas such as community districts, council districts or neighborhoods.",
  },
  {
    place: "data-commons rule",
    before: "- **Labor, health, environment, education outcomes** for any geography, **and international series** → Data Commons.",
    after: "- **Labor, health, environment, education outcomes** for any geography, **and international series** → Data Commons. **U.S. Census Bureau figures too, if the U.S. Census Bureau source is unavailable for this question.**",
  },
]);

/** `text` with each line of `places` (all of them when absent) that has its
 *  words from before put into its words of now. */
export function dataCommonsWordsNow(text, places) {
  return DATA_COMMONS_WORDS.filter(({ place }) => places === undefined || places.includes(place)).reduce((out, { before, after }) => out.replaceAll(before, () => after), text);
}

/** An output's bytes (`JSON.stringify`) with each line put back into its words
 *  from before, and the texts whose lines it held, in the list's order. */
export function dataCommonsWordsBefore(bytes) {
  const inJson = (words) => JSON.stringify(words).slice(1, -1);
  const held = DATA_COMMONS_WORDS.filter(({ after }) => bytes.includes(inJson(after)));
  return { bytes: held.reduce((out, { before, after }) => out.replaceAll(inJson(after), () => inJson(before)), bytes), places: [...new Set(held.map(({ place }) => place))] };
}

/** The outputs of `outputsOf` (`inventory-outputs.mjs`) that hold a changed
 *  line, each with the texts it is from: `configurations`, by name; `ruled`,
 *  those with the U.S. Census server on, whose rule the selection `all` alone
 *  states (`picked` leaves that source out); and `described`, whether the
 *  inventory read holds the changed description. */
export function dataCommonsMoved(configurations, { ruled = [], described = false } = {}) {
  const [guidance, entry, description, rule] = ['guidance', 'preamble entry', 'description', 'rule'].map((text) => `data-commons ${text}`);
  const listed = described ? [description] : [];
  return {
    'entry: data-commons': [guidance, ...listed],
    ...Object.fromEntries(
      configurations.flatMap((configuration) =>
        ['all', 'picked'].flatMap((selection) => {
          const rules = selection === 'all' && ruled.includes(configuration) ? [rule] : [];
          return [
            [`${configuration}, ${selection}: prompt`, [guidance, entry, ...rules]],
            [`${configuration}, ${selection}: in-loop prompt`, [guidance, entry, ...listed, ...rules]],
            ...(described ? [[`${configuration}, ${selection}: directory`, listed]] : []),
          ];
        }),
      ),
    ),
  };
}
