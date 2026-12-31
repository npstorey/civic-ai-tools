// NYC Checkbook's move from version 1.6.3 of its package to 1.9.0 (hub issue
// 419), for the tests that hold this package's outputs to a published one's.
//
// The inventories frozen under `inventories/` pin 1.6.3. This package carries
// 1.9.0's tools, so its loader refuses them as they were released, and a
// published router's outputs over them hold 1.6.3's tools. These functions,
// and nothing else, bridge the two; the frozen files and the loader's refusal
// are as they were:
//
//   - `atNewPin(doc)`: a copy of the inventory with NYC Checkbook's entry at
//     the new pin: the version and commit its package is pinned at, its tools'
//     names and hash, and its guidance as this package's text. The loader
//     holds these members to the code, but for the commit, which
//     `nyc-checkbook.test.ts` holds; every other member stays as it was
//     released, the entry's `freshness` and `freshnessSource` too.
//   - `checkbookBefore(bytes, router)`: an output's bytes with each text that
//     move puts in it back to the text of 1.6.3, and which it held;
//     `checkbookMoved` names the outputs that hold one, and which.
//
// The old tools are the capture of 1.6.3 (`nyc-checkbook-tools-1.6.3.json`,
// the file `nyc-checkbook-tools.json` was through 0.16.0), and the new ones
// the capture of 1.9.0. An output that differs from the published one in
// anything else fails its test.

import { readFileSync } from 'node:fs';
import { CHECKBOOK_GUIDANCE } from './checkbook-words.mjs';

const ID = 'nyc-checkbook';
const captureOf = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const pinOf = ({ _meta, tools }) => ({
  version: _meta.version,
  commit: _meta.gitHead,
  tools: tools.map((tool) => ({ type: 'function', function: { name: tool.name, description: tool.description, parameters: tool.inputSchema } })),
  toolNames: tools.map((tool) => tool.name),
});
const OLD = pinOf(captureOf('nyc-checkbook-tools-1.6.3.json'));
const NEW = pinOf(captureOf('nyc-checkbook-tools.json'));
/** `toolsSha256` of each capture's tools, as each inventory states it. */
const OLD_SHA256 = '8533854573290f09f70c9aa4ded251a7e6a36752076c77b7ceb2663b8cbf3a1f';
const NEW_SHA256 = '552484055f5dec42714cb2cf2e421bc0d5c70355f1616102f30f8ba118cf4860';

/** A copy of `doc` with NYC Checkbook's entry at the new pin. */
export function atNewPin(doc) {
  const copy = structuredClone(doc);
  const entry = copy.entries.find(({ sourceId }) => sourceId === ID);
  const [variant] = entry.hostings;
  if (variant.version !== OLD.version || variant.commit !== OLD.commit || entry.toolsRef.sha256 !== OLD_SHA256 || entry.guidanceRef.kind !== 'none') {
    throw new Error('the inventory does not pin NYC Checkbook at 1.6.3');
  }
  Object.assign(variant, { version: NEW.version, commit: NEW.commit });
  Object.assign(entry.toolsRef, { toolNames: NEW.toolNames, sha256: NEW_SHA256 });
  entry.guidanceRef = { kind: 'embedded' };
  return copy;
}

const json = JSON.stringify;
/** A JSON list or string without its brackets or quotes. */
const inside = (value) => json(value).slice(1, -1);

/** What one pin puts in an output: its tools and names, in each view. */
function textsOf(router, { tools, toolNames }) {
  const { aliasedMcpTools, dispatchMap } = router.createCivicRouter([{ ...router.NYC_CHECKBOOK_ENTRY, tools, toolNames }]);
  const names = aliasedMcpTools.map((tool) => tool.function.name);
  return {
    tools: inside(tools),
    'tools, aliased': inside(aliasedMcpTools),
    'dispatch map': inside([...dispatchMap.values()]),
    names: inside(toolNames),
    'names, aliased': inside(names),
    'preamble entry': `Tools: ${toolNames.join(', ')}.`,
    'preamble entry, aliased': `Tools: ${names.join(', ')}.`,
  };
}

/** Each text the move changes: which it is, and its bytes after and before. */
function changesOf(router) {
  const [now, then] = [textsOf(router, NEW), textsOf(router, OLD)];
  const aliased = CHECKBOOK_GUIDANCE.replace('`search_budget`', '`nyc_checkbook__search_budget`');
  const block = (text) => inside(`${router.BLOCK_SEPARATOR}${text}`);
  return [
    ...Object.keys(now).map((place) => [place, now[place], then[place]]),
    ['guidance', `"guidance":${json(CHECKBOOK_GUIDANCE)}`, '"guidance":""'],
    ['guidance, aliased', `"guidance":${json(aliased)}`, '"guidance":""'],
    ['guidance block', block(CHECKBOOK_GUIDANCE), ''],
    ['guidance block, aliased', block(aliased), ''],
    ['pin', `"version":"${NEW.version}","commit":"${NEW.commit}"`, `"version":"${OLD.version}","commit":"${OLD.commit}"`],
    ['tools hash', NEW_SHA256, OLD_SHA256],
  ];
}

/** An output's bytes (`JSON.stringify`) with each text the move changed put
 *  back, and the texts it held, in the list's order. */
export function checkbookBefore(bytes, router) {
  const held = changesOf(router).filter(([, now]) => bytes.includes(now));
  return { bytes: held.reduce((out, [, now, then]) => out.replaceAll(now, () => then), bytes), places: held.map(([place]) => place) };
}

/** The outputs of `outputsOf` that hold a text the move changed, each with the
 *  texts it holds: `on`, the configurations with the source's switch on, and
 *  `off`, those with it off, where its tools are only named as withheld. An
 *  in-loop prompt there loads the first three sources offered, so it states
 *  this source for the selection `picked` alone. */
export function checkbookMoved({ on, off }) {
  return {
    'entry: nyc-checkbook': ['tools', 'tools, aliased', 'names', 'guidance', 'guidance, aliased', 'pin', 'tools hash'],
    'tools, bare': ['tools'],
    'tools, aliased': ['tools, aliased'],
    'dispatch map': ['dispatch map'],
    ...Object.fromEntries(['all', 'picked'].flatMap((selection) => off.map((configuration) => [`${configuration}, ${selection}: withheld names`, ['names', 'names, aliased']]))),
    ...Object.fromEntries(
      on.flatMap((configuration) => [
        ...['all', 'picked'].flatMap((selection) => [
          [`${configuration}, ${selection}: offered tools`, ['tools', 'tools, aliased']],
          [`${configuration}, ${selection}: prompt`, ['preamble entry', 'preamble entry, aliased', 'guidance block', 'guidance block, aliased']],
        ]),
        [`${configuration}, picked: in-loop prompt`, ['preamble entry, aliased', 'guidance block, aliased']],
      ]),
    ),
  };
}
