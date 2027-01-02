// The types of `census-available-words.mjs`, for the router's tests.

export declare const CENSUS_AVAILABLE_WORDS: readonly { readonly place: string; readonly before: string; readonly after: string }[];
export declare function censusAvailableNow(text: string, places?: readonly string[]): string;
export declare function censusAvailableBefore(bytes: string): { bytes: string; places: string[] };
export declare function censusAvailableMoved(configurations: { on: readonly string[]; off: readonly string[] }): Record<string, string[]>;
