// A source's tools as data (since 0.14.0): the tools file an npm-package
// inventory entry names, read into the schemas the router offers.
//
// The file is `inventory/tools/<sourceId>.json`, released at the inventory's
// tag: the tools of one package version that the entry offers, all or part of
// the server's list, as the server states them and in its order. The entry's `toolsRef.file` names it by the path below, and
// its `toolsRef.sha256` is `toolsSha256` over the schemas read here, which the
// loader checks as it checks a source's schemas in code. This module reads no
// file: the consumer passes the parsed JSON (`CivicKindsOptions.toolsFiles`).
//
// Nothing here falls back. A file that is not supplied, has any other shape,
// or is another package's or version's throws, and the inventory does not
// load.

import { InventoryLoadError, type InventoryServerEntry } from '../core/inventory.ts';
import type { FunctionToolSchema, JsonSchema } from '../core/types.ts';

/** A tools file's `schema`. */
export const TOOLS_FILE_SCHEMA = 'civic-tools/1';

/** The one path an entry's tools file has, relative to the inventory. */
export const toolsFilePath = (sourceId: string): string => `tools/${sourceId}.json`;

/** A tools file, parsed: these members and no other, at each level. */
export interface CivicToolsFile {
  readonly schema: typeof TOOLS_FILE_SCHEMA;
  /** The npm package and exact version the tools were listed by. */
  readonly package: string;
  readonly version: string;
  /** The server's `tools/list`, or the part of it the entry offers, in its
   *  order, three members a tool. */
  readonly tools: readonly { readonly name: string; readonly description: string; readonly inputSchema: JsonSchema }[];
}

/** Parsed tools files, by the path an entry's `toolsRef.file` states. */
export type CivicToolsFiles = { readonly [path: string]: unknown };

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const stated = (value: unknown): string => (value === undefined ? 'absent' : JSON.stringify(value));

/** The schemas of the tools file `entry` names, from `files`, held to the
 *  package and version the entry's hosting pins. Throws `InventoryLoadError`
 *  on `toolsRef.file`. */
export function toolsFromFile(entry: InventoryServerEntry, files: CivicToolsFiles, pinned: { readonly package: string; readonly version: string }): FunctionToolSchema[] {
  const fail = (message: string): never => {
    throw new InventoryLoadError(entry.alias, 'toolsRef.file', message);
  };
  const path = toolsFilePath(entry.sourceId);
  if (entry.toolsRef.file !== path) fail(`is ${stated(entry.toolsRef.file)}; this entry's tools file is ${stated(path)}`);
  if (!Object.hasOwn(files, path)) fail(`${stated(path)} was not supplied (civicKinds({ toolsFiles }))`);

  const only = (value: Record<string, unknown>, members: readonly string[], at: string): void => {
    const other = Object.keys(value).find((member) => !members.includes(member));
    if (other !== undefined) fail(`${path}: ${at} states ${stated(other)}; it states ${members.join(', ')} only`);
  };
  const file = files[path];
  if (!isObject(file)) return fail(`${path}: is not an object`);
  if (file.schema !== TOOLS_FILE_SCHEMA) fail(`${path}: schema is ${stated(file.schema)}; this router reads ${stated(TOOLS_FILE_SCHEMA)}`);
  only(file, ['schema', 'package', 'version', 'tools'], 'the file');
  for (const member of ['package', 'version'] as const) {
    if (file[member] !== pinned[member]) fail(`${path}: ${member} is ${stated(file[member])}; the entry's hosting pins ${stated(pinned[member])}`);
  }
  if (!Array.isArray(file.tools) || file.tools.length === 0) return fail(`${path}: tools is not a non-empty array`);
  return file.tools.map((tool: unknown, i): FunctionToolSchema => {
    const at = `tools[${i}]`;
    if (!isObject(tool)) return fail(`${path}: ${at} is not an object`);
    only(tool, ['name', 'description', 'inputSchema'], at);
    const { name, description, inputSchema } = tool;
    if (typeof name !== 'string' || name === '') return fail(`${path}: ${at}.name is not a non-empty string`);
    if (typeof description !== 'string') return fail(`${path}: ${at}.description is not a string`);
    if (!isObject(inputSchema)) return fail(`${path}: ${at}.inputSchema is not an object`);
    return { type: 'function', function: { name, description, parameters: inputSchema as JsonSchema } };
  });
}
