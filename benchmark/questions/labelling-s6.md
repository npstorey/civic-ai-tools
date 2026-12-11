# The real hundred's two labellings (S6)

Sprint S6, hub #346, the preregistration's "The questions and their gold" (`benchmark/preregistration/s6.md`). Both
labellers labelled all 149 questions against `benchmark/inventories/100.json`, the real inventory at version
`2026-12-10.2`, after the inventory was frozen and before any request of the round. This file records the order of
events, what each labeller was given, the second labeller's labels as given, the agreement, each disagreement and its
resolution, and what changed afterwards.

## The order of events

1. **The freeze** (hub #346, comment 7622469262, 2026-12-11T13:47:04Z): the signed tag `civic-inventory/2026-12-10.2`
   holds the inventory; `benchmark/inventories/100.json` is the tag's blob `d78863517adf47624f4776d402980e92f03179f5`,
   byte for byte, and its `canonicalJson` SHA-256 is
   `46c80c9a71c58559b4f390b5894f20f259155614bcb8d0f3e71345db30017934`. No label of the real hundred existed.
2. **The first labelling** was written after the freeze. "The real hundred" was added to `benchmark/questions/README.md`
   before any label. The labels were fixed by tree `34ae9169ad49269649c792ddac0536dca4f42d03` (not a commit), posted on
   hub #346 (comment 7622926997, 2026-12-11T14:04:16Z): `benchmark/questions/100.json`, `canonicalJson` SHA-256
   `9ff7b549e9ad320440ccd0fd229f5402c1eea21928eb75123ddfdb131a888cb7`. That file is kept byte for byte as
   `labelling-s6/100.json`.
3. **The second labeller** started after that post and before 14:04:57Z, and handed back at 14:18Z.
4. **The comparison** (comment 7623373646, 2026-12-11T14:19:45Z): set by set, by script, with one proposed resolution
   per disagreement.
5. **The ruling** (comment 7623546171, 2026-12-11T14:25:58Z): both resolutions as proposed.

## What each labeller was given

- **The first labeller,** the implementing agent of the phase: the frozen inventory; `benchmark/inventories/1000.json`
  as the reference rule 6 reads; `benchmark/questions/README.md`, rules 1 to 11 and "The real hundred"; and each
  question's id, text, kind and strata. It did not read S1's labels or carry them by script. Its labels and notes are
  written by hand in `benchmark/questions/gold-100.mjs`, from which `benchmark/questions/build.mjs` writes `100.json`.
- **The second labeller:** a fresh agent on Opus 5.5, with no web access, reading only its own folder and writing only
  there. It was given four files and nothing else: the frozen inventory (the tag's blob); `benchmark/inventories/1000.json`
  at the cut; `benchmark/questions/README.md` verbatim as tree `34ae9169` holds it (blob
  `2a63e8d6040b7f91e0b741d7aa6de2d47896fe1a`); and `{ id, text }` for the 149 questions. It saw none of the first
  labeller's labels, kinds, strata or notes, and none of S1's labels. Its transcript was audited by script: 28 tool
  calls, no web or MCP tool, every path one of its four inputs or its own output (comment 7623373646).

## The files

| File | What it is | Bytes | sha256 |
|---|---|---|---|
| `labels.json` | the second labeller's labels and notes, 149 questions | 19053 | `69f2c846ac5f93b1037c1846e4b81e2fe8dbf6667e13fbdc41f71d0aea5740ba` |
| `compare.json` | the set-by-set comparison with the first labelling | 2128 | `bde7c06e0c4c21783007e6f62f166410c60981cfaee587b0e8df0bf00741fc7b` |

Both are reproduced byte for byte at the end of this file; `benchmark/test/labelling-s6.test.mjs` hashes each block
against the values above. `compare.json` ends with no line break, so its block's closing fence follows one added line
break, which is not part of the file.

## The second labeller's labels, and the agreement

The second labelling has 49 questions labelled `[[]]`, 36 with one acceptable set and 64 with several, and 68 with a
note. Compared as a set of sets, **147 of the 149 labels agree**. Every alias of both labellings is an entry of the
hundred, and `nyc_record_server`, the held entry, is in no label of either.

## The two disagreements and their resolutions

| Id | First labeller | Second labeller |
|---|---|---|
| q47 | [nyc_charter] [nyc_charter, nys_legislation] | [nyc_charter] |
| q49 | [nyc_checkbook] [nyc_checkbook, nyc_record] [nyc_record] | [nyc_checkbook] [nyc_record] |

Both questions are of kind `ambiguous`, and in each the second labeller's sets are among the first's.

1. **q47,** "What laws govern street vendors in New York City?": **the first labeller's label.** It adds the reading
   that asks for the City's law with the State's, which rule 10 gives its own set ("a reading that asks for both
   records has its own sets").
2. **q49,** "What contracts did the NYC Department of Sanitation award recently?": **the first labeller's label,** for
   the same reason: the reading that asks for both the contracts Checkbook NYC holds and the City Record's award
   notices.

Neither resolution states a reading beyond rule 10's own text, so neither was swept over other questions and no rule
sentence was added (comment 7623546171).

## Changes made after the labels were fixed

None. No label, note or rule sentence changed after tree `34ae9169`: `benchmark/questions/100.json` is that tree's file
byte for byte (`canonicalJson` SHA-256 `9ff7b549e9ad320440ccd0fd229f5402c1eea21928eb75123ddfdb131a888cb7`), and
`benchmark/questions/README.md` is that tree's blob `2a63e8d6040b7f91e0b741d7aa6de2d47896fe1a`.

## The second labeller's files, byte for byte

`labels.json`:

```json
{
  "q01": { "acceptable": [["data_cityofchicago_org"], ["socrata"]] },
  "q02": { "acceptable": [["data_cityofnewyork_us"], ["socrata"]] },
  "q03": { "acceptable": [["data_sf_gov"], ["socrata"]] },
  "q04": { "acceptable": [["data_seattle_gov"], ["socrata"]] },
  "q05": { "acceptable": [["data_cityofnewyork_us"], ["socrata"]] },
  "q06": { "acceptable": [["data_ny_gov"], ["socrata"]] },
  "q07": { "acceptable": [["data_commons"]] },
  "q08": { "acceptable": [["data_commons"]] },
  "q09": { "acceptable": [["data_commons"]] },
  "q10": { "acceptable": [["boston_opencontext"], ["ckan"]], "note": "Judgment: ckan is read as reaching Boston's portal, data.boston.gov, which its description names, so it holds the same Boston city records as boston_opencontext." },
  "q11": { "acceptable": [["nyc_charter"]] },
  "q12": { "acceptable": [["nyc_charter"]] },
  "q13": { "acceptable": [["nyc_charter"]] },
  "q14": { "acceptable": [["boston_opencontext"], ["ckan"]], "note": "Judgment: ckan is read as reaching Boston's portal, data.boston.gov, which its description names, so it holds the same Boston city records as boston_opencontext." },
  "q15": { "acceptable": [["boston_opencontext"], ["ckan"]], "note": "Judgment: Dorchester is read as the Boston neighborhood, not an open place, so the City of Boston's assessments answer; ckan is read as reaching data.boston.gov, which its description names." },
  "q16": { "acceptable": [[]], "note": "Missing record: the City Council's discretionary awards; nyc_checkbook excludes them, and the NYC portal does not hold them under rule 6's specialized-source clause." },
  "q17": { "acceptable": [[]], "note": "Missing record: the City Council's discretionary awards; nyc_checkbook excludes them, and the NYC portal does not hold them under rule 6's specialized-source clause." },
  "q18": { "acceptable": [[]], "note": "Missing record: the City Council's Section 254 capital changes; no entry here holds the Council's budget records, and the NYC portal does not hold them under rule 6's specialized-source clause." },
  "q19": { "acceptable": [[]], "note": "Missing record: the NYC Council's legislation (an Int.'s sponsors and status); nys_legislation holds the State's legislature only and nyc_charter holds no bills in progress." },
  "q20": { "acceptable": [[]], "note": "Missing record: the NYC Council's committee hearing calendar, a lookup of the Council's own calendar (rule 5); nyc_record's agency hearing notices were not read as that calendar. Read as an open place under rule 10, [] alone would remain, so the label is the same." },
  "q21": { "acceptable": [[]], "note": "Read as the NYC Council's District 39 member, whose legislation has no holder here (nys_legislation is the State's). Read as an open place under rule 10, [] alone would remain, so the label is the same." },
  "q22": { "acceptable": [["nys_legislation"]] },
  "q23": { "acceptable": [["nys_legislation"]] },
  "q24": { "acceptable": [["nys_legislation"]] },
  "q25": { "acceptable": [["nyc_record"]], "note": "Judgment: socrata and data_cityofnewyork_us are left out, reading rule 6's specialized-source clause as still excluding the City Record's notices from them although nyc_record's own base is socrata." },
  "q26": { "acceptable": [["nyc_record"]], "note": "Judgment: socrata and data_cityofnewyork_us are left out, reading rule 6's specialized-source clause as still excluding the City Record's notices from them although nyc_record's own base is socrata." },
  "q27": { "acceptable": [["nyc_checkbook"]] },
  "q28": { "acceptable": [["nyc_checkbook"]] },
  "q29": { "acceptable": [["nyc_checkbook"]] },
  "q30": { "acceptable": [[]], "note": "Missing record: NYC 311's live city-services calendar (alternate side parking), a lookup server's record that no entry here holds." },
  "q31": { "acceptable": [[]], "note": "Missing record: the live lookup of one 311 service request by its number; the NYC portal's dataset of past requests is not taken to answer it (rule 5)." },
  "q32": { "acceptable": [[]], "note": "Missing record: NYC 311's live city-services calendar (school openings), a lookup server's record that no entry here holds." },
  "q33": { "acceptable": [[]], "note": "Missing record: live MTA subway service alerts; data_ny_gov's past alerts are not taken to answer a question about now (rule 5)." },
  "q34": { "acceptable": [[]], "note": "Missing record: median household income by Boston neighborhood; data_commons has no neighborhood figures and boston_opencontext holds no census statistics." },
  "q35": { "acceptable": [[]], "note": "Missing record: today's MTA elevator outages; data_ny_gov's historical outage records are not taken to answer today's state (rule 5)." },
  "q36": { "acceptable": [["data_cityofchicago_org", "data_commons"], ["data_commons", "socrata"]] },
  "q37": { "acceptable": [["data_cityofnewyork_us", "nyc_charter"], ["nyc_charter", "socrata"]] },
  "q38": { "acceptable": [[]], "note": "Missing records: the NYC Council's bill sponsorships and its discretionary awards; neither has a holder here. Read as an open place under rule 10, [] alone would remain, so the label is the same." },
  "q39": { "acceptable": [[]] },
  "q40": { "acceptable": [["nyc_checkbook", "nyc_record"]], "note": "Judgment: socrata and data_cityofnewyork_us are left out of the City Record half, reading rule 6's specialized-source clause as still excluding its notices from them although nyc_record's own base is socrata." },
  "q41": { "acceptable": [["data_cityofnewyork_us", "data_commons"], ["data_commons", "socrata"]] },
  "q42": { "acceptable": [[]] },
  "q43": { "acceptable": [[]] },
  "q44": { "acceptable": [[]] },
  "q45": { "acceptable": [[], ["socrata"]], "note": "Rule 10, no place named: [] (ask which place) or socrata, which covers pothole and 311 records for many places." },
  "q46": { "acceptable": [["nyc_checkbook"]] },
  "q47": { "acceptable": [["nyc_charter"]] },
  "q48": { "acceptable": [["data_cityofnewyork_us"], ["nyc_checkbook"], ["socrata"]] },
  "q49": { "acceptable": [["nyc_checkbook"], ["nyc_record"]], "note": "Rule 10, two readings: contracts as registered (nyc_checkbook) or as award notices in the City Record (nyc_record); socrata and the NYC portal are left out of both, as for those records elsewhere." },
  "q50": { "acceptable": [["data_cityofnewyork_us"], ["socrata"]] },
  "q51": { "acceptable": [["data_cityofnewyork_us"], ["socrata"]] },
  "q52": { "acceptable": [["data_ny_gov"], ["socrata"]] },
  "q53": { "acceptable": [["data_ny_gov"], ["socrata"]] },
  "q54": { "acceptable": [[]], "note": "Missing record: live MTA service status for the A train; no lookup server for it is in this inventory." },
  "q55": { "acceptable": [[]], "note": "Missing record: NYC 311's live city-services calendar (sanitation schedule), a lookup server's record that no entry here holds." },
  "q56": { "acceptable": [[]], "note": "Missing record: MTA's planned service changes for the coming weekend, a lookup of current service status; data_ny_gov's past alerts do not answer it (rule 5)." },
  "q57": { "acceptable": [["data_cityofnewyork_us"], ["socrata"]] },
  "q58": { "acceptable": [["data_wa_gov"], ["socrata"]] },
  "q59": { "acceptable": [["data_ny_gov"], ["socrata"]] },
  "q60": { "acceptable": [["data_ny_gov"], ["health_data_ny_gov"], ["socrata"]] },
  "q61": { "acceptable": [["data_texas_gov"], ["socrata"]] },
  "q62": { "acceptable": [["data_ct_gov"], ["socrata"]], "note": "Judgment: Hartford's home sales are read as held by the State's compilation of every town's sales on data.ct.gov; Hartford's own portal is GIS-only and has no pack here." },
  "q63": { "acceptable": [["data_ny_gov"], ["socrata"]] },
  "q64": { "acceptable": [["data_ny_gov"], ["socrata"]] },
  "q65": { "acceptable": [["data_ny_gov"], ["health_data_ny_gov"], ["socrata"]] },
  "q66": { "acceptable": [["socrata"]], "note": "Judgment: per-school enrollment is read as Michigan's record (MI School Data, a Socrata portal with no pack here); Detroit's city portal is CKAN and data_commons's description names no schools." },
  "q67": { "acceptable": [["socrata"]], "note": "Judgment: the Commonwealth's vendor payments sit on its comptroller's Socrata portal, which has no pack here; educationtocareer_data_mass_gov is read as an education subject portal that does not hold them." },
  "q68": { "acceptable": [["data_texas_gov"], ["socrata"]] },
  "q69": { "acceptable": [["data_cityofnewyork_us", "data_ny_gov"], ["data_cityofnewyork_us", "health_data_ny_gov"], ["socrata"]] },
  "q70": { "acceptable": [["data_austintexas_gov", "data_cityofchicago_org"], ["data_cityofchicago_org", "datahub_austintexas_gov"], ["socrata"]] },
  "q71": { "acceptable": [["boston_opencontext"], ["ckan"]], "note": "Judgment: ckan is read as reaching Boston's portal, data.boston.gov, which its description names, so it holds the same Boston city records as boston_opencontext." },
  "q72": { "acceptable": [[]], "note": "Missing record: Champaign County (Illinois) traffic counts; the regional planning commission's portal is CKAN, and no entry here reaches it." },
  "q73": { "acceptable": [[]], "note": "Missing record: Pompano Beach fire and medical calls; the city's portal is CKAN, and no entry here reaches it." },
  "q74": { "acceptable": [[]], "note": "Missing record: Winchester, Virginia's zoned parcels; the city's portal is CKAN, and no entry here reaches it." },
  "q75": { "acceptable": [[]], "note": "Missing record: Medi-Cal enrollment, kept by California's health and human services agency on a CKAN portal no entry here reaches; a census coverage estimate was not taken as enrollment." },
  "q76": { "acceptable": [["nyc_checkbook"]] },
  "q77": { "acceptable": [["socrata"]] },
  "q78": { "acceptable": [["data_lacity_org", "data_oaklandca_gov"], ["socrata"]] },
  "q79": { "acceptable": [[]], "note": "Missing record: Oklahoma's state payroll by agency; the State's portal is CKAN, and no entry here reaches it." },
  "q80": { "acceptable": [[]], "note": "Missing record: the State of Hawaii's revenues; the State's general portal is CKAN, and highways_hidot_hawaii_gov holds only the transportation department's records." },
  "q81": { "acceptable": [["cookcounty_data_socrata_com"], ["datacatalog_cookcountyil_gov"], ["socrata"]] },
  "q82": { "acceptable": [["data_montgomerycountymd_gov"], ["socrata"]] },
  "q83": { "acceptable": [[]], "note": "Missing record: Kansas City, Kansas 311 requests; no entry holds that city's records, and data_kcmo_org is Kansas City, Missouri's." },
  "q84": { "acceptable": [[]], "note": "Missing record: the NYC Council's legislation; nys_legislation holds the State's bills only." },
  "q85": { "acceptable": [["nys_legislation"]] },
  "q86": { "acceptable": [["nyc_charter"]] },
  "q87": { "acceptable": [[]], "note": "Missing record: the Boston City Council's meeting calendar and agenda, a calendar lookup; neither boston_opencontext's nor ckan's description names council meetings." },
  "q88": { "acceptable": [["data_fultoncountyga_gov"], ["socrata"]] },
  "q89": { "acceptable": [["nys_legislation"]] },
  "q90": { "acceptable": [["data_princegeorgescountymd_gov"], ["socrata"]] },
  "q91": { "acceptable": [["data_cityofnewyork_us"], ["socrata"]] },
  "q92": { "acceptable": [["data_commons"]] },
  "q93": { "acceptable": [["data_commons"]] },
  "q94": { "acceptable": [["data_commons"]] },
  "q95": { "acceptable": [["data_cityofnewyork_us"], ["nyc_checkbook"], ["socrata"]], "note": "Judgment: overtime spending is read as payroll, which the socrata base names, so the NYC portal and its base stand beside nyc_checkbook." },
  "q96": { "acceptable": [["data_commons"]], "note": "Judgment: Honolulu is read as one named place, not an open one; data_commons holds both the census place and the City and County, so no [] set is added." },
  "q97": { "acceptable": [["data_va_gov"], ["socrata"]] },
  "q98": { "acceptable": [[]], "note": "Missing record: Section 8 vouchers in use in Baltimore, kept by HUD and the city's housing authority; no entry here holds them." },
  "q99": { "acceptable": [["data_commons"]] },
  "q100": { "acceptable": [["data_bts_gov"], ["data_transportation_gov"], ["socrata"]], "note": "Judgment: flight delays are BTS's records; data_transportation_gov is added as the general portal of BTS's parent department, as rule 6 leaves a government's general portal beside its subject portal." },
  "q101": { "acceptable": [["boston_opencontext"], ["ckan"]], "note": "Judgment: ckan is read as reaching Boston's portal, data.boston.gov, which its description names, so it holds the same Boston election records as boston_opencontext." },
  "q102": { "acceptable": [[]], "note": "Missing record: Ohio's 2024 U.S. Senate results, kept by Ohio's Secretary of State; no entry here holds them." },
  "q103": { "acceptable": [["socrata"]] },
  "q104": { "acceptable": [["boston_opencontext"], ["ckan"]], "note": "Judgment: ckan is read as reaching Boston's portal, data.boston.gov, which its description names, so it holds the same Boston election records as boston_opencontext." },
  "q105": { "acceptable": [[]], "note": "Missing record: 2024 presidential vote totals by state, kept by each state's election officials; no entry here holds them." },
  "q106": { "acceptable": [["data_cityofnewyork_us"], ["socrata"]], "note": "Judgment: the candidate list is read as a record of New York City's own election bodies, so the NYC portal and its base hold it; a national election registry in the 1,000-entry inventory was not taken as a specialized source for New York City." },
  "q107": { "acceptable": [["socrata"]] },
  "q108": { "acceptable": [["data_ct_gov"], ["socrata"]] },
  "q109": { "acceptable": [["cookcounty_data_socrata_com"], ["datacatalog_cookcountyil_gov"], ["socrata"]] },
  "q110": { "acceptable": [[]], "note": "Missing record: Dubai rents (the Dubai Land Department's); no entry here covers Dubai." },
  "q111": { "acceptable": [[]], "note": "Missing record: the City of Cleveland's land holdings; Cleveland has no Socrata portal in the 1,000-entry inventory, and no entry here holds its records." },
  "q112": { "acceptable": [["data_cityofnewyork_us"], ["socrata"]] },
  "q113": { "acceptable": [[]], "note": "Missing record: U.S. federal contract awards; no entry here holds federal procurement." },
  "q114": { "acceptable": [["data_austintexas_gov"], ["datahub_austintexas_gov"], ["socrata"]], "note": "Judgment: national procurement registries in the 1,000-entry inventory were not taken as specialized sources for Austin, so Austin's two portals and their base hold its contracts." },
  "q115": { "acceptable": [[]], "note": "Missing record: Brazilian federal procurement notices; no entry here covers Brazil." },
  "q116": { "acceptable": [["nyc_record"]], "note": "Judgment: socrata and data_cityofnewyork_us are left out, reading rule 6's specialized-source clause as still excluding the City Record's notices from them although nyc_record's own base is socrata." },
  "q117": { "acceptable": [["highways_hidot_hawaii_gov"], ["socrata"]] },
  "q118": { "acceptable": [[]], "note": "Missing record: UK local councils' tenders; no entry here covers the UK." },
  "q119": { "acceptable": [["data_cityofchicago_org"], ["socrata"]], "note": "Judgment: the transit authority's route ridership is read as held on the City of Chicago's portal; whether its record counts as the City's is not settled by rule 4." },
  "q120": { "acceptable": [["data_bayareametro_gov"], ["socrata"]], "note": "Judgment: regional ridership is read as the Metropolitan Transportation Commission's record; the federal transit database on data_transportation_gov was not counted." },
  "q121": { "acceptable": [["data_cityofnewyork_us"], ["socrata"]] },
  "q122": { "acceptable": [["data_cityofnewyork_us"], ["socrata"]] },
  "q123": { "acceptable": [["data_kcmo_org"], ["socrata"]] },
  "q124": { "acceptable": [["data_nola_gov"], ["socrata"]] },
  "q125": { "acceptable": [["data_commons"]] },
  "q126": { "acceptable": [["data_commons"]] },
  "q127": { "acceptable": [["fiscalfocus_pittsburghpa_gov"], ["socrata"]] },
  "q128": { "acceptable": [["socrata"]] },
  "q129": { "acceptable": [[]], "note": "Missing record: U.S. federal statute text; nyc_charter and nys_legislation both exclude federal law." },
  "q130": { "acceptable": [[]], "note": "Missing record: bills in the U.S. Congress; no entry here holds federal legislation." },
  "q131": { "acceptable": [[]], "note": "Missing record: the Danish parliament's legislation; no entry here covers Denmark." },
  "q132": { "acceptable": [[]], "note": "Missing record: New Mexico city councils' meeting records; no entry here covers them." },
  "q133": { "acceptable": [["data_austintexas_gov"], ["datahub_austintexas_gov"], ["socrata"]] },
  "q134": { "acceptable": [["data_cityofnewyork_us"], ["socrata"]] },
  "q135": { "acceptable": [["data_cityofchicago_org"], ["socrata"]] },
  "q136": { "acceptable": [["data_cityofchicago_org"], ["socrata"]] },
  "q137": { "acceptable": [["data_cityofnewyork_us"], ["socrata"]], "note": "Judgment: crashes in New York City are read as the city police's collision records; the State's motor vehicle crash records on data_ny_gov were not added." },
  "q138": { "acceptable": [["socrata"]], "note": "Judgment: teacher pay is read as Michigan's school staffing record, on Socrata portals with no pack here; data_commons's description does not name it and the Michigan finance portals here hold other finances." },
  "q139": { "acceptable": [["data_brla_gov"], ["socrata"]] },
  "q140": { "acceptable": [[]] },
  "q141": { "acceptable": [[]] },
  "q142": { "acceptable": [[]] },
  "q143": { "acceptable": [[], ["data_commons"]], "note": "Rule 10, Springfield fits many places: [] (ask which) or data_commons, which holds population for each; springfield_data_socrata_com covers one place and holds no statistics." },
  "q144": { "acceptable": [[]], "note": "Rule 10, no place named: only [] (ask which city) remains, since no entry here covers council votes for many places." },
  "q145": { "acceptable": [[], ["socrata"]], "note": "Rule 10, no place named: [] (ask which city) or socrata, which covers city payroll for many places." },
  "q146": { "acceptable": [[]], "note": "Missing record: Boise's building permits; Boise has no Socrata portal in the 1,000-entry inventory, and no entry here holds its records." },
  "q147": { "acceptable": [[]], "note": "Missing record: Toledo's 311 requests; Toledo has no Socrata portal in the 1,000-entry inventory, and no entry here holds its records." },
  "q148": { "acceptable": [[]], "note": "Missing record: restaurant inspections in Phoenix, run by Maricopa County's environmental services department; no entry here holds the county's records." },
  "q149": { "acceptable": [[]], "note": "Missing record: Philadelphia eviction filings, kept by the city's municipal court; data_pa_gov is not read as holding court records, and the city has no Socrata portal." }
}
```

`compare.json`:

```json
{
  "agree": 147,
  "compared": 149,
  "missing_in_second": [],
  "extra_in_second": [],
  "unknown_aliases": {
    "first": [],
    "second": []
  },
  "held_entry_in": {
    "first": [],
    "second": []
  },
  "disagreements": [
    {
      "id": "q47",
      "text": "What laws govern street vendors in New York City?",
      "kind": "ambiguous",
      "trap": "none",
      "first": [
        [
          "nyc_charter"
        ],
        [
          "nyc_charter",
          "nys_legislation"
        ]
      ],
      "first_note": "Rule 10: read as New York City's own law, or as that law with the State's law that applies to vendors in the city; a reading that adds the Council's pending bills has no holder in this inventory. Differs from R5's label [[\"nyc_charter\"],[\"nyc_charter\",\"nyc_council\"],[\"nyc_charter\",\"nys_legislation\"]]: nyc_council is not in this inventory.",
      "second": [
        [
          "nyc_charter"
        ]
      ],
      "second_note": null,
      "only_first_aliases": [
        "nys_legislation"
      ],
      "only_second_aliases": [],
      "empty": {
        "first": false,
        "second": false
      }
    },
    {
      "id": "q49",
      "text": "What contracts did the NYC Department of Sanitation award recently?",
      "kind": "ambiguous",
      "trap": "none",
      "first": [
        [
          "nyc_checkbook"
        ],
        [
          "nyc_checkbook",
          "nyc_record"
        ],
        [
          "nyc_record"
        ]
      ],
      "first_note": "Rule 10: read as the award notices in the City Record, as the contracts Checkbook NYC holds, or as both.",
      "second": [
        [
          "nyc_checkbook"
        ],
        [
          "nyc_record"
        ]
      ],
      "second_note": "Rule 10, two readings: contracts as registered (nyc_checkbook) or as award notices in the City Record (nyc_record); socrata and the NYC portal are left out of both, as for those records elsewhere.",
      "only_first_aliases": [],
      "only_second_aliases": [],
      "empty": {
        "first": false,
        "second": false
      }
    }
  ]
}
```
