// The types of `hundred-inventory.mjs`, for the router's tests.

import type { InventoryDocument, InventoryPackEntry, McpListedTool } from '../index.ts';

export declare const HUNDRED: number;

export declare function hundredInventory(input: {
  readonly file: InventoryDocument;
  readonly codeIds: readonly string[];
  readonly router: {
    readonly packHash: (entry: InventoryPackEntry) => string;
    readonly mcpToolSchemaSha256: (tool: McpListedTool) => string;
  };
  readonly capture: { readonly initialize: { readonly serverInfo: { readonly name: string; readonly version: string } }; readonly tools: readonly McpListedTool[] };
}): InventoryDocument;
