// The one sentence added to Socrata's words so that they send no 311 question
// an NYC 311 source answers to Socrata with no condition (hub issue 409): in
// its preamble entry and in its description, each written out as the published
// 0.15.0 states it and as this package does. An output that differs from
// 0.15.0's in anything else fails its test.
//
// The preamble entry is given up to its `Tools:` list, which each view writes
// its own way and which did not change.
//
// Pure: it imports nothing.

export const SOCRATA_SENTENCE =
  "Where an NYC 311 source is listed, use that source for how to report a problem, one request's status and 311 requests in one New York City community or Council district; otherwise use this one for 311 data.";

/** Each changed text: which it is, and its words before and after. */
export const SOCRATA_WORDS = Object.freeze([
  {
    place: 'socrata preamble entry',
    before: '**Socrata open data portals** — city operational data such as 311 requests, building permits, inspections, crime, housing violations, payroll, and licenses. Covers NYC, Chicago, SF, Seattle, LA, and hundreds of other portals — but not Boston.',
    after: "**Socrata open data portals** — city operational data such as 311 requests, building permits, inspections, crime, housing violations, payroll, and licenses. Covers NYC, Chicago, SF, Seattle, LA, and hundreds of other portals — but not Boston. Where an NYC 311 source is listed, use that source for how to report a problem, one request's status and 311 requests in one New York City community or Council district; otherwise use this one for 311 data.",
  },
  {
    place: 'socrata description',
    before: "Socrata open data portals: records that cities and states publish, such as 311 requests, building permits, inspections, crime, housing violations, payroll, licenses and transit ridership. Covers NYC, Chicago, SF, Seattle, LA, state portals such as data.ny.gov, and hundreds of other portals. Cannot reach Boston's city data, and returns only the datasets each portal's publisher posts, so it is not the source for census demographics.",
    after: "Socrata open data portals: records that cities and states publish, such as 311 requests, building permits, inspections, crime, housing violations, payroll, licenses and transit ridership. Covers NYC, Chicago, SF, Seattle, LA, state portals such as data.ny.gov, and hundreds of other portals. Where an NYC 311 source is listed, use that source for how to report a problem, one request's status and 311 requests in one New York City community or Council district; otherwise use this one for 311 data. Cannot reach Boston's city data, and returns only the datasets each portal's publisher posts, so it is not the source for census demographics.",
  },
]);

/** `text` with each changed text in it put into its words of now. */
export function socrataWordsNow(text) {
  return SOCRATA_WORDS.reduce((out, { before, after }) => out.replaceAll(before, () => after), text);
}

/** An output's bytes (`JSON.stringify`) with each changed text put back into
 *  its words from before, and which it held, in the list's order. */
export function socrataWordsBefore(bytes) {
  const inJson = (words) => JSON.stringify(words).slice(1, -1);
  const held = SOCRATA_WORDS.filter(({ after }) => bytes.includes(inJson(after)));
  return { bytes: held.reduce((out, { before, after }) => out.replaceAll(inJson(after), () => inJson(before)), bytes), places: held.map(({ place }) => place) };
}
