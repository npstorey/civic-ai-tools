// The guidance NYC Checkbook's entry carries since inventory version
// 2026-12-31.1 (hub issue 419): this package's own text, written out here so
// that a test holds the entry to it. Through 0.16.0 the entry had none.
//
// Pure: it imports nothing.

export const CHECKBOOK_GUIDANCE = [
  "## NYC Checkbook",
  "",
  "**Agency codes** have three digits: Police `056`, Education `040`, Finance `836`, Fire `057`, Homeless Services `071`, Correction `072`, Small Business Services `801`, Environmental Protection `826`, Transportation `841`, Parks `846`, Citywide Administrative Services `856`, Technology and Innovation `858`, the Mayoralty `002`. For any other agency, call `search_budget` with a likely `agency_code` and `page_size` 1, and read the agency it returns. Before you report a figure from a search by `agency_code`, check that the agency in the returned rows is the one asked about.",
  "",
  "**Fiscal years** run July 1 to June 30 and are named for the year they end: 2025 is July 2024 to June 2025.",
  "",
  "If a result says that Checkbook NYC has blocked or limited requests, do not call these tools again. Say what could not be checked.",
].join('\n');
