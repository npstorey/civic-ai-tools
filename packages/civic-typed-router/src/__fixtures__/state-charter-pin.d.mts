// The types of `state-charter-pin.mjs`, for the router's tests.

import type * as Router from '../index.ts';

export declare function atNewStateAndCharterPins(doc: Router.InventoryDocument): Router.InventoryDocument;
export declare function withNewStateAndCharterWords(doc: Router.InventoryDocument): Router.InventoryDocument;
export declare function stateAndCharterBefore(bytes: string, router: typeof Router): { bytes: string; places: string[] };
export declare function stateAndCharterMoved(configurations: { on: readonly string[]; off: readonly string[]; described?: boolean }): Record<string, string[]>;
