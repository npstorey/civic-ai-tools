// The types of `data-commons-words.mjs`, for the router's tests.

export declare const DECLINED_SENTENCE: string;
export declare const DATA_COMMONS_RULE_WITH_CENSUS: string;
export declare const USE_WHEN_ENDING: string;
export declare const WORKED_EXAMPLE: string;
export declare const DATA_COMMONS_WORDS: readonly { readonly place: string; readonly before: string; readonly after: string }[];
export declare function dataCommonsWordsNow(text: string, places?: readonly string[]): string;
export declare function dataCommonsWordsBefore(bytes: string): { bytes: string; places: string[] };
export declare function dataCommonsMoved(configurations: readonly string[], options?: { ruled?: readonly string[]; described?: boolean }): Record<string, string[]>;
