// The seven guidance lines that send Census figures to a U.S. Census Bureau
// source where one is listed, and since router 0.18.0 where one is listed and
// available (hub issue 420): each, by the text it is in, as the published
// 0.17.0 states it and as this package does, both written out. Two words were
// added to each line, once. An output that differs from 0.17.0's in anything
// else fails its test.
//
// A guidance text's line is the whole line. No line names a tool, so each view
// states the same words.
//
// Pure: it imports nothing.

/** Each changed line: the text it is in, and its words before and after. */
export const CENSUS_AVAILABLE_WORDS = Object.freeze([
  {
    place: 'data-commons guidance',
    before: '- **Use both when** equity questions need operational data joined against demographic context; where a U.S. Census Bureau source is listed, take Census figures from that source. See *Cross-source decision logic* below.',
    after: '- **Use both when** equity questions need operational data joined against demographic context; where a U.S. Census Bureau source is listed and available, take Census figures from that source. See *Cross-source decision logic* below.',
  },
  {
    place: 'data-commons guidance',
    before: 'When a question touches both demographic data (a U.S. Census Bureau source where one is listed, otherwise Data Commons) and civic operational data (Socrata), plan the work before making tool calls:',
    after: 'When a question touches both demographic data (a U.S. Census Bureau source where one is listed and available, otherwise Data Commons) and civic operational data (Socrata), plan the work before making tool calls:',
  },
  {
    place: 'data-commons guidance',
    before: '3. **Fetch demographic data from a U.S. Census Bureau source where one is listed, otherwise from Data Commons**, at census tract, or the nearest supported geography.',
    after: '3. **Fetch demographic data from a U.S. Census Bureau source where one is listed and available, otherwise from Data Commons**, at census tract, or the nearest supported geography.',
  },
  {
    place: 'ckan-server guidance',
    before: '- **For demographics** (ACS and Census figures), use a U.S. Census Bureau source where one is listed, otherwise Data Commons; for BLS figures, use Data Commons. A CKAN portal is not where demographic tables are. For Boston in Data Commons: Suffolk County (`geoId/25025`), Boston city (`geoId/2507000`), or tracts.',
    after: '- **For demographics** (ACS and Census figures), use a U.S. Census Bureau source where one is listed and available, otherwise Data Commons; for BLS figures, use Data Commons. A CKAN portal is not where demographic tables are. For Boston in Data Commons: Suffolk County (`geoId/25025`), Boston city (`geoId/2507000`), or tracts.',
  },
  {
    place: 'ckan-server guidance',
    before: 'When a question mixes operational and demographic data ("311 noise per capita by neighborhood"), plan a multi-source analysis: operational counts from the portal, the population denominator from a U.S. Census Bureau source where one is listed, otherwise from Data Commons. State the geography caveat when the portal\'s areas are not standard census geographies.',
    after: 'When a question mixes operational and demographic data ("311 noise per capita by neighborhood"), plan a multi-source analysis: operational counts from the portal, the population denominator from a U.S. Census Bureau source where one is listed and available, otherwise from Data Commons. State the geography caveat when the portal\'s areas are not standard census geographies.',
  },
  {
    place: 'boston-opencontext guidance',
    before: '- **For Boston demographics** (ACS / Census figures), use a U.S. Census Bureau source where one is listed, otherwise Data Commons; for BLS figures, use Data Commons. In Data Commons: Suffolk County (geoId/25025), Boston city (geoId/2507000), or tracts. Don\'t go hunting for demographic tables on Analyze Boston.',
    after: '- **For Boston demographics** (ACS / Census figures), use a U.S. Census Bureau source where one is listed and available, otherwise Data Commons; for BLS figures, use Data Commons. In Data Commons: Suffolk County (geoId/25025), Boston city (geoId/2507000), or tracts. Don\'t go hunting for demographic tables on Analyze Boston.',
  },
  {
    place: 'boston-opencontext guidance',
    before: 'When a question mixes operational and demographic data ("311 noise per capita by neighborhood"), plan a multi-source analysis: operational counts from OpenContext, population denominator from a U.S. Census Bureau source where one is listed, otherwise from Data Commons, at tract level. State the geography caveat — neighborhoods and council districts are not standard census geographies.',
    after: 'When a question mixes operational and demographic data ("311 noise per capita by neighborhood"), plan a multi-source analysis: operational counts from OpenContext, population denominator from a U.S. Census Bureau source where one is listed and available, otherwise from Data Commons, at tract level. State the geography caveat — neighborhoods and council districts are not standard census geographies.',
  },
]);

/** `text` with each line of `places` (all of them when absent) that has its
 *  words from before put into its words of now. */
export function censusAvailableNow(text, places) {
  return CENSUS_AVAILABLE_WORDS.filter(({ place }) => places === undefined || places.includes(place)).reduce((out, { before, after }) => out.replaceAll(before, () => after), text);
}

/** An output's bytes (`JSON.stringify`) with each line put back into its words
 *  from before, and the texts whose lines it held, in the list's order. */
export function censusAvailableBefore(bytes) {
  const inJson = (words) => JSON.stringify(words).slice(1, -1);
  const held = CENSUS_AVAILABLE_WORDS.filter(({ after }) => bytes.includes(inJson(after)));
  return { bytes: held.reduce((out, { before, after }) => out.replaceAll(inJson(after), () => inJson(before)), bytes), places: [...new Set(held.map(({ place }) => place))] };
}

/** The outputs of `outputsOf` (`inventory-outputs.mjs`) that hold a changed
 *  line, each with the texts it is from: `on`, the configurations with an
 *  address for the CKAN server and for Boston OpenContext, and `off`, those
 *  with none. Data Commons is offered in every one. The selection `picked`
 *  names neither of the two, and an in-loop prompt there loads the first three
 *  sources offered, so the CKAN server's guidance is in none. */
export function censusAvailableMoved({ on, off }) {
  const [dataCommons, ckan, boston] = ['data-commons', 'ckan-server', 'boston-opencontext'].map((id) => `${id} guidance`);
  return {
    'entry: data-commons': [dataCommons],
    'entry: ckan-server': [ckan],
    'entry: boston-opencontext': [boston],
    ...Object.fromEntries(
      [...off.map((configuration) => `${configuration}, all`), ...[...off, ...on].map((configuration) => `${configuration}, picked`)].flatMap((at) => ['prompt', 'in-loop prompt'].map((name) => [`${at}: ${name}`, [dataCommons]])),
    ),
    ...Object.fromEntries(
      on.flatMap((configuration) => [
        [`${configuration}, all: prompt`, [dataCommons, ckan, boston]],
        [`${configuration}, all: in-loop prompt`, [dataCommons, boston]],
      ]),
    ),
  };
}
