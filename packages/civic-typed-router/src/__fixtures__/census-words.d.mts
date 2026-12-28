// The types of `census-words.mjs`, for the router's tests.

export declare const CENSUS_WORDS: readonly { readonly place: string; readonly before: string; readonly after: string }[];
export declare function censusWordsNow(text: string, places?: readonly string[]): string;
export declare function censusWordsBefore(bytes: string): { bytes: string; places: string[] };
