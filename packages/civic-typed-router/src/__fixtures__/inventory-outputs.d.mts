// The types of `inventory-outputs.mjs`, for the router's tests.

import type * as Router from '../index.ts';

export declare const FROZEN_INVENTORIES: Readonly<Record<string, string>>;
export declare function outputsOf(router: typeof Router, doc: Router.InventoryDocument, kinds?: typeof Router.CIVIC_KINDS): Promise<Record<string, unknown>>;
export declare function bytesOf(value: unknown): string;
