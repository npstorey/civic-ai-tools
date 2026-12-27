// The civic content: the civic sources' manifest entries, their texts, the
// one-portal lock, the prompt frame and the configuration reader. May import
// `../core/`; core never imports from here.

export {
  CIVIC_DOMAIN,
  CIVIC_MANIFEST,
  civicRouter,
  createCivicRouter,
  type BuildSystemPromptInput,
  type CivicRouter,
  type DirectoryPromptInput,
  type HarnessDefinitionInput,
  type InLoopSystemPromptInput,
  type LoadSourceToolInput,
  type SearchSourcesInput,
  type SourceHit,
} from './router.ts';
export { CIVIC_INVENTORY, CIVIC_KINDS, civicKinds, type CivicKindsOptions } from './inventory.ts';
export { TOOLS_FILE_SCHEMA, toolsFilePath, type CivicToolsFile, type CivicToolsFiles } from './tools-file.ts';
export type {
  CivicGuidanceContext,
  CivicManifest,
  CivicManifestEntry,
  CivicPortalLock,
  CivicPromptParts,
  InstructionsFetcher,
  PromptFetcher,
} from './context.ts';
export {
  BOSTON_OPENCONTEXT_ADDRESS_VARIABLE,
  CKAN_ADDRESS_VARIABLE,
  configuredAddresses,
  configuredSources,
  DATA_COMMONS_ADDRESS_VARIABLE,
  DATA_COMMONS_DEFAULT_ADDRESS,
  DATA_COMMONS_KEY_VARIABLE,
  HOSTING_SANDBOX,
  HOSTING_SWITCH_NAME,
  manifestConfiguredSources,
  manifestPacksOutsideLock,
  NYC_CHARTER_HOSTING_SANDBOX,
  NYC_CHARTER_HOSTING_VARIABLE,
  NYC_CHECKBOOK_HOSTING_VARIABLE,
  NYS_LEGISLATION_HOSTING_VARIABLE,
  readManifestEnv,
  readMcpEnv,
  SOCRATA_ADDRESS_VARIABLE,
  socrataPackPortal,
  type ConfigurationSource,
  type McpRegistryEnv,
} from './env.ts';
export {
  getSkillForPortal,
  SOCRATA_ENTRY,
  SOCRATA_SKILL_FALLBACK,
  SOCRATA_TOOL_NAMES,
  SOCRATA_TOOLS,
  socrataGuidanceText,
  socrataSkillFallback,
  socrataTools,
} from './socrata.ts';
export {
  DATA_COMMONS_ENTRY,
  DATA_COMMONS_TOOL_NAMES,
  DATA_COMMONS_TOOLS,
  dataCommonsGuidanceText,
  dataCommonsSkill,
  dataCommonsTools,
} from './data-commons.ts';
export {
  BOSTON_OPENCONTEXT_ENTRY,
  BOSTON_OPENCONTEXT_SKILL,
  BOSTON_OPENCONTEXT_TOOL_NAMES,
  BOSTON_OPENCONTEXT_TOOLS,
  bostonGuidanceText,
  bostonSkill,
  bostonTools,
} from './boston.ts';
export {
  NYC_CHARTER_ENTRY,
  NYC_CHARTER_HOSTING,
  NYC_CHARTER_SANDBOX_VARIANT,
  NYC_CHARTER_TOOL_NAMES,
  NYC_CHARTER_TOOLS,
} from './nyc-charter.ts';
export {
  NYC_CHECKBOOK_ENTRY,
  NYC_CHECKBOOK_HOSTING,
  NYC_CHECKBOOK_SANDBOX_VARIANT,
  NYC_CHECKBOOK_TOOL_NAMES,
  NYC_CHECKBOOK_TOOLS,
} from './nyc-checkbook.ts';
export { NYC_RECORD_ENTRY } from './nyc-record.ts';
export { CKAN_GUIDANCE, CKAN_SERVER_ENTRY, CKAN_SERVER_SOURCE_ID, CKAN_SERVER_TOOL_NAMES, CKAN_TOOL_NAMES, CKAN_TOOLS } from './ckan.ts';
export { CKAN_BOSTON_RULE, CKAN_SERVER_WORDS } from './ckan-words.ts';
export { RETIRED_PACKS, retiredPack, type RetiredPack } from './retired.ts';
export {
  NYS_LEGISLATION_ENTRY,
  NYS_LEGISLATION_HOSTING,
  NYS_LEGISLATION_SANDBOX_VARIANT,
  NYS_LEGISLATION_TOOL_NAMES,
  NYS_LEGISLATION_TOOLS,
} from './nys-legislation.ts';
export {
  lockedFetch,
  lockedGetData,
  lockedSearch,
  lockSocrataTools,
  portalLockSection,
  portalLockSectionFor,
} from './portal-lock.ts';
export {
  ALL_SOURCES,
  civicCitation,
  civicPreambleEntry,
  composeOutro,
  composePreamble,
  CROSS_SOURCE_PREAMBLE,
  crossSourcePreamble,
  DIRECTORY_FRESHNESS_LABEL,
  DIRECTORY_HEADING,
  DIRECTORY_PARAGRAPH,
  directoryFrameFor,
  FIND_SOURCE_RESULT_TEXT,
  FIND_SOURCE_TOOL_TEXT,
  introFor,
  LOAD_SOURCE_TOOL_TEXT,
  outroFor,
  sourceCountWord,
  type PromptSource,
  type CitedSourceId,
  type SourceId,
} from './prompt-frame.ts';
