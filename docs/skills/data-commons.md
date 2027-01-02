# Data Commons Companion Skill — Base Guidance

Universal guidance for querying federal and international statistical data through the Google Data Commons MCP server.

## Purpose and when to use

Data Commons is a unified knowledge graph of aggregated statistics from authoritative sources: U.S. Census Bureau (ACS, Decennial), BLS, CDC, Department of Education, EPA, and many international statistical agencies. Use it for demographic, labor, health, education, and environment indicators — anything that answers "how many people / what share / what rate" for a place and a time. Where a U.S. Census Bureau source is listed, use that source for Census figures (ACS, Decennial); otherwise use Data Commons. If that source is unavailable for this question, use Data Commons for them and say so.

- **Use Data Commons when** the question needs a BLS / CDC / NCES / EPA figure with an auditable source and vintage, or an ACS / Decennial figure when no U.S. Census Bureau source is listed or the one listed is unavailable for this question.
- **Use Socrata when** the question is about city operational data (311, permits, crime, inspections, licenses, payroll, violations) or data that changes daily.
- **Use both when** equity questions need operational data joined against demographic context; where a U.S. Census Bureau source is listed and available, take Census figures from that source. See *Cross-source decision logic* below.

## Three-tool workflow

Data Commons exposes three tools:

| Tool | Purpose |
|------|---------|
| `resolve_entities` | Resolve place and other entity names to DCIDs, and name the types of the places inside a place |
| `search_indicators` | Find the variable DCIDs matching one concept, kept to variables with data for the entity DCIDs given |
| `get_observations` | Retrieve values, with their source, for variable DCIDs at entity DCIDs (latest, a date, or a date range) |

**The default workflow is three steps: resolve the places, find the variable, then get the observations.** A place goes to `search_indicators` and `get_observations` as an entity DCID in `entity_dcids`, never as a name, and every DCID comes from a tool result. Do not skip `search_indicators`: Data Commons has hundreds of thousands of statistical variables with precise, non-obvious names, and a guessed DCID burns tool calls on empty responses or returns the wrong series.

### Worked example

User: *"What is the unemployment rate in Manhattan?"*

1. Call `resolve_entities` with the qualified name "New York County, New York, United States" (Manhattan). Check the candidate's name and type: its DCID is `geoId/36061`.
2. Call `search_indicators` with the query "unemployment rate" and `entity_dcids` `["geoId/36061"]`. The response lists candidate variable DCIDs, such as `UnemploymentRate_Person`, kept to those with data for that county.
3. Call `get_observations` with `variable_dcids` `["UnemploymentRate_Person"]` and `entity_dcids` `["geoId/36061"]`, and no `date`, for the latest observation. The response gives the value, its date, and its `source_metadata`.
4. Report the figure with its source (`import_name`, and `provenance_url` when present) and its date.

Give `resolve_entities` every name fully qualified, with its type word and parent places ("Cook County, Illinois, United States", not "Cook"), and check each candidate's name and type before using its DCID. A row with an empty `dcid` means the name was not resolved.

Echo the DCIDs you picked back to the user so selection mistakes get caught before they propagate.

## DCID patterns

Every place and every statistical variable in Data Commons has a **DCID** (Data Commons identifier). Two families matter most. The patterns below help you read and check the DCIDs that `resolve_entities` and `search_indicators` return; take each DCID from a tool result, never build one from a pattern.

### Place DCIDs

| Pattern | Example | Meaning |
|---------|---------|---------|
| `country/USA` | `country/USA` | Country |
| `geoId/XX` | `geoId/36` | US state (2-digit FIPS — 36 = New York) |
| `geoId/XXXXX` | `geoId/36061` | US county (5-digit FIPS — 36061 = NY County / Manhattan) |
| `geoId/XXXXXXX` | `geoId/3651000` | US city or incorporated place (7-digit FIPS — 3651000 = New York City) |
| `geoId/<11-digit FIPS>` | `geoId/36061010100` | US census tract |
| `geoId/<12-digit FIPS>` | `geoId/360610101001` | US census block group |
| `zip/XXXXX` | `zip/10001` | ZIP Code Tabulation Area (ZCTA) |

Place hierarchies nest: block group → tract → county → state → country. Always pass `get_observations` the most specific DCID the question permits, and verify with the user whether "Manhattan" means the county (`geoId/36061`), the borough neighborhood, or a narrower slice before committing.

### Variable DCIDs

Variable DCIDs are mixed-case, loosely snake-case-ish, and often long and descriptive:

- `Count_Person` — total population
- `Median_Income_Household` — median household income
- `Count_Person_BelowPovertyLevelInThePast12Months` — persons below poverty (ACS count)
- `Percent_Person_BelowPovertyLevelInThePast12Months` — same, as a percent

Never invent a variable DCID from pattern-matching against similar-looking ones. Always discover it with `search_indicators`.

## Small-area coverage and limitations

Data Commons natively supports **US census tract**, **US census block group**, **ZCTA** (`zip/XXXXX`), county, state, and country place types.

For every place of a type inside a place ("every county in New York State", "every tract in Manhattan"), resolve only the parent place, with `child_entity_type_hints` (e.g. `["county"]`). The result's `candidate_child_entity_types` names the types the places under the parent have, each with a `child_entity_type_dcid` (e.g. `County`). Pass the parent as the only DCID in `entity_dcids` and that type as `child_entity_type_dcid` to `search_indicators`, then to `get_observations`, which returns one row per child place (with at most 2 variables per call). Do not resolve the children one by one, and never report a parent place's value as if it were each child's.

Data Commons does **NOT** natively support NYC community districts, city council districts, Neighborhood Tabulation Areas, Chicago community areas, or arbitrary municipal boundaries beyond incorporated-place FIPS codes.

For civic analyses that need community-district or council-district resolution, the current pattern is to **work at the census tract level** and state the geography choice explicitly in the output. A tract-to-admin-geography crosswalk utility is planned as follow-up work and tracked separately; do not emulate it by guessing tract memberships.

## Aggregation semantics — silent wrong answers

**This is the single biggest risk of Data Commons queries.** Unlike a SoQL error that returns 0 rows or a 400 status, a wrong Data Commons query returns a plausible-looking but incorrect number. No exception, no warning, no hint that the variable, time range, or place type was off.

To prevent silent wrong answers:

1. **Verify the variable matches intent.** If the user asks for "poverty rate," return the percent variable (`Percent_Person_BelowPovertyLevelInThePast12Months`), not the raw count. When `search_indicators` returns multiple candidates, echo the top 2-3 and narrate your choice.
2. **Confirm the place type.** A "Manhattan" answer at county resolution is a different number than at block-group resolution. State which place type you queried: *"I queried at the county level (NY County, `geoId/36061`)."*
3. **Surface the vintage.** ACS releases annually; "2023" could be ACS 1-Year 2023 or ACS 5-Year 2019-2023 depending on availability. Put the vintage inline with the value, not in a footnote.
4. **Cite the source.** Each variable in a `get_observations` result carries `source_metadata`: `import_name` (the dataset), `provenance_url` (where its publisher serves it), and its unit and measurement method. Surface these alongside the number. A figure without its source is not a Data Commons answer.
5. **Read the scale.** A `scaling_factor` in `source_metadata` is the denominator of a rate: a value of 28.4 with `scaling_factor` "100" is 28.4%.
6. **Flag ambiguity.** If `search_indicators` returns several plausible variables and you cannot confidently narrow, stop and ask the user to clarify before returning a number.

## Cross-source decision logic

When a question touches both demographic data (a U.S. Census Bureau source where one is listed and available, otherwise Data Commons) and civic operational data (Socrata), plan the work before making tool calls:

1. **Split the question.** Which part is demographic, which is operational?
2. **Fetch operational data from Socrata** at the most specific geography it supports.
3. **Fetch demographic data from a U.S. Census Bureau source where one is listed and available, otherwise from Data Commons**, at census tract, or the nearest supported geography.
4. **Join on tract DCID** (or the tract GEOID, from a U.S. Census Bureau source), not on mismatched place types. If a question cannot be answered at tract resolution (e.g., "by community district"), explain the geography gap rather than joining across mismatched units.
5. **Attribute each number to its source in the output.** The reader should see at a glance which figures came from which source.

If a question is genuinely ambiguous — "how many New Yorkers earn under $50k?" could be ACS or NYC payroll — ask one brief clarifying question before querying.

## Attribution and provenance

Attribute every Data Commons observation with the **source dataset** (its `import_name`, from `source_metadata`), the **statistical agency** (e.g., "U.S. Census Bureau"), the `provenance_url` when present, and the **entity DCID** and **variable DCID** used, so the answer is reproducible.

When a Data Commons call is part of an analysis published as a record package on civicaitools.org, the provenance graph captures the DCIDs, variable, vintage, and place type automatically. It emits Data Commons as a distinct `prov:Agent` alongside Socrata agents so a reader verifying the package can tell exactly which numbers came from which source.

## Empty or unrelated results

`search_indicators` returns its closest matches even when none of them fits, so compare their names against the question. If it returns nothing, or nothing that fits, it usually means one of:

1. The variable exists but is suppressed at that resolution (ACS small-area non-publication)
2. The place is wrong — re-check what `resolve_entities` returned for it (an empty `dcid`, or a candidate of another type). Do not drop `entity_dcids` and retry: the variables it leaves out have no data for that place
3. The question cannot be answered from Data Commons and needs a different source (Socrata, a direct API, or web search)

Stop after three attempts at one concept that find nothing that fits. Do not fabricate a value. Report the empty result, state the DCID and query you tried, and suggest a narrower geography or an alternative source.
