// The types of `inventory-outputs.mjs`, for the router's tests.

import type * as Router from '../index.ts';

export declare const FROZEN_INVENTORIES: Readonly<Record<string, string>>;
export declare const PUBLISHED_OVER: Readonly<Record<string, Readonly<Record<string, string>>>>;
type Configurations = Readonly<Record<string, (router: typeof Router, manifest: Router.Manifest) => Router.McpRegistryEnv>>;
export declare const CENSUS_ON: Configurations;
export declare const EVERY_SOURCE_ON: Configurations;
export declare function outputsOf(router: typeof Router, doc: Router.InventoryDocument, kinds?: typeof Router.CIVIC_KINDS, more?: Configurations): Promise<Record<string, unknown>>;
export declare function bytesOf(value: unknown): string;
