// NYS Open Legislation's move from version 2.4.0 of its package to 4.2.0, and
// NYC Charter's from 0.3.1 to 0.8.4 (hub issue 420), for the tests that hold
// this package's outputs to a published one's. The method is
// `checkbook-pin.mjs`'s.
//
// The frozen inventories pin the versions before. This package carries the new
// versions' tools, so its loader refuses those inventories as they were
// released, and a published router's outputs over them hold the old tools.
// These functions, and nothing else, bridge the two; the frozen files and the
// loader's refusal are as they were:
//
//   - `atNewStateAndCharterPins(doc)`: a copy of the inventory with the two
//     entries at the new pins: the version and commit each package is pinned
//     at, its tools' names and hash, and the State entry's guidance as this
//     package's text. Every other member stays as it was released, the
//     entries' `description`, `freshness` and `freshnessSource` too.
//   - `withNewStateAndCharterWords(doc)`: a copy with the State entry's new
//     `description` and the two new `freshness` lines.
//   - `stateAndCharterBefore(bytes, router)`: an output's bytes with each text
//     the move puts in it back to the text before, and which it held;
//     `stateAndCharterMoved` names the outputs that hold one, and which.
//
// The old tools are the captures of 2.4.0 and 0.3.1, and the new ones the
// captures of 4.2.0, less the four tools the State entry leaves out, and
// 0.8.4. An output that differs from the published one in anything else fails
// its test.

import { readFileSync } from 'node:fs';
import { CHARTER_FRESHNESS, STATE_DESCRIPTION, STATE_DESCRIPTION_BEFORE, STATE_FRESHNESS, STATE_GUIDANCE, STATE_TOOLS_LEFT_OUT } from './state-charter-words.mjs';

const pinOf = (file, sha256, leftOut = []) => {
  const { _meta, tools } = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
  const held = tools.filter((tool) => !leftOut.includes(tool.name));
  return {
    version: _meta.version,
    commit: _meta.gitHead,
    sha256,
    tools: held.map((tool) => ({ type: 'function', function: { name: tool.name, description: tool.description, parameters: tool.inputSchema } })),
    toolNames: held.map((tool) => tool.name),
  };
};

/** Each source: its pin before and now (`sha256` is the `toolsSha256` each
 *  inventory states), and its `freshness` line before and now. */
const SOURCES = [
  {
    name: 'Charter',
    id: 'nyc-charter',
    entry: 'NYC_CHARTER_ENTRY',
    old: pinOf('nyc-charter-tools-0.3.1.json', 'ec5168ccc6f566ac264773a7d5561e9dd4cd161365034b9955dcc44e9dafa8ec'),
    now: pinOf('nyc-charter-tools.json', '1160f1523b45d660a7d648ea250efa525596724742a38464baf81ee79b7f12d5'),
    words: [
      [
        'freshness',
        CHARTER_FRESHNESS,
        "Pinned to version 0.3.1 of the publisher's package and the index it bundles: the Charter and the Administrative Code are current through Local Law 2026/147, enacted September 12, 2026, and the Rules through rules effective October 4, 2026.",
      ],
    ],
  },
  {
    name: 'State',
    id: 'nys-legislation',
    entry: 'NYS_LEGISLATION_ENTRY',
    old: pinOf('nys-legislation-tools-2.4.0.json', '81dc325fe4ad1ec02c92fa4806ffdf168dab5c65a698a0650e87b0fa45aacad4'),
    now: pinOf('nys-legislation-tools.json', '2afe5fbd5b07f8d0f7fae2a04236ee4a3f8dc65bcba0bea950696417d27e83ba', STATE_TOOLS_LEFT_OUT),
    guidance: STATE_GUIDANCE,
    words: [
      ['description', STATE_DESCRIPTION, STATE_DESCRIPTION_BEFORE],
      ['freshness', STATE_FRESHNESS, "Live: every call queries the Senate's Open Legislation API as it stands."],
    ],
  },
];

/** A copy of `doc` with the two entries at the new pins. */
export function atNewStateAndCharterPins(doc) {
  const copy = structuredClone(doc);
  for (const { id, old, now, guidance } of SOURCES) {
    const entry = copy.entries.find(({ sourceId }) => sourceId === id);
    const [variant] = entry.hostings;
    if (variant.version !== old.version || variant.commit !== old.commit || entry.toolsRef.sha256 !== old.sha256 || entry.guidanceRef.kind !== 'none') {
      throw new Error(`the inventory does not pin ${id} at ${old.version}`);
    }
    Object.assign(variant, { version: now.version, commit: now.commit });
    Object.assign(entry.toolsRef, { toolNames: now.toolNames, sha256: now.sha256 });
    if (guidance) entry.guidanceRef = { kind: 'embedded' };
  }
  return copy;
}

/** A copy of `doc` with the two entries' changed lines. */
export function withNewStateAndCharterWords(doc) {
  const copy = structuredClone(doc);
  for (const { id, words } of SOURCES) {
    const entry = copy.entries.find(({ sourceId }) => sourceId === id);
    for (const [member, now, before] of words) {
      if (entry[member] !== before) throw new Error(`${id}: the inventory's ${member} is not the one before`);
      entry[member] = now;
    }
  }
  return copy;
}

const json = JSON.stringify;
/** A JSON list or string without its brackets or quotes. */
const inside = (value) => json(value).slice(1, -1);

/** What one pin puts in an output: its tools and names, in each view. */
function textsOf(router, entry, { tools, toolNames }) {
  const { aliasedMcpTools, dispatchMap } = router.createCivicRouter([{ ...router[entry], tools, toolNames }]);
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
  const block = (text) => inside(`${router.BLOCK_SEPARATOR}${text}`);
  return SOURCES.flatMap(({ name, entry, old, now, guidance, words }) => {
    const [after, before] = [textsOf(router, entry, now), textsOf(router, entry, old)];
    const changes = Object.keys(after).map((place) => [place, after[place], before[place]]);
    if (guidance) {
      const aliased = ['get_bill_votes', 'get_bill', 'search', 'search_bills'].reduce((text, tool) => text.replace(`\`${tool}\``, `\`nys_legislation__${tool}\``), guidance);
      changes.push(
        ['guidance', `"guidance":${json(guidance)}`, '"guidance":""'],
        ['guidance, aliased', `"guidance":${json(aliased)}`, '"guidance":""'],
        ['guidance block', block(guidance), ''],
        ['guidance block, aliased', block(aliased), ''],
      );
    }
    changes.push(['pin', `"version":"${now.version}","commit":"${now.commit}"`, `"version":"${old.version}","commit":"${old.commit}"`], ['tools hash', now.sha256, old.sha256]);
    changes.push(...words.map(([member, is, was]) => [member, inside(is), inside(was)]));
    return changes.map(([place, is, was]) => [`${name} ${place}`, is, was]);
  });
}

/** An output's bytes (`JSON.stringify`) with each text the move changed put
 *  back, and the texts it held, in the list's order. */
export function stateAndCharterBefore(bytes, router) {
  const held = changesOf(router).filter(([, now]) => bytes.includes(now));
  return { bytes: held.reduce((out, [, now, then]) => out.replaceAll(now, () => then), bytes), places: held.map(([place]) => place) };
}

/** The outputs of `outputsOf` that hold a text the move changed, each with the
 *  texts it holds: `on`, the configurations with the two sources' switches on,
 *  and `off`, those with them off. The selection `picked` names neither, so
 *  there, as with the switches off, their tools are only named as withheld.
 *  `described`: the inventory carries the changed lines too, which a prompt
 *  (a `description`), a directory and an in-loop prompt state. */
export function stateAndCharterMoved({ on, off, described = false }) {
  const both = (...places) => ['Charter', 'State'].flatMap((name) => places.map((place) => `${name} ${place}`));
  const entry = ['tools', 'tools, aliased', 'names'];
  const words = (...places) => (described ? places : []);
  return {
    'entry: nyc-charter': [...[...entry, 'pin', 'tools hash'].map((place) => `Charter ${place}`), ...words('Charter freshness')],
    'entry: nys-legislation': [...[...entry, 'guidance', 'guidance, aliased', 'pin', 'tools hash'].map((place) => `State ${place}`), ...words('State description', 'State freshness')],
    'tools, bare': both('tools'),
    'tools, aliased': both('tools, aliased'),
    'dispatch map': both('dispatch map'),
    ...Object.fromEntries([...off.map((configuration) => `${configuration}, all`), ...[...off, ...on].map((configuration) => `${configuration}, picked`)].map((at) => [`${at}: withheld names`, both('names', 'names, aliased')])),
    ...Object.fromEntries(
      on.flatMap((configuration) => [
        [`${configuration}, all: offered tools`, both('tools', 'tools, aliased')],
        [`${configuration}, all: prompt`, [...both('preamble entry', 'preamble entry, aliased'), 'State guidance block', 'State guidance block, aliased', ...words('State description')]],
        ...(described ? ['directory', 'in-loop prompt'].map((name) => [`${configuration}, all: ${name}`, ['Charter freshness', 'State description', 'State freshness']]) : []),
      ]),
    ),
  };
}
