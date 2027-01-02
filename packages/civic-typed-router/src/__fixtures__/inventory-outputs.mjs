// Everything a consumer reads from a router built over an inventory document,
// by name: the instrument the byte-for-byte check against the published
// router uses (`unmoved.test.ts`, `nyc-sources.test.ts`,
// `published-0.16.0.test.ts`, `published-0.17.0.test.ts`). The same function
// runs over a published package, 0.13.2, 0.15.0, 0.16.0 or 0.17.0
// (`capture-inventory-outputs.mjs`, which writes
// `inventory-outputs-<version>.json`), and over this package's source.
//
// Pure: the caller passes the router module, the document and the kinds.

/** The inventory versions 0.13.2's outputs are held over: byte copies of the hub's
 *  `inventory/civic-inventory.json` at the tags `civic-inventory/<version>`,
 *  under `inventories/`, with each version's hash as its tag states it. They
 *  are frozen, so the check holds when the file itself moves on. */
export const FROZEN_INVENTORIES = Object.freeze({
  '2026-12-20.1': '78457cdb578e8217352d587d8cf3391e547014c91335c0cdca95bf4296bb67c1',
  '2026-12-27.1': '468ab2dae040e45b3f139186eef93c4fad65f07f6880c4b80899ad2ec18a868e',
});

/** Each published router whose outputs are held, and the inventory versions
 *  they are over. Versions 2026-12-28.1, 2026-12-29.1 and 2026-12-31.1 name
 *  tools files, frozen beside them (`inventories/tools/`). */
export const PUBLISHED_OVER = Object.freeze({
  '0.13.2': FROZEN_INVENTORIES,
  '0.15.0': Object.freeze({ '2026-12-28.1': '612f255eb4071a852058eac30616b243b8b1fc33312e1f93bb9c9a32bd8a89db' }),
  '0.16.0': Object.freeze({ '2026-12-29.1': '3c81ab11d34fe21e2393d66d75606751588ba48b53c4c798a922fa9c30092ace' }),
  '0.17.0': Object.freeze({ '2026-12-31.1': '1d2ad2811ee7b1afa43bdf77ce911a5ba928b856b481a28998ce90463a37f0a5' }),
});

const TODAY = '2026-12-27';
const CONTEXT = {
  portal: 'data.cityofchicago.org',
  publicationHost: 'records.example.org',
  fetchPrompt: async (name, args) => `Fetched ${name} ${JSON.stringify(args)}: call get_data, then fetch.`,
  fetchInstructions: async (sourceId) => `Instructions of ${sourceId}.`,
};
const ON = {
  SOCRATA_MCP_URL: 'https://socrata-mcp.example.org',
  DATA_COMMONS_MCP_URL: 'https://data-commons.example.org/mcp',
  BOSTON_OPENCONTEXT_MCP_URL: 'https://boston.example.org/mcp',
  CKAN_MCP_URL: 'https://ckan-mcp.example.org',
  NYC_CHARTER_HOSTING: 'sandbox',
  NYC_CHECKBOOK_HOSTING: 'sandbox',
  NYS_LEGISLATION_HOSTING: 'sandbox',
};
const LOCK = 'data.cityofchicago.org';
const QUERIES = ['New York City contracts', 'crime in Chicago', 'widgets', 'median income by county'];

/** The components a definition is taken over: fixed, so no version of this
 *  package or of the inventory is in them. */
const COMPONENTS = [{ id: 'component-one', version: '1' }, { id: 'component-two', guidanceHash: 'ab'.repeat(32) }];

/** The configurations, each a function of the router module. */
const CONFIGURATIONS = {
  unset: (r) => r.readMcpEnv({}),
  on: (r) => r.readMcpEnv(ON),
  locked: (r) => ({ ...r.readMcpEnv(ON), lockedPortal: LOCK }),
};

/** 0.15.0's one configuration more: every source on, the U.S. Census server
 *  too, whose switch only `readManifestEnv` reads. */
export const CENSUS_ON = Object.freeze({ 'census on': (r, manifest) => r.readManifestEnv(manifest, { ...ON, CENSUS_HOSTING: 'sandbox' }) });

/** 0.16.0's and 0.17.0's one configuration more again: NYC 311, the NYC Council and the NY
 *  Data Registry on too. */
export const EVERY_SOURCE_ON = Object.freeze({
  ...CENSUS_ON,
  'every source on': (r, manifest) => r.readManifestEnv(manifest, { ...ON, CENSUS_HOSTING: 'sandbox', NYC_311_HOSTING: 'sandbox', NYC_COUNCIL_HOSTING: 'sandbox', NY_DATA_REGISTRY_HOSTING: 'sandbox' }),
});

/** The selections a run may make: none, and a reader's own list. */
const SELECTIONS = { all: undefined, picked: ['socrata', 'data-commons', 'nyc-checkbook', 'chicago-socrata'] };

/** What a router over `doc` gives, by name; each value is plain data. `more`
 *  is configurations beside the three, by name. */
export async function outputsOf(r, doc, kinds = r.CIVIC_KINDS, more = {}) {
  const manifest = r.manifestFromInventory(doc, kinds);
  const router = r.createCivicRouter(manifest);
  const out = {};
  for (const entry of manifest) {
    const views = {};
    for (const [name, view] of Object.entries({ bare: r.BARE_VIEW, aliased: router.aliasedView })) {
      views[name] = { tools: r.entryToolsInView(entry, view), guidance: await entry.guidance.fetchText(CONTEXT, view) };
    }
    out[`entry: ${entry.sourceId}`] = { entry, toolsSha256: r.toolsSha256(entry.tools), views };
  }
  out['held entries'] = r.heldEntries(manifest);
  out['tools, bare'] = router.mcpTools;
  out['tools, aliased'] = router.aliasedMcpTools;
  out['dispatch map'] = [...router.dispatchMap.values()];
  out['find_source tool'] = router.aliasedFindSourceTool();
  for (const [configuration, read] of Object.entries({ ...CONFIGURATIONS, ...more })) {
    const configured = read(r, manifest);
    const lock = configured.lockedPortal;
    out[`${configuration}: configuration`] = configured;
    out[`${configuration}: configured sources`] = router.configuredSources(configured);
    out[`${configuration}: searches`] = QUERIES.map((query) => router.searchSources({ configured, query, top: 200 }));
    for (const [selected, selection] of Object.entries(SELECTIONS)) {
      const at = `${configuration}, ${selected}: `;
      const prompt = { ...CONTEXT, configured, today: TODAY, ...(selection ? { selection } : {}) };
      const offered = router.offeredSkillSources(configured, selection);
      out[`${at}sources offered`] = router.sourcesOffered(configured, selection);
      out[`${at}offered ids`] = offered;
      out[`${at}withheld names`] = [router.withheldToolNames(configured, selection), router.aliasedWithheldToolNames(configured, selection)];
      out[`${at}offered tools`] = [
        router.offeredMcpTools(router.mcpToolsFor(lock), configured, selection),
        router.aliasedOfferedMcpTools(router.aliasedMcpToolsFor(lock), configured, selection),
      ];
      out[`${at}prompt`] = [await router.buildSystemPrompt(prompt), await router.aliasedBuildSystemPrompt(prompt)];
      out[`${at}lock text`] = [router.portalLockGuidance(LOCK, configured, selection), router.aliasedPortalLockGuidance(LOCK, configured, selection)];
      out[`${at}directory`] = router.directoryPrompt(prompt);
      out[`${at}load_source tool`] = router.aliasedLoadSourceTool(prompt);
      out[`${at}in-loop prompt`] = await router.aliasedInLoopSystemPrompt({ ...prompt, loaded: offered.slice(0, 3) });
      out[`${at}definition`] = router.harnessDefinition({ configured, ...(selection ? { selection } : {}), chosenBy: 'model', components: COMPONENTS });
    }
  }
  return out;
}

/** An output's bytes: what a consumer sends or stores of it. Functions (a
 *  guidance entry's, a tool builder's) are covered by what they return. */
export const bytesOf = (value) => JSON.stringify(value);
