// The types of `example-source.mjs`, for the router's tests.

import type { FunctionToolSchema, InventoryDocument, InventoryServerEntry } from '../index.ts';

/** A value a test may change to a wrong one. */
export interface ExampleToolsFile {
  schema: string;
  package: string;
  version: string;
  tools: { name: string; description: string; inputSchema: Record<string, unknown> }[];
}

interface Hashes {
  readonly toolsSha256: (tools: readonly FunctionToolSchema[]) => string;
  readonly sha256Hex: (text: string) => string;
}

export declare const EXAMPLE_SOURCE_ID: string;
export declare const EXAMPLE_ALIAS: string;
export declare const EXAMPLE_SWITCH: string;
export declare const EXAMPLE_TOOLS_PATH: string;
export declare const EXAMPLE_GUIDANCE: string;
export declare function exampleToolsFile(): ExampleToolsFile;
export declare function exampleFunctionTools(file?: ExampleToolsFile): FunctionToolSchema[];
export declare function exampleEntry(router: Hashes): InventoryServerEntry;
export declare function exampleHeldEntry(router: Hashes): InventoryServerEntry;
export declare function withExample(doc: InventoryDocument, router: Hashes, entry?: InventoryServerEntry): InventoryDocument;
