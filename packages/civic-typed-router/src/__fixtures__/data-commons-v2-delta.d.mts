// The types of `data-commons-v2-delta.mjs`, for the router's tests.

export declare const OLD_TOOLS_SHA256: string;
export declare const OLD_TOOL_NAMES: readonly string[];
export declare const OLD_PREAMBLE_ENTRY: string;
export declare const OLD_SKILL_SHA256: Readonly<Record<string, string>>;

export declare function dataCommonsV2Tools(output: string, tools: readonly unknown[]): string;

export declare function dataCommonsV2Prompt(
  output: string,
  publicationHost: string | null,
  replacement: { readonly entry: string; readonly skill: string },
): string;

export declare function dataCommonsV2Names(names: readonly string[], newNames: readonly string[]): string[];
