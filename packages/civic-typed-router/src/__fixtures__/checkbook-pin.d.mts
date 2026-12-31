// The types of `checkbook-pin.mjs`, for the router's tests.

import type * as Router from '../index.ts';

export declare function atNewPin(doc: Router.InventoryDocument): Router.InventoryDocument;
export declare function checkbookBefore(bytes: string, router: typeof Router): { bytes: string; places: string[] };
export declare function checkbookMoved(configurations: { on: readonly string[]; off: readonly string[] }): Record<string, string[]>;
