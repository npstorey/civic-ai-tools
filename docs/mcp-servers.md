<!-- AUTO-GENERATED from data/mcp-servers.json. Do not edit directly. Run: npm run generate-directory-md -->

# Civic Data MCP Servers

A directory of MCP servers for accessing civic and public data. Servers marked **Included** are pre-configured in this repo's setup.

*Last surveyed: August 2026 (2026-08-12). Sources: GitHub, official MCP Registry, Glama, PulseMCP, mcpservers.org, mcp.so, Smithery, LobeHub, Playbooks.*

**This is a point-in-time survey, not a live status feed.** Every entry below states what was true on 2026-08-12; projects are archived, renamed, and revived between surveys. Check the linked repository before relying on an entry, and open an issue if you find one that has drifted.

## Included in civic-ai-tools

| Server | Data Source | Transport | Maintainer | Notes |
|--------|------------|-----------|------------|-------|
| [socrata-mcp-server](https://github.com/npstorey/socrata-mcp-server) | Socrata open data portals (NYC, Chicago, SF, etc.) | stdio, http | [@npstorey](https://github.com/npstorey) | Pre-configured for NYC Open Data. Supports any Socrata portal. npm. |
| [datacommons-mcp](https://github.com/datacommonsorg/agent-toolkit) | Google Data Commons (UN, Census, WHO, CDC, etc.) | stdio, http | [@datacommonsorg](https://github.com/datacommonsorg) | Hosted HTTPS endpoint at api.datacommons.org/mcp (Google Cloud, free, launched 2026-02-09). Aggregates data from hundreds of sources. Free API key from apikeys.datacommons.org. Docs at docs.datacommons.org/mcp. The docs link Google's privacy policy (policies.google.com/privacy), which states that Google collects information about activity in its services and that its servers record requests, and gives no retention period (read 2026-10-18). |

## Other Socrata / Open Data Portal Servers

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [Socrata-MCP](https://github.com/Thomas-TyTech/Socrata-MCP) | Socrata open data portals | stdio | [@Thomas-TyTech](https://github.com/Thomas-TyTech) | Active | From a Tyler Technologies developer. Natural language queries generate insights. |
| [opengov-mcp-server](https://github.com/srobbin/opengov-mcp-server) | Socrata open data portals | stdio | [@srobbin](https://github.com/srobbin) | Inactive | No API key required. Available via npx. Built by co-founder of Chi Hack Night. No repository commits since 2025-04-09 (verified 2026-08-12). |
| [open-data-mcp](https://github.com/leomerida15/open-data-mcp) | Socrata open data portals | stdio | [@leomerida15](https://github.com/leomerida15) | Active | Socrata-based open data MCP. |
| [nyc-mcp](https://lobehub.com/pl/mcp/forest-builds-nyc-mcp) | NYC Open Data (2,000+ datasets) | stdio | [@forest-builds](https://github.com/forest-builds) | Active | NYC-specific. City services, housing, transportation, events, spending. |
| [boston-core-mcp](https://github.com/thealphacubicle/boston-core-mcp) | Analyze Boston (data.boston.gov) — 311 requests, crime, permits, transit, budget, housing, and more | http | City of Boston DoIT | Active | Official. V1 prototype; superseded by OpenContext (see opencontext entry) — the same author's v2 generalized framework. Deployed on AWS Lambda with CI/CD. 5 tools: search datasets, list all datasets, get dataset info, query data, get schema. Listed on mcpmarket.com/server/boston-core. |
| [opencontext](https://github.com/CityOfBoston/OpenContext) | Analyze Boston (data.boston.gov) — 311 requests, crime, permits, transit, budget, housing, property assessments (CKAN-based) | http | City of Boston DoIT | Beta | Official. Generalized framework designed for other cities to fork and deploy against their own portals ("one fork = one MCP server"). 6 tools: ckan__search_datasets, ckan__get_dataset, ckan__query_data, ckan__get_schema, ckan__execute_sql, ckan__aggregate_data. Ships SQL/SoQL validators with regex safety checks. Supersedes boston-core-mcp prototype by the same author. Upstream dev hub at github.com/thealphacubicle/OpenContext. MIT-licensed and self-hostable. The City's terms of use and privacy policy for its digital services (boston.gov) state that server logs and metadata are collected automatically, and that records are kept under the City's records retention schedule (read 2026-10-18). |
| [nyc-record-mcp](https://github.com/BetaNYC/nyc-record-mcp) | NYC Open Data — City Record Online (dataset dg92-zbpx) | stdio | [@BetaNYC](https://github.com/BetaNYC) | Active | No API key required (optional SOCRATA_APP_TOKEN for higher rate limits). Needs network: every tool queries NYC Open Data. README credits socrata-mcp-server as inspiration for its SODA API pattern. Published on npm as @betanyc/nyc-record-mcp since 2026-05-21; latest release 1.1.0 (npm and GitHub, 2026-07-22; `gitHead` 6c52a53). `@typedstandards/civic-typed-router` (from 0.6.0) carries it as the source `nyc-record`, pinned at 1.1.0 and switched off by default, which an instance runs itself when `NYC_RECORD_HOSTING=sandbox`; its sandbox may reach data.cityofnewyork.us only. |
| [nyc-311-mcp](https://github.com/BetaNYC/nyc-311-mcp) | NYC 311 Public API (NYC API Portal) | stdio | [@BetaNYC](https://github.com/BetaNYC) | Active | Requires a free NYC_311_API_KEY subscription key from api-portal.nyc.gov. Needs network. serverInfo reports version 1.0.0; the npm package is 1.1.0. Published on npm as @betanyc/nyc-311-mcp since 2026-06-22; latest release 1.1.0 (npm and GitHub, 2026-07-22). |

## U.S. Federal Government Servers

### Official (agency-maintained)

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [census-mcp](https://github.com/uscensusbureau/us-census-bureau-data-api-mcp) | U.S. Census Bureau / ACS | stdio | U.S. Census Bureau | Active | Official. Built with MCP TypeScript SDK. Requires `CENSUS_API_KEY`. Uses local Postgres for robust search. |
| [govinfo-mcp](https://github.com/usgpo/api) | GovInfo (Congressional Record, Federal Register, CFR) | stdio | U.S. Government Publishing Office | Beta | Official. Access to all three branches of federal government publications. GitHub. |

### Community-built

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [us-gov-open-data-mcp](https://github.com/lzinga/us-gov-open-data-mcp) | 40+ federal APIs (Census, EPA, NOAA, FDA, SEC, BLS, FRED, FEC, FBI, USDA, CDC, etc.) | stdio, http | [@lzinga](https://github.com/lzinga) | Active | 300+ tools. TypeScript SDK, caching, retry logic, selective module loading. 20+ APIs need no key. Featured on Hacker News. |
| [gov-mcp-servers](https://github.com/martc03/gov-mcp-servers) | 13 government data sources | stdio, http | [@martc03](https://github.com/martc03) | Active | Unified gateway packaging 13 production servers. Listed on official MCP Registry. |
| [mcp-civic-data](https://github.com/EricGrill/mcp-civic-data) | 7 federal APIs (NOAA, Census, NASA, World Bank, Data.gov, EU) | stdio | [@EricGrill](https://github.com/EricGrill) | Active | 22 tools. No API keys required for most. Good starter server. |
| [datagov-mcp-server](https://github.com/melaodoidao/datagov-mcp-server) | Data.gov | stdio | [@melaodoidao](https://github.com/melaodoidao) | Inactive | Search packages, view datasets, list groups/tags from the federal open data portal. No repository commits since 2025-04-09 (verified 2026-08-12). |
| [usaspending-mcp-server](https://github.com/thsmale/usaspending-mcp-server) | USAspending.gov | http | [@thsmale](https://github.com/thsmale) | Active | Federal spending data. Streamable HTTP transport. |
| [capture-mcp-server](https://github.com/blencorp/capture-mcp-server) | SAM.gov + USAspending.gov + Tango | stdio, http | [@blencorp](https://github.com/blencorp) | Active | 15 tools for government contracting. Returns both human-readable text and structured JSON. |

## U.S. Legislative & Legal Servers

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [CongressMCP](https://github.com/amurshak/congressMCP) | Congress.gov (bills, votes, members, committees) | stdio, http | Lawgiver.ai | Active | 6 tool suites, 113 functions. Free tier: 500 calls/month; Pro: $19/month. GitHub. |
| [congress-gov-mcp](https://github.com/AshwinSundar/congress_gov_mcp) | Congress.gov API v3 | stdio | [@AshwinSundar](https://github.com/AshwinSundar) | Inactive | Bills, amendments, voting records, committee info, member details. No repository commits since 2025-06-30 (verified 2026-08-12). |
| [legiscan-mcp](https://github.com/sh-patterson/legiscan-mcp) | LegiScan (all 50 states + Congress) | stdio | [@sh-patterson](https://github.com/sh-patterson) | Active | Search bills, get full text, track votes, look up legislators. Requires API key. |
| [us-legal-mcp](https://github.com/JamesANZ/us-legal-mcp) | Congress + Federal Register + CourtListener | stdio | [@JamesANZ](https://github.com/JamesANZ) | Active | Multi-source aggregation for legal research. |
| [courtlistener-mcp](https://github.com/blakeox/courtlistener-mcp) | CourtListener (3,352 U.S. courts) | stdio, http | [@blakeox](https://github.com/blakeox) | Active | 20+ tools. Opinions, dockets, judges, oral arguments, financial disclosures. |
| [umbrella-terminal-mcp](https://github.com/TheBlackCompany/umbrella_terminal_mcp) | Colorado legislative intelligence | stdio | [@TheBlackCompany](https://github.com/TheBlackCompany) | Active | 67 tools. Bills, statutes, rules, campaign finance. State-specific. |
| [nyc-council-mcp](https://github.com/BetaNYC/nyc-council-mcp) | NYC Council Legistar API, jehiah/nyc_legislation archive (local index) | stdio | [@BetaNYC](https://github.com/BetaNYC) | Active | No API key required since 2.0.0. LEGISTAR_TOKEN (free) enables 8 live Legistar tools, LEGISTAR_DB_PATH enables 13 local-index tools, and both together give 20 (get_bill_history is in both sets). The local index is built from a one-time clone of the nyc_legislation archive (~920 MB); local-only mode needs no network after that. Credits @jehiah / intro.nyc as predecessor work on the Legistar API. Published on npm as @betanyc/nyc-council-mcp since 2026-05-19; latest release 2.6.0 (npm and GitHub, 2026-07-27). |
| [nyc-charter-laws-rules](https://github.com/BetaNYC/nyc-charter-laws-rules) | NYC Charter, NYC Administrative Code, Rules of the City of New York | stdio | [@BetaNYC](https://github.com/BetaNYC) | Active | No API key required. Runs with no network: the section index ships in the npm package (22,185 sections in 0.3.1; the Charter and the Administrative Code current through Local Law 2026/147, the Rules through rules effective 2026-10-04, as its get_version tool reports). Since 2026-10-12 the publisher's daily refresh releases a patch version on npm whenever the law text changes (`release.yml` at b784cb7), so the npm package carries the refreshed index. Features a three-layer legal-disclaimer pattern (tool descriptions + response footer + get_version instruction) so responses cannot be returned without grounding caveats. serverInfo reports the package version (0.3.1). Published on npm as @betanyc/nyc-charter-laws-rules since 2026-05-21; latest release 0.3.1 (npm and GitHub, 2026-10-12; `gitHead` b784cb7). Five tools: search, get_section, list_titles, get_title, get_version. `@typedstandards/civic-typed-router` (from 0.3.0) carries it as the source `nyc-charter`, pinned at 0.3.1, which an instance runs itself when `NYC_CHARTER_HOSTING=sandbox` (verified 2026-10-16); since 0.4.0 the router carries it as the hosting variant `sandbox` (ADR-0036). |
| [nys-openlegislation-mcp](https://github.com/BetaNYC/nys-openlegislation-mcp) | NYS Open Legislation API (New York State Senate) | stdio | [@BetaNYC](https://github.com/BetaNYC) | Active | Requires a free NYS_LEGISLATION_API_KEY. An optional local SQLite corpus, built with the key from a repository clone (the sync scripts are not in the npm package), enables local-only mode, which needs no network; 5 of the 24 tools have no local coverage (the README at 2.4.0). Without a key or a corpus the server exits at start; the key is sent in the request URL. Published on npm as @betanyc/nys-openlegislation-mcp since 2026-05-22; latest release 2.4.0 (npm, 2026-10-12; `gitHead` cc069c4); serverInfo reports version 2.3.0. `@typedstandards/civic-typed-router` (from 0.6.0) carries it as the source `nys-legislation`, pinned at 2.4.0 and switched off by default, which an instance runs itself when `NYS_LEGISLATION_HOSTING=sandbox` and supplies the key; its sandbox may reach legislation.nysenate.gov only. |

## U.S. Elections & Campaign Finance

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [fec-mcp-server](https://github.com/sh-patterson/fec-mcp-server) | Federal Election Commission | stdio | [@sh-patterson](https://github.com/sh-patterson) | Active | Candidates, donations, spending, Super PAC activity, donor search. |

## U.S. Census & Demographics

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [open-census-mcp-server](https://github.com/brockwebb/open-census-mcp-server) | U.S. Census Bureau | stdio | [@brockwebb](https://github.com/brockwebb) | Active | Natural language to Census variable codes via semantic matching. |
| [mcp-census](https://github.com/shawndrake2/mcp-census) | U.S. Census Bureau | stdio | [@shawndrake2](https://github.com/shawndrake2) | Active | Demographics, population, income, housing data. |
| [censuschat](https://github.com/smach/censuschat) | U.S. Census Bureau | stdio | [@smach](https://github.com/smach) | Active | R package + MCP server with web chat interface and LLM evaluation framework. |
| [census-mcp-server](https://github.com/cyanheads/census-mcp-server) | U.S. Census Bureau | stdio, http | [@cyanheads](https://github.com/cyanheads) | Active | Community server, not the Census Bureau's. Eight tools, none of which writes. Free: requires a `CENSUS_API_KEY`, which the Census Bureau issues at no cost. The code is public (Apache-2.0). Published on npm as @cyanheads/census-mcp-server; needs Node.js 24 or later. Read at release 0.9.2 (GitHub tag v0.9.2). |

## U.S. Health & Public Health

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [mimilabs](https://www.mimilabs.ai/mcp) | 50+ CMS/CDC/FDA datasets | stdio | [@mimilabs](https://github.com/mimilabs) | Active | Medicare, Medicaid, CDC, FDA, hospital quality, provider directories. |
| [medicare-mcp](https://github.com/openpharma-org/medicare-mcp) | CMS Medicare | stdio | [@openpharma-org](https://github.com/openpharma-org) | Active | Provider and claims data. |
| [PopHIVE MCP](https://pophive.yale.edu) | CDC + Epic Cosmos EHR | stdio | [@Yale](https://github.com/Yale) | Active | Near real-time health data combining CDC and Epic Cosmos EHR. Featured on Claude. |

## U.S. Economic Data

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [fred-mcp-server](https://github.com/stefanoamorelli/fred-mcp-server) | FRED (Federal Reserve Economic Data) | stdio, http | [@stefanoamorelli](https://github.com/stefanoamorelli) | Active | 800,000+ economic data series. Categories, releases, sources. |
| [sec-edgar-mcp](https://github.com/stefanoamorelli/sec-edgar-mcp) | SEC EDGAR (13M+ filings) | stdio, http | [@stefanoamorelli](https://github.com/stefanoamorelli) | Active | XBRL financials, company info. Docker image available. |
| [nyc-checkbook-mcp](https://github.com/BetaNYC/nyc-checkbook-mcp) | Checkbook NYC API (NYC Comptroller) | stdio | [@BetaNYC](https://github.com/BetaNYC) | Active | No API key required. Needs network: every tool calls the Checkbook NYC API, which the server paces to one request per second. tools/list returns 10 tools; smart_search stays disabled unless CHECKBOOK_ENABLE_SMART_SEARCH=1, and the README documents the other 9. Published on npm as @betanyc/nyc-checkbook-mcp since 2026-05-21; latest release 1.6.3 (npm, 2026-10-17; `gitHead` f013a27, one commit behind the repository's head, a commit that changes no code). `@typedstandards/civic-typed-router` (from 0.6.0) carries it as the source `nyc-checkbook`, pinned at 1.6.3 and switched off by default, which an instance runs itself when `NYC_CHECKBOOK_HOSTING=sandbox`; its sandbox may reach www.checkbooknyc.com only. |
| [nyc-budget-mcp](https://github.com/BetaNYC/New-York-City-Budget/tree/main/mcp) | NYC Council adopted-budget documents, as structured in BetaNYC/New-York-City-Budget | stdio | [@BetaNYC](https://github.com/BetaNYC) | Active | The MCP server in the New-York-City-Budget repository (mcp/). No API key required. Runs with no network: a SQLite database of the repository's data ships in the npm package. Schedule C awards cover FY2015–FY2027. The repository's LICENSE (at f5740c3) is the MIT License, applied by its preamble to the code, the derived data in data/ and BetaNYC's documentation, and not to the source documents in source/, which are public records whose rights stay with their publishers; mcp/package.json says MIT. The repository's main branch declares 1.4.0, which is not on npm, so a clone reports a different serverInfo version from npx. Published on npm as @betanyc/nyc-budget-mcp since 2026-07-08; latest release 1.3.1 (npm, and GitHub tag mcp-v1.3.1, 2026-08-11). |

## U.S. Government Contracting (Commercial)

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [GovCon MCP](https://glama.ai/mcp/servers/ezbiz-services/gov-con) | SAM.gov + USAspending + FPDS | stdio | [@ezbiz-services](https://github.com/ezbiz-services) | Active | Contracts, agency spending, competitor analysis, small business set-asides. |
| [GovTribe MCP](https://blog.govtribe.com/govtribe-mcp-server-connect-govtribe-to-your-ai-tools) | GovTribe platform | stdio | [@GovTribe](https://github.com/GovTribe) | Active | Commercial. Opportunities, awards, IDVs, contract vehicles, vendors, forecasts. |
| [BidAuthor Public GovCon MCP](https://github.com/Sapelo-AI/bidauthor-govcon-mcp) | SAM.gov, federal/state/local/school/utility procurement portals, bid tabulations, contract awards, and 48 CFR FAR/DFARS | http | [@Sapelo-AI](https://github.com/Sapelo-AI) | Active | Hosted zero-auth Streamable HTTP endpoint at https://api.bidauthor.com/mcp/public (16 read-only tools covering open federal and SLED bids, bid tabulations, contract awards, contractor profiles, recompetes, set-asides, federal contract vehicles, PSC codes, and FAR/DFARS references). Public benchmark datasets are published under CC BY 4.0 at https://bidauthor.com/research-data. |

## International Government Servers

### Official (government-maintained)

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [datagouv-mcp](https://github.com/datagouv/datagouv-mcp) | data.gouv.fr (France) | stdio, http | French government | Active | Official. Remote endpoint at `https://mcp.data.gouv.fr/mcp`. No API key required. |
| [India NSO MCP](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2224472) | eSankhyiki (India statistics) | stdio | India Ministry of Statistics | Beta | 7 data products: Labour Force Survey, CPI, Industry, National Accounts, etc. |

### Europe

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [eurostat-mcp](https://github.com/ano-kuhanathan/eurostat-mcp) | Eurostat (37 European countries) | stdio | [@ano-kuhanathan](https://github.com/ano-kuhanathan) | Active | GDP, unemployment, inflation, population, trade. No API key required. |
| [datos-gob-es-mcp](https://github.com/AlbertoUAH/datos-gob-es-mcp) | Spain (BOE + INE + AEMET + Datos.gob.es) | stdio | [@AlbertoUAH](https://github.com/AlbertoUAH) | Active | 11 tools, 5 resources, 6 prompts. Unified 4 Spanish data sources + 40,000+ datasets. |
| [kolada-mcp](https://github.com/isakskogstad/Kolada-MCP) | Kolada (Sweden municipal statistics) | stdio | [@isakskogstad](https://github.com/isakskogstad) | Active | 5,000+ KPIs across 290 Swedish municipalities and 21 regions. |
| [riksdag-regering-mcp](https://github.com/isakskogstad/Riksdag-Regering-MCP) | Swedish Parliament + Government | stdio | [@isakskogstad](https://github.com/isakskogstad) | Active | Open data from Swedish legislative and executive branches. |
| [parliament-mcp](https://github.com/i-dot-ai/parliament-mcp) | UK Parliament | stdio | [@i-dot-ai](https://github.com/i-dot-ai) | Active | 13 tools including semantic search via Qdrant. |
| [GovUK-MCP](https://stealthlabs.ai/govuk-mcp) | UK government data | stdio | Stealth Labs | Active | 24 tools + 15 visual widgets for UK government data. |
| [swedish-law-mcp](https://github.com/Ansvar-Systems/Swedish-law-mcp) | Swedish statutes and regulations | stdio | [@Ansvar-Systems](https://github.com/Ansvar-Systems) | Archived | Archived by the maintainer (verified 2026-08-12); last commit 2026-07-07. The maintainer's Danish- and Finnish-law MCP servers are archived as well. |

### Asia-Pacific

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [estat-mcp](https://github.com/ajtgjmdjp/estat-mcp) | e-Stat (Japan statistics) | stdio, sse | [@ajtgjmdjp](https://github.com/ajtgjmdjp) | Active | 3,000+ tables: population, economy, prices, labor, agriculture. |
| [jpn-laws-mcp](https://github.com/michimani/jpn-laws-mcp-server) | Japanese laws (e-Gov) | stdio | [@michimani](https://github.com/michimani) | Active | No API key required. |
| [data-gov-hk-mcp](https://www.pulsemcp.com/servers/tonychan-data-gov-hk) | DATA.GOV.HK (Hong Kong) | stdio | [@tonychan](https://github.com/tonychan) | Active | Official Hong Kong open data portal. Search datasets, browse categories. |
| [mcp-datagovmy](https://github.com/hithereiamaliff/mcp-datagovmy) | Malaysia data.gov.my | stdio, http | [@hithereiamaliff](https://github.com/hithereiamaliff) | Active | Includes GTFS transit data tools. |
| [OpenDart-mcp](https://github.com/keonho-kim/OpenDart-mcp) | South Korea DART (corporate disclosures) | stdio | [@keonho-kim](https://github.com/keonho-kim) | Inactive | Korean financial disclosures via OpenDart API. No repository commits since 2025-06-22 (verified 2026-08-12). |

### Middle East

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [budgetkey-mcp](https://github.com/OpenBudget/budgetkey-mcp) | Israel budget transparency | stdio, http | [@OpenBudget](https://github.com/OpenBudget) | Active | Israeli budget transparency data. |

### Americas

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [gov-ca-mcp](https://github.com/krunal16-c/gov-ca-mcp) | Government of Canada (250,000+ datasets) | stdio | [@krunal16-c](https://github.com/krunal16-c) | Active | Two servers: datasets and transportation (bridges, airports, cycling, transit, railways). |
| [ibge-mcp](https://github.com/SidneyBissoli/ibge-br-mcp) | IBGE (Brazilian census/statistics) | stdio | [@SidneyBissoli](https://github.com/SidneyBissoli) | Active | 23 tools. Demographics, geography, economics, SIDRA tables, population projections. |
| [bcb-mcp](https://github.com/SidneyBissoli/bcb-br-mcp) | Brazil Central Bank | stdio | [@SidneyBissoli](https://github.com/SidneyBissoli) | Active | Selic, IPCA, exchange rates, GDP time series. |
| [agrobr-mcp](https://github.com/bruno-portfolio/agrobr-mcp) | Brazilian agriculture (10 sources) | stdio | [@bruno-portfolio](https://github.com/bruno-portfolio) | Active | CEPEA, CONAB, IBGE, INPE, B3. Prices, crop estimates, climate, deforestation. |

### Global

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [world-bank-data-mcp](https://github.com/llnOrmll/world-bank-data-mcp) | World Bank Data360 | stdio | [@llnOrmll](https://github.com/llnOrmll) | Active | 1,000+ indicators, 200+ countries. WDI, HNP, GDF, IDS datasets. |

## Framework / Multi-Portal Servers

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [OpenDataMCP](https://github.com/OpenDataMCP/OpenDataMCP) | Universal open data portals | stdio | [@OpenDataMCP](https://github.com/OpenDataMCP) | Inactive | Universal framework aiming to connect any open data portal to any LLM via MCP. Starting with Switzerland. No repository commits since 2024-12-20 (verified 2026-08-12). |

## CKAN Servers

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [ckan-mcp-server (ondata)](https://github.com/ondata/ckan-mcp-server) | Any CKAN portal worldwide | stdio, http | [@ondata](https://github.com/ondata) | Active | Generic CKAN connector. Works with data.gov, data.gov.uk, data.europa.eu, and hundreds more. Docs. |
| [ckan-mcp-server (ondics)](https://github.com/ondics/ckan-mcp-server) | Any CKAN portal | stdio | [@ondics](https://github.com/ondics) | Active | Alternative CKAN implementation. Browsing and management. |
| [ckan-mcp (OpenASCOT)](https://glama.ai/mcp/servers/@openascot/ckan-mcp) | 600+ global CKAN portals | stdio | [@openascot](https://github.com/openascot) | Active | Exposes 600+ portals to AI assistants. |

## Geospatial / GIS Servers

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [gis-mcp](https://github.com/mahdin75/gis-mcp) | GIS operations | stdio, http | [@mahdin75](https://github.com/mahdin75) | Active | Shapely, PyProj, GeoPandas, Rasterio, PySAL. Geometry, coordinate transforms, spatial analysis. |
| [osmmcp](https://github.com/NERVsystems/osmmcp) | OpenStreetMap | stdio | [@NERVsystems](https://github.com/NERVsystems) | Active | 25 tools: geocoding, routing, nearby places, neighborhood analysis. No keys required. |
| [mapbox-mcp](https://github.com/mapbox/mcp-server) | Mapbox | stdio | Mapbox (official) | Active | Geocoding, POI search, routing, travel time, isochrones. |

## Weather & Environmental Servers

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [open-meteo-mcp](https://github.com/cmer81/open-meteo-mcp) | Open-Meteo (weather, climate) | stdio, http | [@cmer81](https://github.com/cmer81) | Active | 7-day forecasts, ERA5 historical data from 1940, air quality, marine, CMIP6 climate projections. No API key. |

## Other Civic-Adjacent Servers

| Server | Data Source | Transport | Maintainer | Status | Notes |
|--------|------------|-----------|------------|--------|-------|
| [NASA-MCP-server](https://github.com/ProgramComputer/NASA-MCP-server) | 20+ NASA APIs | stdio, http | [@ProgramComputer](https://github.com/ProgramComputer) | Active | APOD, Mars Rover, EPIC earth imagery, NEO, EONET, DONKI, GIBS, POWER, JPL. |
| [patent-mcp](https://github.com/riemannzeta/patent_mcp_server) | USPTO Patents | stdio, http | [@riemannzeta](https://github.com/riemannzeta) | Active | Patent Public Search, PTAB, PatentsView, Office Action, Patent Litigation. |
| [mcp-nutrition-tools](https://github.com/zen-apps/mcp-nutrition-tools) | USDA FoodData Central | stdio | [@zen-apps](https://github.com/zen-apps) | Active | 600,000+ foods. CC0 public domain. |
| [mcp-wikidata](https://github.com/zzaebok/mcp-wikidata) | Wikidata | stdio | [@zzaebok](https://github.com/zzaebok) | Active | Entity search, property retrieval, SPARQL queries. Runs on Cloudflare Workers. |
| [foiagras](https://foiagras.com/mcp/) | Government transparency / FOIA | stdio | FOIA Gras | Active | Public records, meeting minutes, local government documents. |
| [civicnet-mcp-server](https://github.com/CivikNet/civicnet-mcp-server) | Federated civic infrastructure | stdio | [@CivikNet](https://github.com/CivikNet) | Inactive | Federated civic infrastructure with equity principles. No repository commits since 2025-06-04 (verified 2026-08-12). |

---

## Coverage Gaps

The following civic data domains have **no or limited MCP server coverage** as of August 2026:

| Domain | Data Sources That Could Be Wrapped | Notes |
|--------|-----------------------------------|-------|
| **Elections / voting results** | State election boards, AP election data | Campaign finance (FEC) is covered, but actual election results are not |
| **Universal transit (GTFS)** | GTFS feeds from any transit agency | International coverage exists (mcp-datagovmy includes GTFS for Malaysia) but US-specific coverage is still missing |
| **Local 311 / permits** | Open311 API, municipal permit databases | NYC only: nyc-311-mcp wraps the NYC 311 Public API (added 2026-09-18). No Open311 or permit server found |
| **Zoning / land use** | Municipal zoning databases | Highly local, fragmented data |
| **Property records** | County assessor databases | Parcel data, assessments, ownership |

---

## Priority Recommendations

Servers ranked by value to civic-ai-tools users, considering data breadth, quality signals, and compatibility:

### Tier 1: Incorporate Next

1. **[ckan-mcp-server (ondata)](https://github.com/ondata/ckan-mcp-server)** — Unlocks data.gov (250,000+ datasets), data.gov.uk, and hundreds of international CKAN portals. Single integration, massive coverage expansion.

2. **[census-mcp (official)](https://github.com/uscensusbureau/us-census-bureau-data-api-mcp)** — Official Census Bureau server. ACS data is foundational for almost all civic analysis. Maintained by the agency itself.

3. **[us-gov-open-data-mcp](https://github.com/lzinga/us-gov-open-data-mcp)** — 40+ APIs, 300+ tools. Covers EPA, NOAA, FDA, SEC, BLS, and more in a single server. Modular loading lets users enable only the APIs they need.

### Tier 2: High Value, More Specialized

4. **[govinfo-mcp (official)](https://www.govinfo.gov/features/mcp-public-preview)** — Official GPO server. Congressional Record, Federal Register, and CFR are essential for legislative and regulatory research.

5. **[legiscan-mcp](https://github.com/sh-patterson/legiscan-mcp)** — State legislation tracking across all 50 states + Congress. Valuable for policy researchers and journalists.

6. **[fred-mcp-server](https://github.com/stefanoamorelli/fred-mcp-server)** — 800,000+ economic time series. Foundational for any analysis touching on economic trends.

### Tier 3: Watch and Evaluate

7. **[datagouv-mcp (official)](https://github.com/datagouv/datagouv-mcp)** — Official French government server. Signals that government-maintained MCP servers are becoming a global pattern.

8. **[mimilabs](https://www.mimilabs.ai/mcp)** — 50+ healthcare datasets. Valuable for health equity research.

9. **International data servers** — Spain (datos-gob-es), Sweden (kolada), Brazil (ibge), Japan (e-stat) all have mature implementations. Worth including as civic-ai-tools expands internationally.

### Integration Notes

- **53 of the 75 servers listed are stdio-only** — they work with Claude Code, Cursor, and VS Code Copilot out of the box, but not with web applications. The other 22 document an HTTP or SSE transport; see the Transport column above for which.
- Adding a new server to civic-ai-tools requires: (1) adding it to `claude_desktop_config.json`, (2) writing a skill guidance doc in `docs/skills/`, and (3) testing with representative queries.
- In the reference web app, each source's tools reach the model as `<alias>__<upstream name>` (`socrata__get_data`); the call to the server keeps the server's own name. See [ADR-0032](adr/0032-tool-naming-across-sources.md).
- The **us-gov-open-data-mcp** server's modular loading pattern is worth studying — it lets users enable only the APIs they need, avoiding tool overload.
- **Two official U.S. federal agencies** (Census Bureau, GPO) and **two national governments** (France, India) now maintain MCP servers. This is a strong legitimacy signal for the ecosystem.

---

## Adding a Server

Know of a civic data MCP server not listed here? Read [what the directory lists](../CONTRIBUTING.md#listing-a-server-in-the-directory), then use the [Suggest a Server form](https://github.com/npstorey/civic-ai-tools/issues/new?template=suggest-server.yml) or open a pull request.

## Transport Types

- **stdio** — Runs locally as a subprocess. Used by Claude Code, Cursor, and VS Code Copilot.
- **HTTP** — Runs as a web service. Used by web applications (e.g., [civicaitools.org](https://civicaitools.org)).
- **SSE** — Server-Sent Events transport. Older MCP transport, being superseded by HTTP.
