// A hundred-entry inventory version, as a test input (S6a A1, hub issue 346,
// criterion A1-7): the code list's entries of a given inventory file, in the
// file's order, then portal-only Socrata packs until the version holds a
// hundred entries. Every pack is synthetic: its portal is a reserved
// `example.org` host, and nothing here reads a portal or a directory.
//
// Each pack passes the router's loader and `check:inventory`'s rules: its
// `api` is its filter's, its base is the Socrata entry by `id`, its one pin is
// the Socrata capture's `serverInfo` and the `mcpToolSchemaSha256` of the
// three tools a portal-only pack may call, and its `hash` is `packHash`.
// Each carries schema 4's two new members: `provenance.read` and `generated`.
//
// Deterministic: the same file, code list and capture give the same document.
// Pure: the caller passes the router's functions and the parsed capture, so
// this module imports nothing and runs under the router's tests (TypeScript)
// and the hub's `check:inventory` self-test (JavaScript) alike.

/** How many entries the version holds. */
export const HUNDRED = 100;

/** The Socrata tools a portal-only pack may call, as a pin names them. */
const PINNED = ['get_data', 'search', 'fetch'];

const pad = (n) => String(n).padStart(3, '0');

/** The version after `version`: the same date, the counter moved by one. */
function nextVersion(version) {
  const parts = /^(\d{4}-\d{2}-\d{2})\.(\d+)$/.exec(version);
  if (!parts) throw new Error(`hundredInventory: the file's version ${JSON.stringify(version)} is not YYYY-MM-DD.N`);
  return `${parts[1]}.${Number(parts[2]) + 1}`;
}

/**
 * The hundred-entry document.
 *
 * - `file`: the parsed inventory file;
 * - `codeIds`: the code list's `id`s (`CIVIC_MANIFEST`'s), the entries kept;
 * - `router`: `{ packHash, mcpToolSchemaSha256 }` from the router;
 * - `capture`: the parsed `socrata-tools.json`.
 */
export function hundredInventory({ file, codeIds, router, capture }) {
  const kept = file.entries.filter((entry) => codeIds.includes(entry.id));
  if (kept.length !== codeIds.length) throw new Error(`hundredInventory: the file holds ${kept.length} of the code list's ${codeIds.length} entries`);
  const socrata = kept.find((entry) => entry.kind === 'server' && entry.serverType === 'socrata');
  if (!socrata) throw new Error('hundredInventory: the file holds no Socrata server entry');
  const version = nextVersion(file.version);
  const date = version.slice(0, 10);
  const tool = (name) => {
    const found = capture.tools.find((t) => t.name === name);
    if (!found) throw new Error(`hundredInventory: the capture lists no ${name}`);
    return found;
  };
  const pin = {
    serverName: capture.initialize.serverInfo.name,
    serverVersion: capture.initialize.serverInfo.version,
    tools: Object.fromEntries(PINNED.map((name) => [name, router.mcpToolSchemaSha256(tool(name))])),
  };

  const packs = [];
  for (let n = 1; kept.length + packs.length < HUNDRED; n += 1) {
    const host = `data.place-${pad(n)}.example.org`;
    const entry = {
      kind: 'pack',
      id: `place-${pad(n)}@https://${host}`,
      alias: `place_${pad(n)}`,
      sourceId: `place-${pad(n)}`,
      displayName: `Place ${pad(n)}`,
      base: socrata.id,
      basePins: [pin],
      filter: { portal: host },
      api: { platform: 'socrata', host },
      author: 'the hundred-entry test',
      version: '1.0',
      place: { country: 'US', level: 'local', names: [`Place ${pad(n)}`], portalDomain: host },
      categories: ['government-operations'],
      description: `The datasets Place ${pad(n)} publishes on its Socrata site, read through the Socrata server. A synthetic pack of the hundred-entry test.`,
      freshness: 'Live: every call queries the site when it is made.',
      provenance: {
        addedOn: date,
        from: 'portal-catalog',
        by: 'the hundred-entry generator (packages/civic-typed-router/src/__fixtures__/hundred-inventory.mjs), a test input',
        sourceUrl: 'packages/civic-typed-router/src/__fixtures__/hundred-inventory.mjs',
        read: [{ by: 'the hundred-entry generator', readOn: date, changed: [] }],
      },
      generated: {
        refreshedOn: date,
        from: 'portal-catalog',
        sourceUrl: 'packages/civic-typed-router/src/__fixtures__/hundred-inventory.mjs',
        datasetCount: String(1000 - n),
        status: 'active',
      },
    };
    packs.push({ ...entry, hash: router.packHash(entry) });
  }

  return {
    ...file,
    version,
    note: `A hundred-entry test version: the code list's ${kept.length} entries of version ${file.version}, then ${packs.length} synthetic portal-only Socrata packs.`,
    entries: [...kept, ...packs],
  };
}
