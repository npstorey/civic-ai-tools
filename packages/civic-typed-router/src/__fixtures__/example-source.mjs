// An invented npm-package source whose tools and guidance are data: its
// inventory entry and its tools file, as test inputs. No package, server or
// publisher of these names exists; every host is a reserved `example.org`
// one.
//
// The three tools hold what `canonicalJson` refuses and a real server's
// `tools/list` carries (numbers, booleans, a null default, a nested object),
// with `$schema` last, as a stdio server lists it. One description and the
// guidance text name the source's own tools in backticks, which the aliased
// view rewrites.
//
// Pure: the caller passes the router's hash functions, so this module imports
// nothing and runs under the router's tests (TypeScript), the capture script
// and the hub's `check:inventory` self-test (JavaScript) alike. Every call
// returns new objects, so a test may change its own copy.

export const EXAMPLE_SOURCE_ID = 'example-widgets';
export const EXAMPLE_ALIAS = 'example_widgets';
export const EXAMPLE_SWITCH = 'EXAMPLE_WIDGETS_HOSTING';
export const EXAMPLE_TOOLS_PATH = 'tools/example-widgets.json';

export const EXAMPLE_GUIDANCE = `## Example Widgets

Call \`find_widgets\` first, then \`get_widget\` with an id it returned. The register holds no prices.`;

const DRAFT = 'http://json-schema.org/draft-07/schema#';

/** The tools as the server lists them, in its order. */
const listed = () => [
  {
    name: 'find_widgets',
    description: 'Find widgets by name. Pass an id it returns to `get_widget`.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', minLength: 2, description: 'Words from the widget name' },
        limit: { type: 'integer', minimum: 1, maximum: 50, default: 10, description: 'How many to return' },
        filters: { type: 'object', properties: { active: { type: 'boolean', default: true } }, additionalProperties: false },
      },
      required: ['query'],
      additionalProperties: false,
      $schema: DRAFT,
    },
  },
  {
    name: 'get_widget',
    description: 'One widget by id.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, asOf: { type: ['string', 'null'], default: null } }, required: ['id'], $schema: DRAFT },
  },
  {
    name: 'list_makers',
    description: 'Every maker in the register.',
    inputSchema: { type: 'object', properties: {}, $schema: DRAFT },
  },
];

/** The tools file, parsed. */
export function exampleToolsFile() {
  return { schema: 'civic-tools/1', package: '@example/widgets-mcp', version: '1.2.3', tools: listed() };
}

/** The tools as the router hashes and offers them (the bare view). */
export function exampleFunctionTools(file = exampleToolsFile()) {
  return file.tools.map((tool) => ({ type: 'function', function: { name: tool.name, description: tool.description, parameters: tool.inputSchema } }));
}

/** The inventory entry. `router`: `{ toolsSha256, sha256Hex }`. */
export function exampleEntry(router) {
  return {
    kind: 'server',
    id: '@example/widgets-mcp@https://example.org/widgets-mcp',
    alias: EXAMPLE_ALIAS,
    sourceId: EXAMPLE_SOURCE_ID,
    displayName: 'Example Widgets MCP Server',
    description: 'A register of widgets and their makers, invented for a test. Holds no prices.',
    freshness: 'Live: every call queries the register as it stands.',
    configuration: { addressVariable: EXAMPLE_SWITCH, requirement: 'optional' },
    hostings: [
      {
        variant: 'sandbox',
        kind: 'npm-package',
        package: '@example/widgets-mcp',
        version: '1.2.3',
        commit: 'a0'.repeat(20),
        outbound: ['widgets.example.org'],
        runsAt: 'instance-sandbox',
        logging: [{ statedBy: 'instance', role: 'sandbox-platform' }],
      },
    ],
    consentDefault: 'ask-first',
    publisher: 'Example Register',
    prompt: { citation: 'the widget id (for Example Widgets)', lockMention: 'the Example Widgets server for widgets' },
    serverType: 'npm-package',
    api: { platform: 'custom-api', host: 'widgets.example.org' },
    place: { country: 'unstated', level: 'unstated', names: ['Nowhere'] },
    categories: ['economy-labor'],
    provenance: { addedOn: '2026-12-27', from: 'hand', by: 'invented for a test', sourceUrl: 'https://example.org/widgets-mcp' },
    toolsRef: { toolNames: listed().map((tool) => tool.name), sha256: router.toolsSha256(exampleFunctionTools()), file: EXAMPLE_TOOLS_PATH },
    guidanceRef: { kind: 'inline', text: EXAMPLE_GUIDANCE, blockSha256: router.sha256Hex(EXAMPLE_GUIDANCE) },
  };
}

/** The same entry with no tools file named: what a router with no code for
 *  the source holds, through 0.13.2 and since. */
export function exampleHeldEntry(router) {
  const entry = exampleEntry(router);
  delete entry.toolsRef.file;
  return entry;
}

/** `doc` with the invented entry last. The document's `version` is left as it
 *  is: this is a test input, not a version of the inventory. */
export function withExample(doc, router, entry = exampleEntry(router)) {
  return { ...doc, entries: [...doc.entries, entry] };
}
