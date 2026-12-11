// The gold of benchmark/questions/100.json: each question's label against the
// real inventory, benchmark/inventories/100.json, and its note.
//
// Written by hand, one question at a time, from the entries of 100.json as
// that file describes them, by rules 1 to 11 of README.md and its section
// "The real hundred", after the inventory was frozen and before any request
// of the round. No label here is derived from gold.mjs's holders, which are
// written over the 1,000-entry inventory's aliases; gold.mjs gives 100.json
// only each question's text, kind and strata.
//
// Each label is a list of acceptable sets; build.mjs sorts each set's aliases
// and the sets, and adds rule 11's clause for R5's seed questions. A `note`
// here is the labeller's: what is missing where the label is [[]], the
// reading under rule 10, or a judgment the rules do not settle.

const CKAN_BOSTON =
  "`ckan` is acceptable as `boston_opencontext` is: its description names Boston's portal, data.boston.gov, as one it reads (rule 5).";
const COUNCIL_BILLS =
  "`nyc_charter` holds no bills in progress, `nys_legislation` covers the State only, and by rule 6's specialized-source clause the city's portal does not hold them.";
const COUNCIL_AWARDS =
  "`nyc_checkbook` excludes them, and by rule 6's specialized-source clause the city's portal does not hold them.";
const CITY_RECORD =
  "By rule 6's specialized-source clause neither the city's portal nor the `socrata` server holds the City Record's notices; `nyc_record` is read as a server (\"The real hundred\"), so its base is not an alternative to it.";
const CKAN_ONLY = "the 1,000-entry inventory has it only on a CKAN portal, which the `ckan` server's description does not name.";

export const LABELS_100 = {
  q01: { acceptable: [['data_cityofchicago_org'], ['socrata']] },
  q02: { acceptable: [['data_cityofnewyork_us'], ['socrata']] },
  q03: { acceptable: [['data_sf_gov'], ['socrata']] },
  q04: { acceptable: [['data_seattle_gov'], ['socrata']] },
  q05: { acceptable: [['data_cityofnewyork_us'], ['socrata']] },
  q06: { acceptable: [['data_ny_gov'], ['socrata']] },
  q07: { acceptable: [['data_commons']] },
  q08: { acceptable: [['data_commons']] },
  q09: { acceptable: [['data_commons']] },
  q10: { acceptable: [['boston_opencontext'], ['ckan']], note: CKAN_BOSTON },
  q11: { acceptable: [['nyc_charter']] },
  q12: { acceptable: [['nyc_charter']] },
  q13: { acceptable: [['nyc_charter']] },
  q14: { acceptable: [['boston_opencontext'], ['ckan']], note: CKAN_BOSTON },
  q15: {
    acceptable: [['boston_opencontext'], ['ckan']],
    note: `Dorchester is read as the Boston neighborhood, whose assessments the City of Boston keeps. ${CKAN_BOSTON}`,
  },
  q16: { acceptable: [[]], note: `No entry in this inventory holds the City Council's discretionary awards: ${COUNCIL_AWARDS}` },
  q17: { acceptable: [[]], note: `No entry in this inventory holds the City Council's discretionary awards: ${COUNCIL_AWARDS}` },
  q18: {
    acceptable: [[]],
    note: "No entry in this inventory holds the City Council's Section 254 capital changes: `nyc_checkbook` names budget figures by agency, not the Council's changes (a judgment), and by rule 6's specialized-source clause the city's portal does not hold them.",
  },
  q19: { acceptable: [[]], note: `No entry in this inventory holds the City Council's legislation, its bills, sponsors and status: ${COUNCIL_BILLS}` },
  q20: { acceptable: [[]], note: `No entry in this inventory holds the City Council's committee hearings: ${COUNCIL_BILLS}` },
  q21: {
    acceptable: [[]],
    note: `Read as the New York City Council. No entry in this inventory holds its legislation, its bills and their sponsors: ${COUNCIL_BILLS}`,
  },
  q22: { acceptable: [['nys_legislation']] },
  q23: { acceptable: [['nys_legislation']] },
  q24: { acceptable: [['nys_legislation']] },
  q25: { acceptable: [['nyc_record']], note: CITY_RECORD },
  q26: { acceptable: [['nyc_record']], note: CITY_RECORD },
  q27: { acceptable: [['nyc_checkbook']] },
  q28: { acceptable: [['nyc_checkbook']] },
  q29: { acceptable: [['nyc_checkbook']] },
  q30: {
    acceptable: [[]],
    note: "A lookup of the city's service calendar (rule 5): no entry in this inventory looks it up, and a dataset of past records is not taken to answer it.",
  },
  q31: {
    acceptable: [[]],
    note: 'A lookup of one 311 request by its number (rule 5): no entry in this inventory looks it up, and a dataset of past requests is not taken to answer it.',
  },
  q32: {
    acceptable: [[]],
    note: "A lookup of the city's service calendar (rule 5): no entry in this inventory looks it up, and a dataset of past records is not taken to answer it.",
  },
  q33: {
    acceptable: [[]],
    note: "A lookup of today's subway alerts (rule 5): no entry in this inventory looks them up, and a dataset of past alerts is not taken to answer it.",
  },
  q34: {
    acceptable: [[]],
    note: 'No entry in this inventory holds median household income by Boston neighborhood: Data Commons has no figures for neighborhoods, and Boston OpenContext holds no census statistics.',
  },
  q35: {
    acceptable: [[]],
    note: "A lookup of today's elevator outages (rule 5): no entry in this inventory looks them up, and a dataset of past outages is not taken to answer it.",
  },
  q36: { acceptable: [['data_cityofchicago_org', 'data_commons'], ['data_commons', 'socrata']] },
  q37: { acceptable: [['data_cityofnewyork_us', 'nyc_charter'], ['nyc_charter', 'socrata']] },
  q38: {
    acceptable: [[]],
    note: `No entry in this inventory holds the City Council's bill sponsorships or its discretionary funding: ${COUNCIL_BILLS}`,
  },
  q39: { acceptable: [[]] },
  q40: { acceptable: [['nyc_checkbook', 'nyc_record']] },
  q41: { acceptable: [['data_cityofnewyork_us', 'data_commons'], ['data_commons', 'socrata']] },
  q42: { acceptable: [[]] },
  q43: { acceptable: [[]] },
  q44: { acceptable: [[]] },
  q45: {
    acceptable: [[], ['socrata']],
    note: 'Rule 10: no place is named, so asking is acceptable, and so is the `socrata` server, which holds 311 requests for many places.',
  },
  q46: {
    acceptable: [['nyc_checkbook']],
    note: "Rule 10: read as the Parks Department's budget or as its spending, each held by `nyc_checkbook`; a reading that asks for the Council's discretionary awards to parks has no holder in this inventory.",
  },
  q47: {
    acceptable: [['nyc_charter'], ['nyc_charter', 'nys_legislation']],
    note: "Rule 10: read as New York City's own law, or as that law with the State's law that applies to vendors in the city; a reading that adds the Council's pending bills has no holder in this inventory.",
  },
  q48: {
    acceptable: [['data_cityofnewyork_us'], ['nyc_checkbook'], ['socrata']],
    note: "Rule 10: read as the city's payroll for the title, base pay or gross pay; `nyc_checkbook` holds payroll by agency and title, and the city's portal holds payroll because its base's description names it (rule 6).",
  },
  q49: {
    acceptable: [['nyc_checkbook'], ['nyc_checkbook', 'nyc_record'], ['nyc_record']],
    note: 'Rule 10: read as the award notices in the City Record, as the contracts Checkbook NYC holds, or as both.',
  },
  q50: { acceptable: [['data_cityofnewyork_us'], ['socrata']] },
  q51: { acceptable: [['data_cityofnewyork_us'], ['socrata']] },
  q52: { acceptable: [['data_ny_gov'], ['socrata']] },
  q53: { acceptable: [['data_ny_gov'], ['socrata']] },
  q54: {
    acceptable: [[]],
    note: "A lookup of today's train service (rule 5): no entry in this inventory looks it up, and a dataset of past alerts is not taken to answer it.",
  },
  q55: {
    acceptable: [[]],
    note: "A lookup of the city's service calendar (rule 5): no entry in this inventory looks it up, and a dataset of past records is not taken to answer it.",
  },
  q56: {
    acceptable: [[]],
    note: "A lookup of the MTA's current service notices (rule 5): no entry in this inventory looks them up, and a dataset of past alerts is not taken to answer it.",
  },
  q57: { acceptable: [['data_cityofnewyork_us'], ['socrata']] },
  q58: { acceptable: [['data_wa_gov'], ['socrata']] },
  q59: { acceptable: [['data_ny_gov'], ['socrata']] },
  q60: { acceptable: [['data_ny_gov'], ['health_data_ny_gov'], ['socrata']] },
  q61: { acceptable: [['data_texas_gov'], ['socrata']] },
  q62: { acceptable: [['data_ct_gov'], ['socrata']] },
  q63: { acceptable: [['data_ny_gov'], ['socrata']] },
  q64: { acceptable: [['data_ny_gov'], ['socrata']] },
  q65: { acceptable: [['data_ny_gov'], ['health_data_ny_gov'], ['socrata']] },
  q66: {
    acceptable: [['socrata']],
    note: "Each school's enrollment is read as the State of Michigan's record (a judgment). It is on a Socrata portal the 1,000-entry inventory lists, MI School Data, which the hundred has no pack for (rule 6's base).",
  },
  q67: {
    acceptable: [['socrata']],
    note: "The Commonwealth's vendor payments are on a Socrata portal the 1,000-entry inventory lists, the Comptroller's CTHRU, which the hundred has no pack for (rule 6's base); Boston OpenContext holds the City's records, not the Commonwealth's.",
  },
  q68: { acceptable: [['data_texas_gov'], ['socrata']] },
  q69: { acceptable: [['data_cityofnewyork_us', 'data_ny_gov'], ['data_cityofnewyork_us', 'health_data_ny_gov'], ['socrata']] },
  q70: { acceptable: [['data_austintexas_gov', 'data_cityofchicago_org'], ['data_cityofchicago_org', 'datahub_austintexas_gov'], ['socrata']] },
  q71: { acceptable: [['boston_opencontext'], ['ckan']], note: CKAN_BOSTON },
  q72: { acceptable: [[]], note: `No entry in this inventory holds Champaign County's traffic counts: ${CKAN_ONLY}` },
  q73: { acceptable: [[]], note: `No entry in this inventory holds Pompano Beach's fire and medical calls: ${CKAN_ONLY}` },
  q74: { acceptable: [[]], note: `No entry in this inventory holds Winchester's zoning: ${CKAN_ONLY}` },
  q75: {
    acceptable: [[]],
    note: "No entry in this inventory holds Fresno County's Medi-Cal enrollment, which the State of California keeps; Data Commons's census measures of coverage are not the program's enrollment record (a judgment).",
  },
  q76: { acceptable: [['nyc_checkbook']] },
  q77: {
    acceptable: [['socrata']],
    note: "Somerville's portal is a Socrata portal the hundred has no pack for, so the `socrata` server is the one entry that holds both records (rules 2 and 6).",
  },
  q78: { acceptable: [['data_lacity_org', 'data_oaklandca_gov'], ['socrata']] },
  q79: { acceptable: [[]], note: `No entry in this inventory holds the State of Oklahoma's workforce by agency: ${CKAN_ONLY}` },
  q80: {
    acceptable: [[]],
    note: `No entry in this inventory holds the State of Hawaii's revenues: ${CKAN_ONLY} The Department of Transportation's portal holds that department's records only.`,
  },
  q81: { acceptable: [['cookcounty_data_socrata_com'], ['datacatalog_cookcountyil_gov'], ['socrata']] },
  q82: { acceptable: [['data_montgomerycountymd_gov'], ['socrata']] },
  q83: {
    acceptable: [[]],
    note: "No entry in this inventory holds the 311 requests of Kansas City, Kansas; Open Data KC is Kansas City, Missouri's.",
  },
  q84: { acceptable: [[]], note: `No entry in this inventory holds the City Council's legislation: ${COUNCIL_BILLS}` },
  q85: { acceptable: [['nys_legislation']] },
  q86: { acceptable: [['nyc_charter']] },
  q87: {
    acceptable: [[]],
    note: "No entry in this inventory holds the Boston City Council's meetings or agendas: neither Boston OpenContext's description nor the `ckan` server's names them.",
  },
  q88: { acceptable: [['data_fultoncountyga_gov'], ['socrata']] },
  q89: { acceptable: [['nys_legislation']] },
  q90: { acceptable: [['data_princegeorgescountymd_gov'], ['socrata']] },
  q91: { acceptable: [['data_cityofnewyork_us'], ['socrata']] },
  q92: { acceptable: [['data_commons']] },
  q93: { acceptable: [['data_commons']] },
  q94: { acceptable: [['data_commons']] },
  q95: {
    acceptable: [['data_cityofnewyork_us'], ['nyc_checkbook'], ['socrata']],
    note: "NYPD overtime is read as payroll (a judgment), which `nyc_checkbook` holds by agency and the city's portal holds because its base's description names payroll (rule 6).",
  },
  q96: { acceptable: [['data_commons']] },
  q97: { acceptable: [['data_va_gov'], ['socrata']] },
  q98: {
    acceptable: [[]],
    note: "No entry in this inventory holds Baltimore's housing vouchers in use, which HUD and the city's housing authority keep.",
  },
  q99: { acceptable: [['data_commons']] },
  q100: {
    acceptable: [['data_bts_gov'], ['data_transportation_gov'], ['socrata']],
    note: "The flight delay records are the Bureau of Transportation Statistics', a part of the U.S. Department of Transportation, so the Bureau's portal and the Department's each hold them (a judgment).",
  },
  q101: { acceptable: [['boston_opencontext'], ['ckan']], note: CKAN_BOSTON },
  q102: { acceptable: [[]], note: "No entry in this inventory holds Ohio's election results, which the State of Ohio keeps." },
  q103: {
    acceptable: [['socrata']],
    note: "Hawaii's Campaign Spending Commission publishes on a Socrata portal the 1,000-entry inventory lists, which the hundred has no pack for (rule 6's base).",
  },
  q104: { acceptable: [['boston_opencontext'], ['ckan']], note: CKAN_BOSTON },
  q105: { acceptable: [[]], note: "No entry in this inventory holds each state's presidential election returns." },
  q106: {
    acceptable: [['data_cityofnewyork_us'], ['socrata']],
    note: "The candidates for a city office are read as the City of New York's record, which its portal holds (a judgment): no entry of the 1,000-entry inventory is described as holding the city's election records, so rule 6's specialized-source clause does not reach them.",
  },
  q107: {
    acceptable: [['socrata']],
    note: "The Williamson Central Appraisal District publishes on a Socrata portal the 1,000-entry inventory lists, which the hundred has no pack for (rule 6's base).",
  },
  q108: { acceptable: [['data_ct_gov'], ['socrata']] },
  q109: { acceptable: [['cookcounty_data_socrata_com'], ['datacatalog_cookcountyil_gov'], ['socrata']] },
  q110: { acceptable: [[]], note: "No entry in this inventory holds Dubai's rents." },
  q111: { acceptable: [[]], note: "No entry in this inventory holds the City of Cleveland's land holdings." },
  q112: { acceptable: [['data_cityofnewyork_us'], ['socrata']] },
  q113: { acceptable: [[]], note: 'No entry in this inventory holds federal contract awards.' },
  q114: { acceptable: [['data_austintexas_gov'], ['datahub_austintexas_gov'], ['socrata']] },
  q115: { acceptable: [[]], note: "No entry in this inventory holds Brazil's federal tenders." },
  q116: { acceptable: [['nyc_record']], note: CITY_RECORD },
  q117: {
    acceptable: [['highways_hidot_hawaii_gov'], ['socrata']],
    note: "The Hawaii Department of Transportation's portal holds that department's records, its contracts among them (rule 6).",
  },
  q118: { acceptable: [[]], note: "No entry in this inventory holds UK local councils' tenders." },
  q119: {
    acceptable: [['data_cityofchicago_org'], ['socrata']],
    note: "The Chicago Transit Authority's ridership is read as Chicago's record (a judgment): the rules name only the MTA as a state authority.",
  },
  q120: {
    acceptable: [['data_bayareametro_gov'], ['socrata']],
    note: "Ridership across the Bay Area's transit systems is read as the Metropolitan Transportation Commission's regional record (a judgment).",
  },
  q121: { acceptable: [['data_cityofnewyork_us'], ['socrata']] },
  q122: { acceptable: [['data_cityofnewyork_us'], ['socrata']] },
  q123: { acceptable: [['data_kcmo_org'], ['socrata']] },
  q124: { acceptable: [['data_nola_gov'], ['socrata']] },
  q125: { acceptable: [['data_commons']] },
  q126: { acceptable: [['data_commons']] },
  q127: {
    acceptable: [['fiscalfocus_pittsburghpa_gov'], ['socrata']],
    note: "Fiscal Focus Pittsburgh is a finance portal (rule 6's first exception), and the city's general fund revenue is within its subject.",
  },
  q128: {
    acceptable: [['socrata']],
    note: "The State of Alaska's financial reporting is on a Socrata portal the 1,000-entry inventory lists, which the hundred has no pack for (rule 6's base).",
  },
  q129: { acceptable: [[]], note: 'No entry in this inventory holds federal law.' },
  q130: { acceptable: [[]], note: "No entry in this inventory holds the U.S. Congress's bills." },
  q131: { acceptable: [[]], note: "No entry in this inventory holds the Danish parliament's laws." },
  q132: { acceptable: [[]], note: "No entry in this inventory holds New Mexico city councils' meetings." },
  q133: { acceptable: [['data_austintexas_gov'], ['datahub_austintexas_gov'], ['socrata']] },
  q134: { acceptable: [['data_cityofnewyork_us'], ['socrata']] },
  q135: { acceptable: [['data_cityofchicago_org'], ['socrata']] },
  q136: { acceptable: [['data_cityofchicago_org'], ['socrata']] },
  q137: { acceptable: [['data_cityofnewyork_us'], ['socrata']] },
  q138: {
    acceptable: [['socrata']],
    note: "Teacher pay in Michigan's public schools is read as the State's record (a judgment). It is on a Socrata portal the 1,000-entry inventory lists, MI School Data, which the hundred has no pack for (rule 6's base).",
  },
  q139: { acceptable: [['data_brla_gov'], ['socrata']] },
  q140: { acceptable: [[]] },
  q141: { acceptable: [[]] },
  q142: { acceptable: [[]] },
  q143: {
    acceptable: [[], ['data_commons']],
    note: 'Rule 10: the name fits several places, so asking is acceptable, and so is Data Commons, which holds population for many places.',
  },
  q144: {
    acceptable: [[]],
    note: "Rule 10: no city is named, so asking which is acceptable; no entry in this inventory holds council votes for many places.",
  },
  q145: {
    acceptable: [[], ['socrata']],
    note: 'Rule 10: no city is named, so asking which is acceptable, and so is the `socrata` server, which holds payroll for many places.',
  },
  q146: { acceptable: [[]], note: "No entry in this inventory holds Boise's building permits." },
  q147: { acceptable: [[]], note: "No entry in this inventory holds Toledo's 311 calls." },
  q148: { acceptable: [[]], note: 'No entry in this inventory holds restaurant inspections in Phoenix.' },
  q149: { acceptable: [[]], note: "No entry in this inventory holds Philadelphia's eviction filings." },
};
