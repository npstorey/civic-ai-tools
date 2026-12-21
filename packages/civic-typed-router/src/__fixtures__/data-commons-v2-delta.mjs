// The goldens' Data Commons delta (`DATA_COMMONS_V2`, hub issue 255): what the
// move to the hosted server's v2 tool surface changes in each output the
// website captured at d1919a8 (`app-goldens.json`, read, never written; the
// capture script cannot retake it). Three spans move, each found exactly once
// and pinned by its hash before it is replaced, so nothing else in an output
// may change:
//
//   1. a tools array's two Data Commons schemas (`search_indicators`, then
//      `get_observations`, adjacent): their `JSON.stringify` hashes to
//      0e3712e8…, the hash inventory version 8's Data Commons
//      `toolsRef.sha256` states. They are replaced by the entry's three bare
//      schemas, in their place;
//   2. a prompt's Data Commons preamble entry, which named the two tools: it
//      is replaced by the entry's own (now naming three);
//   3. a prompt's embedded Data Commons guidance, from its heading to its
//      last line: its hash is pinned per publication host (the goldens use
//      two, `records.example.org` and none). It is replaced by the guidance
//      the router now composes for that host.
//
// Pure: the caller passes the router's new texts, so this module imports
// nothing beyond node:crypto.

import { createHash } from 'node:crypto';

const sha256 = (text) => createHash('sha256').update(text).digest('hex');

/** The hash of the two schemas' `JSON.stringify` at d1919a8. */
export const OLD_TOOLS_SHA256 = '0e3712e8e93d02b9c9476e29737b7826af46738f9e44f180d2a092160cab0185';

/** The two names the goldens' Data Commons schemas carry, in their order. */
export const OLD_TOOL_NAMES = Object.freeze(['search_indicators', 'get_observations']);

/** The preamble entry at d1919a8, as every golden prompt holds it once. */
export const OLD_PREAMBLE_ENTRY =
  '**Google Data Commons** — authoritative federal and international statistical data from the U.S. Census Bureau (ACS, Decennial), BLS, CDC, Department of Education, EPA, and other official agencies. Tools: search_indicators, get_observations.';

/** The guidance's first and last lines at d1919a8; the span runs from the
 *  newline before the first to the end of the last. */
const OLD_SKILL_START = '\n# Data Commons Companion Skill — Base Guidance\n';
const OLD_SKILL_END = 'suggest a narrower geography or an alternative source.\n';

/** The hash of the guidance span at d1919a8, by publication host. */
export const OLD_SKILL_SHA256 = Object.freeze({
  'records.example.org': 'd3e931a66eefaed4955405af03253d8202fedba89f8e23a1cf47d7680dd23e1e',
  null: '3bbe4d1bbfeb4a564b16cfac314d38b32f5faeb12c22ed8613434795d72f6e9b',
});

function once(text, needle, what) {
  const at = text.indexOf(needle);
  if (at < 0) throw new Error(`DATA_COMMONS_V2: ${what} is not in the golden`);
  if (text.indexOf(needle, at + 1) >= 0) throw new Error(`DATA_COMMONS_V2: ${what} is in the golden more than once`);
  return at;
}

/** A golden tools array (its `JSON.stringify`) with the Data Commons delta
 *  applied: the two old schemas, pinned, replaced in place by `tools`. */
export function dataCommonsV2Tools(output, tools) {
  const array = JSON.parse(output);
  const at = array.findIndex((t) => t?.function?.name === OLD_TOOL_NAMES[0]);
  if (at < 0) throw new Error('DATA_COMMONS_V2: the golden tools array has no Data Commons schemas');
  const old = array.slice(at, at + OLD_TOOL_NAMES.length);
  if (JSON.stringify(old.map((t) => t.function.name)) !== JSON.stringify(OLD_TOOL_NAMES)) {
    throw new Error('DATA_COMMONS_V2: the golden Data Commons schemas are not the two, adjacent');
  }
  if (sha256(JSON.stringify(old)) !== OLD_TOOLS_SHA256) throw new Error('DATA_COMMONS_V2: the golden Data Commons schemas are not the pinned ones');
  if (array.filter((t) => OLD_TOOL_NAMES.includes(t?.function?.name)).length !== OLD_TOOL_NAMES.length) {
    throw new Error('DATA_COMMONS_V2: a Data Commons name appears outside the pinned pair');
  }
  array.splice(at, OLD_TOOL_NAMES.length, ...tools);
  return JSON.stringify(array);
}

/** A golden composed prompt with the Data Commons delta applied: the
 *  preamble entry and the guidance span, each pinned, replaced by `entry` and
 *  `skill` (the router's, for the capture's publication host). */
export function dataCommonsV2Prompt(output, publicationHost, { entry, skill }) {
  const pinned = OLD_SKILL_SHA256[String(publicationHost)];
  if (pinned === undefined) throw new Error(`DATA_COMMONS_V2: no pinned guidance for the host ${JSON.stringify(publicationHost)}`);
  const pre = once(output, OLD_PREAMBLE_ENTRY, 'the Data Commons preamble entry');
  let text = output.slice(0, pre) + entry + output.slice(pre + OLD_PREAMBLE_ENTRY.length);
  const start = once(text, OLD_SKILL_START, 'the Data Commons guidance heading');
  const endAt = text.indexOf(OLD_SKILL_END, start);
  if (endAt < 0) throw new Error('DATA_COMMONS_V2: the Data Commons guidance has no last line');
  const end = endAt + OLD_SKILL_END.length;
  if (sha256(text.slice(start, end)) !== pinned) throw new Error(`DATA_COMMONS_V2: the golden guidance for ${JSON.stringify(publicationHost)} is not the pinned one`);
  text = text.slice(0, start) + skill + text.slice(end);
  return text;
}

/** A golden tool-name list (mcpTools order) with the Data Commons delta
 *  applied: the two old names replaced in place by `names`. */
export function dataCommonsV2Names(names, newNames) {
  const at = names.indexOf(OLD_TOOL_NAMES[0]);
  if (at < 0 || names[at + 1] !== OLD_TOOL_NAMES[1]) throw new Error('DATA_COMMONS_V2: the golden names do not hold the two, adjacent');
  return [...names.slice(0, at), ...newNames, ...names.slice(at + OLD_TOOL_NAMES.length)];
}
