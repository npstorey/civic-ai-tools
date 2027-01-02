// The civic manifest's entries: what each carries, and the properties the
// goldens do not show directly.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  assertUniqueToolNames,
  CIVIC_MANIFEST,
  civicRouter,
  configuredAddresses,
  createCivicRouter,
  findDuplicateToolNames,
  getSkillForPortal,
  readMcpEnv,
  socrataTools,
  dataCommonsTools,
  bostonTools,
  BARE_VIEW,
  toolNamesMatchSchemas,
  ToolNameError,
  type CivicManifest,
} from './index.ts';

test('manifest: eight entries, each carrying identity, alias, configuration, schemas and guidance', () => {
  // 0.3.0 adds NYC Charter, Laws and Rules after the three of 0.2.0; 0.6.0
  // adds NYC Checkbook, NYC City Record and NYS Open Legislation after it, in
  // that order. Since 0.8.0 City Record is a pack over the Socrata server,
  // with the Socrata entry's configuration: required. 0.11.0 adds the hosted
  // CKAN server and the Boston pack over it, both with the server's
  // configuration (optional), and Boston OpenContext's alias moves to
  // `boston_opencontext`. 0.12.0 retires the pack; the server offers its
  // own tools.
  assert.deepEqual(
    CIVIC_MANIFEST.map((e) => [e.sourceId, e.alias, e.configuration.requirement]),
    [
      ['socrata', 'socrata', 'required'],
      ['data-commons', 'data_commons', 'required'],
      ['boston-opencontext', 'boston_opencontext', 'optional'],
      ['nyc-charter', 'nyc_charter', 'optional'],
      ['nyc-checkbook', 'nyc_checkbook', 'optional'],
      ['nyc-record', 'nyc_record', 'required'],
      ['nys-legislation', 'nys_legislation', 'optional'],
      ['ckan-server', 'ckan', 'optional'],
    ],
  );
  for (const entry of CIVIC_MANIFEST) {
    assert.ok(entry.id.length > 0 && entry.displayName.length > 0, `${entry.sourceId}: id and display name`);
    // Since 0.12.0 every entry, the hosted CKAN server among them, has tools (in 0.11.0 the server declared none).
    assert.ok(entry.tools.length > 0, `${entry.sourceId}: tool schemas`);
    assert.equal(typeof entry.guidance.fetchText, 'function', `${entry.sourceId}: guidance entry`);
    assert.ok(toolNamesMatchSchemas(entry), `${entry.sourceId}: routing list and schemas name the same tools`);
  }
  assert.equal(CIVIC_MANIFEST[0]!.id, 'socrata-mcp-server@https://github.com/npstorey/socrata-mcp-server');
  assert.equal(CIVIC_MANIFEST[1]!.configuration.defaultAddress, 'https://api.datacommons.org/mcp');
  assert.equal(CIVIC_MANIFEST[1]!.configuration.keyVariable, 'DATA_COMMONS_API_KEY');
  assert.equal(CIVIC_MANIFEST[0]!.configuration.defaultAddress, undefined, 'Socrata has no default address');
  assert.equal(CIVIC_MANIFEST[2]!.configuration.defaultAddress, undefined, 'Boston OpenContext has no default address');
  for (const entry of CIVIC_MANIFEST.slice(3)) {
    assert.equal(entry.configuration.defaultAddress, undefined, `${entry.sourceId} has no default address`);
  }
});

test('manifest: six bare names are shared, search (Socrata, NYC Charter and NYS Open Legislation), get_data and fetch (Socrata and the City Record pack), and whats_changed, about_betanyc and about_data (NYC Charter, NYC Checkbook and NYS Open Legislation); every exposed name is unique', () => {
  // Through 0.2.0 no two sources shared a bare name; through 0.17.0, three
  // names were shared. The exposed names, the router's key, are unique, and
  // the startup checks run over them.
  assert.deepEqual(findDuplicateToolNames(CIVIC_MANIFEST), [
    { tool: 'get_data', sourceIds: ['socrata', 'nyc-record'] },
    { tool: 'search', sourceIds: ['socrata', 'nyc-charter', 'nys-legislation'] },
    { tool: 'fetch', sourceIds: ['socrata', 'nyc-record'] },
    { tool: 'whats_changed', sourceIds: ['nyc-charter', 'nyc-checkbook', 'nys-legislation'] },
    { tool: 'about_betanyc', sourceIds: ['nyc-charter', 'nyc-checkbook', 'nys-legislation'] },
    { tool: 'about_data', sourceIds: ['nyc-charter', 'nyc-checkbook', 'nys-legislation'] },
  ]);
  assert.throws(() => assertUniqueToolNames(CIVIC_MANIFEST), /Duplicate tool name "get_data"/);
  assert.doesNotThrow(() => createCivicRouter(CIVIC_MANIFEST));
  assert.equal(new Set(civicRouter.aliasedMcpTools.map((t) => t.function.name)).size, civicRouter.aliasedMcpTools.length);
});

test('manifest: each entry\'s configuration variable is the one the configuration reader reads for it', () => {
  for (const entry of CIVIC_MANIFEST) {
    const variable = entry.configuration.addressVariable;
    const hostings = (entry as unknown as { hostings?: readonly { kind?: unknown }[] }).hostings ?? [];
    if (hostings.some((variant) => variant.kind === 'npm-package')) {
      // A hosted source takes no address: its variable is a switch, and it
      // offers the source without adding an address.
      const on = readMcpEnv({ [variable]: 'sandbox' });
      assert.equal(configuredAddresses(on)[entry.sourceId], undefined, `${variable} is no address`);
      assert.equal(civicRouter.sourcesOffered(on).find((s) => s.sourceId === entry.sourceId)?.reason, 'configured', `${variable} offers ${entry.sourceId}`);
      continue;
    }
    const address = `https://${entry.sourceId}.example.org/mcp`;
    const read = configuredAddresses(readMcpEnv({ [variable]: address }));
    assert.equal(read[entry.sourceId], address, `${variable} configures ${entry.sourceId}`);
  }
});

test('startup checks: the civic manifest passes them, and its dispatch map holds one name for each tool the entries\' routing lists name', () => {
  assert.doesNotThrow(() => createCivicRouter(CIVIC_MANIFEST));
  // The map is built from each entry's schemas; the routing lists state the
  // same tools a second time.
  const named = CIVIC_MANIFEST.flatMap((entry) => entry.toolNames);
  assert.ok(named.length > 0, 'a control: the entries name tools');
  assert.equal(civicRouter.dispatchMap.size, named.length);
  assert.deepEqual(
    [...civicRouter.dispatchMap.values()].map((t) => [t.exposedName, t.upstreamName]),
    civicRouter.mcpTools.map((t) => [`${CIVIC_MANIFEST.find((e) => e.tools.includes(t))!.alias}__${t.function.name}`, t.function.name]),
  );
});

test('startup checks: a name two sources share builds (their exposed names differ); one source declaring a name twice is refused', () => {
  const [socrata, dataCommons, boston] = CIVIC_MANIFEST;
  // Data Commons also declares `get_data`: the bare names collide, the exposed ones do not.
  const shared: CivicManifest = [socrata!, { ...dataCommons!, tools: [...dataCommons!.tools, socrata!.tools[0]!] }, boston!];
  assert.throws(() => assertUniqueToolNames(shared), 'the bare names do collide');
  assert.doesNotThrow(() => createCivicRouter(shared));
  // Data Commons declares its first tool, `resolve_entities`, twice: refused at construction.
  const twice: CivicManifest = [socrata!, { ...dataCommons!, tools: [...dataCommons!.tools, dataCommons!.tools[0]!] }, boston!];
  assert.throws(
    () => createCivicRouter(twice),
    (err: unknown) => err instanceof ToolNameError && /both exposed as "data_commons__resolve_entities"/.test(err.message),
  );
});

test('views: each civic entry\'s tools are its toolsFor in the bare view, byte for byte', () => {
  const [socrata, dataCommons, boston, ...hosted] = CIVIC_MANIFEST;
  assert.equal(JSON.stringify(socrataTools(BARE_VIEW)), JSON.stringify(socrata!.tools));
  assert.equal(JSON.stringify(dataCommonsTools(BARE_VIEW)), JSON.stringify(dataCommons!.tools));
  assert.equal(JSON.stringify(bostonTools(BARE_VIEW)), JSON.stringify(boston!.tools));
  // The three hosted sources' schemas are their servers' text, not the
  // package's: no toolsFor. The City Record pack's are the Socrata kind's,
  // so it has one, and its tools are its toolsFor in the bare view. The
  // hosted CKAN server's (since 0.12.0; in 0.11.0, the Boston pack's) are
  // the server's text: no toolsFor.
  assert.ok(hosted.length > 0, 'a control: entries after the three');
  for (const entry of hosted) {
    if (entry.base !== 'socrata') assert.equal(entry.toolsFor, undefined, `${entry.sourceId} has no toolsFor`);
    else assert.equal(JSON.stringify(entry.toolsFor!(BARE_VIEW)), JSON.stringify(entry.tools), `${entry.sourceId}: toolsFor in the bare view`);
  }
  assert.deepEqual(hosted.filter((entry) => entry.base !== undefined).map((entry) => entry.sourceId), ['nyc-record']);
  for (const entry of CIVIC_MANIFEST.slice(0, 3)) assert.equal(JSON.stringify(entry.toolsFor!(BARE_VIEW)), JSON.stringify(entry.tools));
});

test('kept from the website: the portal table is a plain-object lookup, so a prototype key reads the prototype', () => {
  assert.equal(getSkillForPortal('data.example.org'), '');
  assert.match(getSkillForPortal('data.cityofnewyork.us'), /erm2-nwe9/);
  // Not covered by the goldens; pinned so that a change to it is a decision, not a side effect.
  assert.equal(getSkillForPortal('constructor') as unknown, Object);
});
