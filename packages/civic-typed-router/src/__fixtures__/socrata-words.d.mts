// The types of `socrata-words.mjs`, for the router's tests.

export declare const SOCRATA_SENTENCE: string;
export declare const SOCRATA_WORDS: readonly { readonly place: string; readonly before: string; readonly after: string }[];
export declare function socrataWordsNow(text: string): string;
export declare function socrataWordsBefore(bytes: string): { bytes: string; places: string[] };
