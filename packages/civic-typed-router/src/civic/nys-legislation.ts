// The NYS Open Legislation source: a publisher's MCP server the instance runs
// itself, from a pinned package, rather than one it calls at a configured
// address.
//
// The server is BetaNYC's `@betanyc/nys-openlegislation-mcp` on npm. It
// serves over stdio only, and every record it returns comes from the New York
// State Senate's Open Legislation API at one host: `legislation.nysenate.gov`
// (its `dist/api.js` at 4.2.0; the one other request in its code is to a video
// service, and is off unless an operator sets three variables of its own, which
// this entry does not name). The API takes a key,
// `NYS_LEGISLATION_API_KEY`, which the server reads at start and sends in the
// request URL of every call; it exits at start with neither a key nor a local
// corpus, and the package ships no corpus. The instance runs the pinned
// version in a sandbox it creates, behind a bridge from stdio to HTTP, with
// that one host as the sandbox's outbound allowance, and supplies the key;
// both are the consumer's, not this package's.
//
// The 32 schemas below are the server's own, 32 of the 36 its `tools/list`
// returns at the pinned version, in its order. The four others are
// `get_legislature_schedule`, `get_bill_lobbying`, `find_bill_video` and
// `find_district`: three answer from a local copy of data that the instance
// does not keep, and `find_bill_video` states vote counts that the publisher
// corrected in a later version. No router lists or calls a tool left out.
// The schemas were captured, all 36, by
// `src/__fixtures__/pin-nys-legislation-tools.mjs` into
// `src/__fixtures__/nys-legislation-tools.json`, and held equal to it by
// `src/hosted-entries.test.ts`. They are code because the build reads no JSON.
// A run of thirteen or more digits in them (an example identifier in a
// description) is written with one digit in nine as a `\u` escape, as in the
// fixture: the string is the server's, character for character. They are
// text the router does not own, so the aliased view gives their descriptions
// the anchored rewrite, as it does a server's instructions.
//
// Its guidance is this package's own text (`NYS_LEGISLATION_GUIDANCE`), so its
// guidance entry calls neither fetcher, and offering it never wakes it. The
// server serves no prompt. At 4.2.0 its `initialize` result carries
// `instructions`, which the capture records and the router does not use.

import { BARE_VIEW } from '../core/alias.ts';
import type { FunctionToolSchema, NpmPackageVariant, SourceHosting } from '../core/types.ts';
import type { CivicManifestEntry } from './context.ts';
import { HOSTING_SANDBOX, NYS_LEGISLATION_HOSTING_VARIABLE } from './env.ts';

/** The names of the tools offered, in the order the server's `tools/list`
 *  returns them. */
export const NYS_LEGISLATION_TOOL_NAMES: readonly string[] = ['search_bills', 'get_bill', 'list_bills', 'get_bill_votes', 'get_bill_updates', 'list_laws', 'get_law_tree', 'get_law_section', 'list_members', 'get_member', 'get_member_bills', 'get_member_profile', 'search_remarks', 'search_members', 'list_committees', 'get_committee', 'get_committee_meetings', 'list_calendars', 'get_calendar', 'list_agendas', 'get_agenda', 'list_floor_transcripts', 'get_floor_transcript', 'list_hearing_transcripts', 'get_hearing_transcript', 'find_bill_discussion', 'find_video_by_date', 'get_updates', 'search', 'whats_changed', 'about_betanyc', 'about_data'];

/** The server's tool schemas at the pinned version, as function tools: each
 *  `inputSchema` is the tool's `parameters`, unchanged. */
export const NYS_LEGISLATION_TOOLS: readonly FunctionToolSchema[] = [
  {
    "type": "function",
    "function": {
      "name": "search_bills",
      "description": "Search NYS bills and resolutions by keyword (ElasticSearch syntax). The Senate's search matches any unquoted word, so put a phrase in double quotes; a hyphenated word such as e-commerce is one phrase; a leading - means NOT. A local copy, if any, answers first, searching titles, summaries and sponsor names only, and says how it read the term; otherwise the Senate's search covers whole bills, full text included.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "term": {
            "type": "string",
            "description": "Search term, phrases in double quotes: \"congestion pricing\""
          },
          "session_year": {
            "type": "number",
            "description": "Session year (odd year, e.g. 2025). Omit to search all sessions (all sessions in the local corpus, when it answers)."
          },
          "limit": {
            "type": "number",
            "description": "Max results (default 25, max 100)"
          },
          "offset": {
            "type": "number",
            "description": "Results to skip (default 0)"
          }
        },
        "required": [
          "term"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_bill",
      "description": "Get a specific NYS bill by print number and session year. Gives status, sponsor, summary, actions, amendments, the active version's memo, Senate vote counts; text only with full_text. An Assembly bill's memo is from nyassembly.gov if the local copy has it, else betanyc.note links it.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "print_no": {
            "type": "string",
            "description": "Bill print number, e.g. 'S1234' or 'A5678'"
          },
          "session_year": {
            "type": "number",
            "description": "Session year (odd year, e.g. 2025). Defaults to the current session."
          },
          "full_text": {
            "type": "boolean",
            "description": "true: the active version's text instead of the record (default false)"
          },
          "text_offset": {
            "type": "number",
            "description": "With full_text: where the text part starts (default 0)"
          },
          "memo_offset": {
            "type": "number",
            "description": "Gives only the sponsor's memo, from this character"
          }
        },
        "required": [
          "print_no"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "list_bills",
      "description": "List the bills in a NYS legislative session year. Live, earliest published first (the API's order); from the local copy, newest published first. Each answer says whose order it is.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "session_year": {
            "type": "number",
            "description": "Session year (odd year, e.g. 2025). Defaults to the current session."
          },
          "limit": {
            "type": "number",
            "description": "Max results (default 25, max 500)"
          },
          "offset": {
            "type": "number",
            "description": "Results to skip (default 0)"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_bill_votes",
      "description": "Get the Senate committee and floor votes on a NYS bill, members grouped by vote code (AYE, NAY, EXC, etc.), plus Assembly votes from nyassembly.gov if the local copy has them (chamber ASSEMBLY, site codes); else betanyc.note links them. An empty list is not \"no votes\".",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "print_no": {
            "type": "string",
            "description": "Bill print number, e.g. 'S1234'"
          },
          "session_year": {
            "type": "number",
            "description": "Session year (odd year, e.g. 2025). Defaults to the current session."
          }
        },
        "required": [
          "print_no"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_bill_updates",
      "description": "Get a feed of bill changes within a date range — useful for tracking what was introduced, amended, or acted on during a specific period.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "from": {
            "type": "string",
            "description": "Start datetime, ISO-8601 format: 'YYYY-MM-DDTHH:MM:SS' (e.g. '2025-01-01T00:00:00')"
          },
          "to": {
            "type": "string",
            "description": "End datetime, ISO-8601 format: 'YYYY-MM-DDTHH:MM:SS'"
          },
          "limit": {
            "type": "number",
            "description": "Max results (default 50, max 500)"
          },
          "offset": {
            "type": "number",
            "description": "Results to skip (default 0)"
          }
        },
        "required": [
          "from",
          "to"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "list_laws",
      "description": "List the law bodies in the API: the State's Consolidated Laws, unconsolidated laws, court acts, the Senate and Assembly rules, and the State Constitution. Returns law IDs, names and types. New York City's Administrative Code is not among them.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {}
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_law_tree",
      "description": "Get the hierarchical table of contents for a specific NYS law body. Law IDs come from list_laws. Returns the document tree with titles and location IDs for each section. Big laws show top levels; open a node with betanyc.documents_not_shown by its location_id.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "law_id": {
            "type": "string",
            "description": "Law body ID, e.g. 'EDN'"
          },
          "location_id": {
            "type": "string",
            "description": "Start at this document, e.g. 'A125' (default: the top)"
          },
          "depth": {
            "type": "number",
            "description": "Levels to show (default: as many as fit)"
          }
        },
        "required": [
          "law_id"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_law_section",
      "description": "Get the text of a specific section within an NYS law body. Use get_law_tree to find the location ID for the section you need. The record's nysenate_url is a verified citation link for SECTION and ARTICLE documents and null for other types: cite it when present, never build one by hand.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "law_id": {
            "type": "string",
            "description": "Law body identifier, e.g. 'EDN'"
          },
          "location_id": {
            "type": "string",
            "description": "Section location ID from the law tree, e.g. 'A1S1' or '701'"
          },
          "text_offset": {
            "type": "number",
            "description": "Where the text part starts (default 0)"
          }
        },
        "required": [
          "law_id",
          "location_id"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "list_members",
      "description": "List Senate or Assembly members for a session, or who held a district, as summaries: ID, names, district, sessions served, incumbent (if current; false: left; betanyc.left_out says when the record lacks it). Contact: get_member.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "chamber": {
            "type": "string",
            "enum": [
              "senate",
              "assembly"
            ],
            "description": "Which chamber to list (senate or assembly)"
          },
          "session_year": {
            "type": "number",
            "description": "Session year (odd year, e.g. 2025). Defaults to the current session."
          },
          "district": {
            "type": "number",
            "description": "Who held this district, oldest first"
          },
          "limit": {
            "type": "number",
            "description": "Max results (default 100, max 200)"
          },
          "offset": {
            "type": "number",
            "description": "Results to skip (default 0)"
          }
        },
        "required": [
          "chamber"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_member",
      "description": "Get a specific NYS legislator by their member ID. Live, returns the member's full and short name, district, chamber, sessions served and, under person, name parts and an email address; the API has no party, phone or office address. Notes when the record is from another session. Errors if the member sits in the other chamber from `chamber`.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "member_id": {
            "type": "number",
            "description": "Numeric member ID (from list_members or search_members)"
          },
          "chamber": {
            "type": "string",
            "enum": [
              "senate",
              "assembly"
            ],
            "description": "Which chamber the member belongs to"
          },
          "session_year": {
            "type": "number",
            "description": "Session year (odd year, e.g. 2025). Defaults to the current session."
          }
        },
        "required": [
          "member_id",
          "chamber"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_member_bills",
      "description": "Bills a member sponsored, co-sponsored or multi-sponsored (Assembly) in a session, with status and link. Co- and multi-sponsors need the live API.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "member_id": {
            "type": "number",
            "description": "Member ID (list_members, search_members)"
          },
          "chamber": {
            "type": "string",
            "enum": [
              "senate",
              "assembly"
            ]
          },
          "session_year": {
            "type": "number",
            "description": "Session year (odd year, e.g. 2025). Defaults to the current session."
          },
          "role": {
            "type": "string",
            "enum": [
              "sponsor",
              "cosponsor",
              "multisponsor"
            ],
            "description": "Default sponsor"
          },
          "include_resolutions": {
            "type": "boolean",
            "description": "Default false"
          },
          "limit": {
            "type": "number",
            "description": "Max results (default 25, max 100)"
          },
          "offset": {
            "type": "number",
            "description": "Results to skip (default 0)"
          }
        },
        "required": [
          "member_id",
          "chamber"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_member_profile",
      "description": "One member in one call: names, seats and sessions served, committees, counts of bills sponsored and co-sponsored, and links. Each part names its source.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "member_id": {
            "type": "number",
            "description": "Member ID (list_members, search_members)"
          },
          "chamber": {
            "type": "string",
            "enum": [
              "senate",
              "assembly"
            ]
          },
          "session_year": {
            "type": "number",
            "description": "Session year (odd year, e.g. 2025). Defaults to the current session."
          }
        },
        "required": [
          "member_id",
          "chamber"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "search_remarks",
      "description": "What a member said: their own turns in Senate floor and hearing transcripts (Assembly floor: local copy), optionally on a topic, as passages with the transcript to open.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "member_id": {
            "type": "number",
            "description": "Member ID (list_members, search_members)"
          },
          "chamber": {
            "type": "string",
            "enum": [
              "senate",
              "assembly"
            ]
          },
          "session_year": {
            "type": "number",
            "description": "Session year (odd year, e.g. 2025). Defaults to the current session."
          },
          "topic": {
            "type": "string",
            "description": "Words every passage holds"
          },
          "kind": {
            "type": "string",
            "enum": [
              "floor",
              "hearing"
            ],
            "description": "Default both"
          },
          "until": {
            "type": "string",
            "description": "Last day, YYYY-MM-DD"
          },
          "limit": {
            "type": "number",
            "description": "Max results (default 10, max 25)"
          },
          "offset": {
            "type": "number",
            "description": "Results to skip (default 0)"
          }
        },
        "required": [
          "member_id",
          "chamber"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "search_members",
      "description": "Search for NYS legislators by name. Every result carries `chamber`, and `fullName` where known (a local member who never sponsored a bill has none), so similar names can be told apart. Optionally filter by chamber or session year. A local copy, when present, matches short and full names; the live API also takes field queries such as 'districtCode:20'.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "term": {
            "type": "string",
            "description": "Name or keyword to search"
          },
          "chamber": {
            "type": "string",
            "enum": [
              "senate",
              "assembly"
            ],
            "description": "Filter by chamber (optional)"
          },
          "session_year": {
            "type": "number",
            "description": "Session year (odd year, e.g. 2025). Defaults to the current session."
          },
          "limit": {
            "type": "number",
            "description": "Max results (default 25, max 100)"
          },
          "offset": {
            "type": "number",
            "description": "Results to skip (default 0)"
          }
        },
        "required": [
          "term"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "list_committees",
      "description": "List a chamber's committees for a session year. Assembly: current ones, from BetaNYC's copy of nyassembly.gov.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "chamber": {
            "type": "string",
            "enum": [
              "senate",
              "assembly"
            ],
            "description": "Which chamber's committees to list"
          },
          "session_year": {
            "type": "number",
            "description": "Session year (odd year, e.g. 2025). Defaults to the current session."
          },
          "limit": {
            "type": "number",
            "description": "Max results (default 100, max 200)"
          },
          "offset": {
            "type": "number",
            "description": "Results to skip (default 0)"
          }
        },
        "required": [
          "chamber"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_committee",
      "description": "Get a committee: chair, members, Senate schedule. Assembly: from BetaNYC's copy of nyassembly.gov.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "committee_name": {
            "type": "string",
            "description": "Full committee name, e.g. 'Finance', 'Codes', 'Health'"
          },
          "chamber": {
            "type": "string",
            "enum": [
              "senate",
              "assembly"
            ],
            "description": "Which chamber the committee belongs to"
          },
          "session_year": {
            "type": "number",
            "description": "Session year (odd year, e.g. 2025). Defaults to the current session."
          }
        },
        "required": [
          "committee_name",
          "chamber"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_committee_meetings",
      "description": "List a committee's meetings in a session, earliest first. Senate bills and votes: get_agenda with agendaId. Assembly: agendas and hearings BetaNYC kept from nyassembly.gov.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "committee_name": {
            "type": "string",
            "description": "Full committee name, e.g. 'Finance'"
          },
          "chamber": {
            "type": "string",
            "enum": [
              "senate",
              "assembly"
            ],
            "description": "Which chamber the committee belongs to"
          },
          "session_year": {
            "type": "number",
            "description": "Session year (odd year, e.g. 2025). Defaults to the current session."
          },
          "limit": {
            "type": "number",
            "description": "Max results (default 25, max 100)"
          },
          "offset": {
            "type": "number",
            "description": "Results to skip (default 0)"
          }
        },
        "required": [
          "committee_name",
          "chamber"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "list_calendars",
      "description": "List Senate floor calendars for a given year. Floor calendars show which bills are scheduled for floor votes.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "year": {
            "type": "number",
            "description": "Calendar year (e.g. 2025). Defaults to current year."
          },
          "limit": {
            "type": "number",
            "description": "Max results (default 50, max 200)"
          },
          "offset": {
            "type": "number",
            "description": "Results to skip (default 0)"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_calendar",
      "description": "Get a specific Senate floor calendar by year and calendar number. Returns active lists and supplemental calendars showing bills scheduled for floor votes. Too big: see betanyc.cut.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "year": {
            "type": "number",
            "description": "Calendar year (e.g. 2025)"
          },
          "calendar_no": {
            "type": "number",
            "description": "Calendar number within the year"
          },
          "section": {
            "type": "string",
            "description": "One section, e.g. THIRD_READING or active_list"
          },
          "offset": {
            "type": "number",
            "description": "Entries to skip per list"
          }
        },
        "required": [
          "year",
          "calendar_no"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "list_agendas",
      "description": "List Senate committee agendas for a year (no Assembly ones). Rows are summaries; get_agenda has the bills.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "year": {
            "type": "number",
            "description": "Calendar year (e.g. 2025). Defaults to current year."
          },
          "limit": {
            "type": "number",
            "description": "Max results (default 50, max 200)"
          },
          "offset": {
            "type": "number",
            "description": "Results to skip (default 0)"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_agenda",
      "description": "Get a specific Senate committee agenda by year and agenda number. Returns committee meetings, bills considered, and the Senate committees' vote records. Too big: see betanyc.cut.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "year": {
            "type": "number",
            "description": "Calendar year (e.g. 2025)"
          },
          "agenda_no": {
            "type": "number",
            "description": "Agenda number within the year"
          },
          "committee": {
            "type": "string",
            "description": "One committee, e.g. Judiciary"
          },
          "offset": {
            "type": "number",
            "description": "Bills and votes to skip per list"
          }
        },
        "required": [
          "year",
          "agenda_no"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "list_floor_transcripts",
      "description": "List floor transcripts for a year: Senate, or Assembly from a local copy.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "year": {
            "type": "number",
            "description": "Year of the transcripts (e.g. 2025). Defaults to current year."
          },
          "chamber": {
            "type": "string",
            "enum": [
              "senate",
              "assembly"
            ]
          },
          "limit": {
            "type": "number",
            "description": "Max results (default 50, max 200)"
          },
          "offset": {
            "type": "number",
            "description": "Results to skip (default 0)"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_floor_transcript",
      "description": "Get one floor transcript; date_time from list_floor_transcripts.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "date_time": {
            "type": "string",
            "description": "Senate: 'YYYY-MM-DDTHH:MM:SS'. Assembly: 'YYYY-MM-DD'"
          },
          "chamber": {
            "type": "string",
            "enum": [
              "senate",
              "assembly"
            ]
          },
          "text_offset": {
            "type": "number",
            "description": "Where the text part starts (default 0)"
          }
        },
        "required": [
          "date_time"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "list_hearing_transcripts",
      "description": "List public hearing transcripts for a year. Most Assembly hearings are not in the API.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "year": {
            "type": "number",
            "description": "Year of the transcripts (e.g. 2025). Defaults to current year."
          },
          "limit": {
            "type": "number",
            "description": "Max results (default 50, max 200)"
          },
          "offset": {
            "type": "number",
            "description": "Results to skip (default 0)"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_hearing_transcript",
      "description": "Get one NYS Senate public hearing transcript; filename from list_hearing_transcripts.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "filename": {
            "type": "string",
            "description": "Filename or id, from list_hearing_transcripts"
          },
          "text_offset": {
            "type": "number",
            "description": "Where the text part starts (default 0)"
          }
        },
        "required": [
          "filename"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "find_bill_discussion",
      "description": "What was said about a bill, by its Senate or Assembly number: passages from Senate floor and hearing transcripts, and links to the Assembly floor transcripts and video where it was taken up. Every event's video: find_bill_video.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "print_no": {
            "type": "string",
            "description": "Senate or Assembly print number, e.g. S6953 or A11560"
          },
          "session_year": {
            "type": "number",
            "description": "Session year (odd year, e.g. 2025). Defaults to current session."
          }
        },
        "required": [
          "print_no"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "find_video_by_date",
      "description": "One day's floor sessions, committee meetings and hearings in both chambers, each with its record and video link, or where the video lives.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "date": {
            "type": "string",
            "description": "The day, YYYY-MM-DD"
          },
          "chamber": {
            "type": "string",
            "enum": [
              "senate",
              "assembly"
            ],
            "description": "One chamber only (optional)"
          },
          "kind": {
            "type": "string",
            "enum": [
              "floor_session",
              "committee_meeting",
              "public_hearing"
            ],
            "description": "One kind only (optional)"
          }
        },
        "required": [
          "date"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_updates",
      "description": "Get updates across NYS Open Legislation content types for a date range; content_type picks one: bills, agendas, calendars, laws.",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "from": {
            "type": "string",
            "description": "Start datetime, ISO-8601: 'YYYY-MM-DDTHH:MM:SS'"
          },
          "to": {
            "type": "string",
            "description": "End datetime, ISO-8601: 'YYYY-MM-DDTHH:MM:SS'"
          },
          "type": {
            "type": "string",
            "enum": [
              "processed",
              "published"
            ],
            "description": "Which time the range filters on: 'processed' (by Open Legislation) or 'published' (by the source); not a content filter (optional)"
          },
          "content_type": {
            "type": "string",
            "enum": [
              "bills",
              "agendas",
              "calendars",
              "laws"
            ],
            "description": "Restrict results to one content type (optional)"
          },
          "limit": {
            "type": "number",
            "description": "Max results (default 50, max 500)"
          },
          "offset": {
            "type": "number",
            "description": "Results to skip (default 0)"
          }
        },
        "required": [
          "from",
          "to"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "search",
      "description": "Full-text search within one NYS Open Legislation content type. Supported types: bills, laws, agendas, calendars, transcripts, hearings. Resolutions are under type 'bills'. Results of type laws carry nysenate_url (SECTION and ARTICLE only, otherwise null).",
      "parameters": {
        "additionalProperties": false,
        "type": "object",
        "properties": {
          "term": {
            "type": "string",
            "description": "Unquoted words match any of them; quote a phrase (e.g. '\"minimum wage\"', 'climate AND emissions', 'title:\"housing\"')"
          },
          "type": {
            "type": "string",
            "description": "Content type (default bills)",
            "enum": [
              "bills",
              "laws",
              "agendas",
              "calendars",
              "transcripts",
              "hearings"
            ]
          },
          "session_year": {
            "type": "number",
            "description": "Bills: session year (odd year, e.g. 2025). Agendas, calendars, transcripts, hearings: calendar year. Not for laws."
          },
          "limit": {
            "type": "number",
            "description": "Max results (default 25, max 100)"
          },
          "offset": {
            "type": "number",
            "description": "Results to skip (default 0)"
          }
        },
        "required": [
          "term"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "whats_changed",
      "description": "What has changed in this server, its data and its website, newest first, from the project's WHATS-CHANGED.md: new tools and pages, new data, data fixes, and corrections when BetaNYC published something wrong. Each correction says what to re-check if you used the old numbers. Call this before relying on a figure you got from this server earlier, or when a user asks whether something was fixed. Filter with since (YYYY-MM-DD; also keeps older entries that have an update on or after that date) and tag (Site, Data, MCP or Correction).",
      "parameters": {
        "type": "object",
        "properties": {
          "since": {
            "type": "string",
            "pattern": "^\\d{4}-\\d{2}-\\d{2}$",
            "description": "Only changes on or after this date, YYYY-MM-DD"
          },
          "tag": {
            "type": "string",
            "description": "Only changes with this tag: Site, Data, MCP or Correction (any case; answers use these spellings). Correction lists every correction."
          },
          "limit": {
            "type": "integer",
            "minimum": 1,
            "maximum": 50,
            "description": "Most entries to return (default 10, max 50)"
          }
        },
        "additionalProperties": false
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "about_betanyc",
      "description": "Who built this server and how to reach them: BetaNYC, a project of the Fund for the City of New York. Returns what BetaNYC is, links to its events, newsletter and donation page, where to report a bug in this server or ask for a new feature (this server's GitHub issues), and this server's name and version.",
      "parameters": {
        "type": "object",
        "properties": {},
        "additionalProperties": false
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "about_data",
      "description": "Where this server's data comes from and how far to trust it. For each kind of data: who publishes it and a link, whether it is an official record (only data its publisher published and BetaNYC did not modify is; data BetaNYC modified or produced is not), how it was gathered, what BetaNYC did to it (for example cleaned it, matched it to addresses, joined it with other data, or counted it), how current it is on this server, what it covers and what is missing, the terms of use and the credit line to print, where to check a figure at the official record, where to report an error (to BetaNYC when BetaNYC modified or produced the data, to the publisher for the original records, and to this server's issues for a bug), which tools use it, and corrections that touched it. Call it whenever someone asks where an answer comes from, how current or accurate it is, or how to check or cite it. topic narrows it to one kind of data, or to the data behind one tool (give the tool's name). For who built this server, use about_betanyc. Topics on this server: live, corpus, districts, lobbying, nyassembly, assembly-transcripts, assembly-site, assembly-captions, machine-transcripts.",
      "parameters": {
        "type": "object",
        "properties": {
          "topic": {
            "type": "string",
            "description": "One kind of data (a source id), or a tool name for the data behind that tool. Any case. Default: all."
          }
        },
        "additionalProperties": false
      }
    }
  }
];

const SOURCE_ID = 'nys-legislation';

/** The source's guidance (since inventory version 2027-01-01.1): this
 *  package's own text, not the server's. The aliased view gives its tool
 *  names the anchored rewrite. */
const NYS_LEGISLATION_GUIDANCE = `## NYS Open Legislation

**Votes.** For how a bill was voted on, call \`get_bill_votes\`. It returns Senate votes. An empty list does not mean that no vote was held: for Assembly votes, give the nyassembly.gov link if the result has one. If you were asked about an Assembly bill, its Senate votes may be under its Senate number, which \`get_bill\` lists.

**Session years.** A session covers two years and is named for the first, an odd year: 2025 is 2025 and 2026. Without \`session_year\`, \`search\` and \`search_bills\` cover every session; the other tools that take it use the current session. For an earlier bill, pass its session year.

A result may name a tool that is not in your list. Do not call it.`;

/** The pinned package: version 4.2.0 (2.4.0 through router 0.17.0), whose
 *  registry metadata states the commit below as its `gitHead`. It may reach
 *  the Open Legislation API's one host. */
export const NYS_LEGISLATION_HOSTING: SourceHosting = {
  kind: 'npm-package',
  package: '@betanyc/nys-openlegislation-mcp',
  version: '4.2.0',
  commit: 'f036cee22368d20fe4a092fff2feba123cba6285',
  outbound: ['legislation.nysenate.gov'],
};

/** The source's one variant: the pinned package, run in a sandbox the
 *  instance creates, while `NYS_LEGISLATION_HOSTING` is `sandbox`. The
 *  server sends the instance's key in the request URL's query string
 *  (`keyIn: 'query'`). Two log holders, in the order the data flows: the
 *  platform the instance runs its sandboxes on (the instance states its
 *  posture), then the New York State Senate, whose policy, read on the date
 *  below, covers "all Senate Websites" and says nothing of API requests. */
export const NYS_LEGISLATION_SANDBOX_VARIANT: NpmPackageVariant = {
  ...NYS_LEGISLATION_HOSTING,
  variant: HOSTING_SANDBOX,
  runsAt: 'instance-sandbox',
  keyIn: 'query',
  logging: [
    { statedBy: 'instance', role: 'sandbox-platform' },
    {
      statedBy: 'manifest',
      holder: 'New York State Senate',
      keeps: 'not-stated',
      statementUrl: 'https://www.nysenate.gov/privacy-policy',
      readOn: '2026-10-19',
    },
  ],
};

/**
 * The NYS Open Legislation source. Its `id` is the package name and repository
 * address, given when the server was not in the MCP Registry (searched
 * 2026-10-19), and does not change; it is listed there as
 * `io.github.BetaNYC/nys-openlegislation-mcp` (read on 2027-01-01). Optional,
 * and switched on by `NYS_LEGISLATION_HOSTING` rather than configured with an
 * address: a run is offered it only while the switch is on.
 */
export const NYS_LEGISLATION_ENTRY: CivicManifestEntry = {
  id: '@betanyc/nys-openlegislation-mcp@https://github.com/BetaNYC/nys-openlegislation-mcp',
  alias: 'nys_legislation',
  sourceId: SOURCE_ID,
  displayName: 'NYS Open Legislation MCP Server',
  description:
    "New York State's legislature through the Senate's Open Legislation API: bills and resolutions since 2009 with their text, status, Senate votes and updates, the State's consolidated laws by section, Senate and Assembly members, committees and their meetings, floor calendars, agendas, and floor and hearing transcripts. Covers New York State only. Does not hold New York City's own law (the Charter, the Administrative Code or the Rules) or federal law.",
  freshness:
    "Live: every record comes from the Senate's Open Legislation API at the time of the call.",
  freshnessSource:
    "The publisher's README for version 4.2.0, \"Local corpus (optional)\" (github.com/BetaNYC/nys-openlegislation-mcp): \"By default the server queries the live NYS Open Legislation API on every request\"; the package ships no local corpus.",
  configuration: {
    addressVariable: NYS_LEGISLATION_HOSTING_VARIABLE,
    requirement: 'optional',
  },
  tools: NYS_LEGISLATION_TOOLS,
  toolNames: NYS_LEGISLATION_TOOL_NAMES,
  guidance: {
    async fetchText(_ctx, view = BARE_VIEW) {
      return view.sourceText(SOURCE_ID, NYS_LEGISLATION_GUIDANCE);
    },
  },
  prompt: {
    citation: 'the bill print number and session year, or the law and section (for NYS Open Legislation)',
    // The lock section lists the other sources with commas: a name without one.
    lockMention: 'the NYS legislation server for New York State bills and laws',
  },
  hostings: [NYS_LEGISLATION_SANDBOX_VARIANT],
  // Ask first (D7b = A): its upstream is a recipient a reader's first consent
  // has not named, its statement says nothing of API requests, and it
  // receives the instance's key in every request URL.
  consentDefault: 'ask-first',
  // The publisher's README: built by BetaNYC.
  publisher: 'BetaNYC',
};
