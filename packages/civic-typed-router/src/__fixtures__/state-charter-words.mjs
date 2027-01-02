// The words the NYS Open Legislation and NYC Charter entries carry since
// inventory version 2027-01-01.1 (hub issue 420), written out here so that a
// test holds the code and the inventory to them, and the State entry's words
// before, so that a test can put them back. Through 0.17.0 the State entry had
// no guidance; the Charter's still has none.
//
// Pure: it imports nothing.

/** The State entry's guidance: this package's own text. */
export const STATE_GUIDANCE = [
  "## NYS Open Legislation",
  "",
  "**Votes.** For how a bill was voted on, call `get_bill_votes`. It returns Senate votes. An empty list does not mean that no vote was held: for Assembly votes, give the nyassembly.gov link if the result has one. If you were asked about an Assembly bill, its Senate votes may be under its Senate number, which `get_bill` lists.",
  "",
  "**Session years.** A session covers two years and is named for the first, an odd year: 2025 is 2025 and 2026. Without `session_year`, `search` and `search_bills` cover every session; the other tools that take it use the current session. For an earlier bill, pass its session year.",
  "",
  "A result may name a tool that is not in your list. Do not call it.",
].join('\n');

/** The State entry's description, before and after: one word added. */
export const STATE_DESCRIPTION_BEFORE =
  "New York State's legislature through the Senate's Open Legislation API: bills and resolutions since 2009 with their text, status, votes and updates, the State's consolidated laws by section, Senate and Assembly members, committees and their meetings, floor calendars, agendas, and floor and hearing transcripts. Covers New York State only. Does not hold New York City's own law (the Charter, the Administrative Code or the Rules) or federal law.";
export const STATE_DESCRIPTION =
  "New York State's legislature through the Senate's Open Legislation API: bills and resolutions since 2009 with their text, status, Senate votes and updates, the State's consolidated laws by section, Senate and Assembly members, committees and their meetings, floor calendars, agendas, and floor and hearing transcripts. Covers New York State only. Does not hold New York City's own law (the Charter, the Administrative Code or the Rules) or federal law.";

/** The two entries' freshness lines. */
export const STATE_FRESHNESS = "Live: every record comes from the Senate's Open Legislation API at the time of the call.";
export const CHARTER_FRESHNESS =
  "Pinned to version 0.8.4 of the publisher's package and the index it bundles: the Charter and the Administrative Code are current through Local Law 2026/178, enacted December 12, 2026, and the Rules through rules effective December 10, 2026.";

/** The tools of the State server this package does not offer, in the server's
 *  order. The first, second and fourth need a local copy of data that the
 *  instance does not keep; `find_bill_video` states vote counts that the
 *  publisher corrected in a later version. The capture holds all four. */
export const STATE_TOOLS_LEFT_OUT = ['get_legislature_schedule', 'get_bill_lobbying', 'find_bill_video', 'find_district'];
