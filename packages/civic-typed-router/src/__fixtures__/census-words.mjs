// The words that changed so that no text sends Census figures to Data Commons
// with no condition (hub issue 379): each changed line, by the text it is in,
// as the published 0.13.2 states it and as this package does, both written
// out. They are the only words of a source in code that moved, so an output
// that differs from 0.13.2's, or from the website's goldens, in anything else
// fails its test.
//
// A guidance text's line is the whole line. The preamble entry is given up to
// its `Tools:` list, which each view writes its own way and which did not
// change.
//
// Pure: it imports nothing.

/** Each changed line: the text it is in, and its words before and after. */
export const CENSUS_WORDS = Object.freeze([
  {
    place: 'data-commons guidance',
    before: 'Data Commons is a unified knowledge graph of aggregated statistics from authoritative sources: U.S. Census Bureau (ACS, Decennial), BLS, CDC, Department of Education, EPA, and many international statistical agencies. Use it for demographic, labor, health, education, and environment indicators — anything that answers "how many people / what share / what rate" for a place and a time.',
    after: 'Data Commons is a unified knowledge graph of aggregated statistics from authoritative sources: U.S. Census Bureau (ACS, Decennial), BLS, CDC, Department of Education, EPA, and many international statistical agencies. Use it for demographic, labor, health, education, and environment indicators — anything that answers "how many people / what share / what rate" for a place and a time. Where a U.S. Census Bureau source is listed, use that source for Census figures (ACS, Decennial); otherwise use Data Commons.',
  },
  {
    place: 'data-commons guidance',
    before: '- **Use Data Commons when** the question needs an ACS / Decennial / BLS / CDC / NCES / EPA figure with an auditable source and vintage.',
    after: '- **Use Data Commons when** the question needs a BLS / CDC / NCES / EPA figure with an auditable source and vintage, or an ACS / Decennial figure when no U.S. Census Bureau source is listed.',
  },
  {
    place: 'data-commons guidance',
    before: '- **Use both when** equity questions need operational data joined against demographic context. See *Cross-source decision logic* below.',
    after: '- **Use both when** equity questions need operational data joined against demographic context; where a U.S. Census Bureau source is listed, take Census figures from that source. See *Cross-source decision logic* below.',
  },
  {
    place: 'data-commons guidance',
    before: 'When a question touches both demographic data (Data Commons) and civic operational data (Socrata), plan the work before making tool calls:',
    after: 'When a question touches both demographic data (a U.S. Census Bureau source where one is listed, otherwise Data Commons) and civic operational data (Socrata), plan the work before making tool calls:',
  },
  {
    place: 'data-commons guidance',
    before: '3. **Fetch demographic data from Data Commons** at census tract, or the nearest supported geography.',
    after: '3. **Fetch demographic data from a U.S. Census Bureau source where one is listed, otherwise from Data Commons**, at census tract, or the nearest supported geography.',
  },
  {
    place: 'data-commons guidance',
    before: '4. **Join on tract DCID**, not on mismatched place types. If a question cannot be answered at tract resolution (e.g., "by community district"), explain the geography gap rather than joining across mismatched units.',
    after: '4. **Join on tract DCID** (or the tract GEOID, from a U.S. Census Bureau source), not on mismatched place types. If a question cannot be answered at tract resolution (e.g., "by community district"), explain the geography gap rather than joining across mismatched units.',
  },
  {
    place: 'data-commons guidance',
    before: '5. **Attribute each number to its source in the output.** The reader should see at a glance which figures came from Socrata and which from Data Commons.',
    after: '5. **Attribute each number to its source in the output.** The reader should see at a glance which figures came from which source.',
  },
  {
    place: 'data-commons preamble entry',
    before: '**Google Data Commons** — authoritative federal and international statistical data from the U.S. Census Bureau (ACS, Decennial), BLS, CDC, Department of Education, EPA, and other official agencies.',
    after: '**Google Data Commons** — authoritative federal and international statistical data from the U.S. Census Bureau (ACS, Decennial), BLS, CDC, Department of Education, EPA, and other official agencies. Where a U.S. Census Bureau source is listed, use that source for Census figures; otherwise use Data Commons.',
  },
  {
    place: 'data-commons description',
    before: 'Google Data Commons: statistical series from the U.S. Census Bureau (ACS, Decennial), BLS, CDC, the Department of Education, EPA and other official agencies, for countries, states, counties, cities, census tracts and ZIP code areas. Cannot return city operational records such as 311 requests, permits or inspections, and has no figures for city-drawn areas such as community districts, council districts or neighborhoods.',
    after: 'Google Data Commons: statistical series from the U.S. Census Bureau (ACS, Decennial), BLS, CDC, the Department of Education, EPA and other official agencies, for countries, states, counties, cities, census tracts and ZIP code areas. Where a U.S. Census Bureau source is listed, use that source for Census figures; otherwise use Data Commons. Cannot return city operational records such as 311 requests, permits or inspections, and has no figures for city-drawn areas such as community districts, council districts or neighborhoods.',
  },
  {
    place: 'ckan-server guidance',
    before: '- **Use Data Commons for demographics**: ACS, Census and BLS figures. A CKAN portal is not where demographic tables are. For Boston: Suffolk County (`geoId/25025`), Boston city (`geoId/2507000`), or tracts.',
    after: '- **For demographics** (ACS and Census figures), use a U.S. Census Bureau source where one is listed, otherwise Data Commons; for BLS figures, use Data Commons. A CKAN portal is not where demographic tables are. For Boston in Data Commons: Suffolk County (`geoId/25025`), Boston city (`geoId/2507000`), or tracts.',
  },
  {
    place: 'ckan-server guidance',
    before: 'When a question mixes operational and demographic data ("311 noise per capita by neighborhood"), plan a multi-source analysis: operational counts from the portal, the population denominator from Data Commons. State the geography caveat when the portal\'s areas are not standard census geographies.',
    after: 'When a question mixes operational and demographic data ("311 noise per capita by neighborhood"), plan a multi-source analysis: operational counts from the portal, the population denominator from a U.S. Census Bureau source where one is listed, otherwise from Data Commons. State the geography caveat when the portal\'s areas are not standard census geographies.',
  },
  {
    place: 'ckan-server guidance',
    before: 'Neighborhoods do **not** map cleanly to Census tracts. When joining Boston operational data with Data Commons tract-level demographics, state the geography mismatch rather than silently imputing.',
    after: 'Neighborhoods do **not** map cleanly to Census tracts. When joining Boston operational data with tract-level demographics, state the geography mismatch rather than silently imputing.',
  },
  {
    place: 'boston-opencontext guidance',
    before: '- **Use Data Commons for Boston demographics** — ACS / Census / BLS figures for Boston, Suffolk County (geoId/25025), Boston city (geoId/2507000), or tracts. Don\'t go hunting for demographic tables on Analyze Boston.',
    after: '- **For Boston demographics** (ACS / Census figures), use a U.S. Census Bureau source where one is listed, otherwise Data Commons; for BLS figures, use Data Commons. In Data Commons: Suffolk County (geoId/25025), Boston city (geoId/2507000), or tracts. Don\'t go hunting for demographic tables on Analyze Boston.',
  },
  {
    place: 'boston-opencontext guidance',
    before: 'When a question mixes operational and demographic data ("311 noise per capita by neighborhood"), plan a multi-source analysis: operational counts from OpenContext, population denominator from Data Commons at tract level. State the geography caveat — neighborhoods and council districts are not standard census geographies.',
    after: 'When a question mixes operational and demographic data ("311 noise per capita by neighborhood"), plan a multi-source analysis: operational counts from OpenContext, population denominator from a U.S. Census Bureau source where one is listed, otherwise from Data Commons, at tract level. State the geography caveat — neighborhoods and council districts are not standard census geographies.',
  },
  {
    place: 'boston-opencontext guidance',
    before: 'Neighborhoods do NOT map cleanly to Census tracts. When joining Boston operational data with Data Commons tract-level demographics, state the geography mismatch rather than silently imputing.',
    after: 'Neighborhoods do NOT map cleanly to Census tracts. When joining Boston operational data with tract-level demographics, state the geography mismatch rather than silently imputing.',
  },
]);

/** `text` with each line of `places` (all of them when absent) that has its
 *  words from before put into its words of now. A line is changed wherever it
 *  stands; `text` with none of them comes back as it is. */
export function censusWordsNow(text, places) {
  return CENSUS_WORDS.filter(({ place }) => places === undefined || places.includes(place)).reduce((out, { before, after }) => out.replaceAll(before, () => after), text);
}

/** An output's bytes (`JSON.stringify`) with each line put back into its words
 *  from before, and the texts whose lines it holds, in the list's order. */
export function censusWordsBefore(bytes) {
  const inJson = (words) => JSON.stringify(words).slice(1, -1);
  const places = [];
  let out = bytes;
  for (const { place, before, after } of CENSUS_WORDS) {
    if (!out.includes(inJson(after))) continue;
    out = out.replaceAll(inJson(after), () => inJson(before));
    if (!places.includes(place)) places.push(place);
  }
  return { bytes: out, places };
}
