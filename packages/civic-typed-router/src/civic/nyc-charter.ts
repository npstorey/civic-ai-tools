// The NYC Charter, Laws and Rules source: a publisher-bundled MCP server the
// instance runs itself, rather than one it calls at a configured address.
//
// The server is BetaNYC's `@betanyc/nyc-charter-laws-rules` on npm. It serves
// over stdio only, and it serves the section index bundled in its package: it
// makes no network request (its `dist/` at 0.8.4 has no call that makes one).
// The instance runs the pinned version in a sandbox it creates, behind a
// bridge from stdio to HTTP; that host is the consumer's, not this package's.
//
// The eight schemas below are the server's own, as its `tools/list` returns
// them at the pinned version: captured by
// `src/__fixtures__/pin-nyc-charter-tools.mjs` into
// `src/__fixtures__/nyc-charter-tools.json`, and held equal to it by
// `src/nyc-charter.test.ts`. They are code because the build reads no JSON.
// They are text the router does not own, so the aliased view gives their
// descriptions the anchored rewrite, as it does a server's instructions.
//
// The source has no guidance: its guidance entry returns '' and calls neither
// fetcher, and offering it never wakes it. The server serves no prompt. At
// 0.8.4 its `initialize` result carries `instructions`, which the capture
// records and the router does not use.

import type { FunctionToolSchema, NpmPackageVariant, SourceHosting } from '../core/types.ts';
import type { CivicManifestEntry } from './context.ts';
import { NYC_CHARTER_HOSTING_SANDBOX, NYC_CHARTER_HOSTING_VARIABLE } from './env.ts';

/** The server's tool names, in the order its `tools/list` returns them. */
export const NYC_CHARTER_TOOL_NAMES: readonly string[] = ['search', 'get_section', 'list_titles', 'get_title', 'get_version', 'whats_changed', 'about_betanyc', 'about_data'];

/** The server's tool schemas at the pinned version, as function tools: each
 *  `inputSchema` is the tool's `parameters`, unchanged. */
export const NYC_CHARTER_TOOLS: readonly FunctionToolSchema[] = [
  {
    "type": "function",
    "function": {
      "name": "search",
      "description": "Keyword search across the NYC Charter, Administrative Code, and Rules of the City of New York. This is keyword matching, not a question-answering engine: short keyword queries work best (e.g. 'sidewalk shed', 'water tank inspection'), not full questions. An empty query is an error. A query or term of 3 or fewer letters and digits matches whole words only ('x' is not the x in 'wax'). The query is first matched as an exact phrase (quotes around the whole query are removed first); results are relevance-ranked, with heading matches above citation matches above body-text matches, and whole-word matches above substring matches. If the phrase matches nothing, question words and common words are dropped and sections containing the remaining terms are returned, ranked so rare words and words in a heading count most; the response's first line says when this happened and which terms were used. Each snippet is the text around the first match.",
      "parameters": {
        "type": "object",
        "properties": {
          "query": {
            "type": "string",
            "description": "Keywords or an exact phrase (short keyword queries work best)"
          },
          "corpus": {
            "type": "string",
            "enum": [
              "charter",
              "admin_code",
              "rules",
              "all"
            ],
            "description": "Which document to search (default: all)"
          },
          "limit": {
            "type": "integer",
            "minimum": 1,
            "maximum": 50,
            "description": "Max results to return (default 10, max 50)"
          }
        },
        "required": [
          "query"
        ],
        "additionalProperties": false
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_section",
      "description": "Retrieve a specific section by its citation (e.g. '§ 259', 'Section 259', '11-602.1', 'Chapter 11'). Input is normalized (with or without '§', any case). Pass 'corpus' to disambiguate when the same citation exists in multiple documents (e.g. charter 'Chapter 3' vs a rules chapter); if multiple sections still match, a disambiguation list is returned. Each title of the Rules restarts its numbers, so name the title: '15 RCNY § 1-01' or 'Title 15 § 1-01' ('24 RCNY Health Code § 81.08'); a bare '§ 1-01' lists every title's, each labeled with its title. A citation may name its book ('NYC Charter § 1133', 'Admin. Code § 27-506'); then only that book is looked in. Code sections: 'FC 102', 'RS 18-1'. A code may be named in words ('Building Code 722.2.1.1.4'); a bare code number ('722.2.1.1.4') is looked for in every code. A part of a section ('§ 1133(b)(1)', 'Section FC 102.4(1)') returns the whole section; the first line names the part. Long text comes in parts, long lists in pages of 25; the answer gives the offset for the next.",
      "parameters": {
        "type": "object",
        "properties": {
          "citation": {
            "type": "string",
            "description": "Section citation or heading; a Rules citation with its title ('15 RCNY § 1-01'); may name its book ('NYC Charter § 1133') or a part ('§ 1133(b)(1)')"
          },
          "corpus": {
            "type": "string",
            "enum": [
              "charter",
              "admin_code",
              "rules"
            ],
            "description": "Which document to look in (default: all three)"
          },
          "max_chars": {
            "type": "integer",
            "minimum": 1000,
            "maximum": 100000,
            "description": "Most characters of text per answer (default 20000, 1000 to 100000); longer text comes in parts"
          },
          "offset": {
            "type": "integer",
            "minimum": 0,
            "description": "Where to start: characters into a section's text, or matches into a list (default 0)"
          },
          "id": {
            "type": "string",
            "description": "The '[id …]' a list gives, to get one of several records that share a citation"
          }
        },
        "required": [
          "citation"
        ],
        "additionalProperties": false
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "list_titles",
      "description": "List a document's chapters in order, each with its heading. Administrative Code chapters show their section range, since several share a number: 'Chapter 1 (§ 3-101 to § 3-196)'. Rules chapters are listed by title, each title named before its chapters: 'Title 15, Chapter 18'; a chapter with no number, such as the Health Code, by its name: 'Title 24, New York City Health Code'.",
      "parameters": {
        "type": "object",
        "properties": {
          "corpus": {
            "type": "string",
            "enum": [
              "charter",
              "admin_code",
              "rules"
            ],
            "description": "Which document to list"
          },
          "limit": {
            "type": "integer",
            "minimum": 1,
            "maximum": 1000,
            "description": "Max titles to return (default 200, max 1000)"
          },
          "offset": {
            "type": "integer",
            "minimum": 0,
            "description": "How many to skip, to get the next page (default 0)"
          }
        },
        "required": [
          "corpus"
        ],
        "additionalProperties": false
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_title",
      "description": "List a chapter's sections in order: its heading, then each section's citation and heading (get_section gives the text). 'Chapter 70' gives every chapter with that number. Administrative Code and Rules: 'Title 24' gives every record in that title, chapter by chapter, including chapters with no number such as the Health Code ('Title 16' is not 16-A); 'Title 15, Chapter 18' gives only its Chapter 18. Any label list_titles gives works, such as 'Title 24, New York City Health Code' or 'Chapter 1 (§ 3-101 to § 3-196)'; a chapter name several titles share ('Appendix A') needs its title. Numbers match whole: 'Chapter 1' is not 'Chapter 10' or 'Chapter 1-A'.",
      "parameters": {
        "type": "object",
        "properties": {
          "corpus": {
            "type": "string",
            "enum": [
              "charter",
              "admin_code",
              "rules"
            ],
            "description": "Which document"
          },
          "title": {
            "type": "string",
            "description": "A chapter ('Chapter 11'), or in the Administrative Code and the Rules a title ('Title 6') or both ('Title 15, Chapter 18'), or any label list_titles gives ('Title 24, New York City Health Code')"
          },
          "limit": {
            "type": "integer",
            "minimum": 1,
            "maximum": 1000,
            "description": "Max records to return (default 200, max 1000)"
          },
          "offset": {
            "type": "integer",
            "minimum": 0,
            "description": "How many to skip, to get the next page (default 0)"
          }
        },
        "required": [
          "corpus",
          "title"
        ],
        "additionalProperties": false
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_version",
      "description": "Return the currency date for each document — how current the Charter, Administrative Code, and Rules are. Each corpus updates on its own schedule. Always call this tool before answering legal questions so responses are grounded in the correct version of the law.",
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
      "description": "Where this server's data comes from and how far to trust it. For each kind of data: who publishes it and a link, whether it is an official record (only data its publisher published and BetaNYC did not modify is; data BetaNYC modified or produced is not), how it was gathered, what BetaNYC did to it (for example cleaned it, matched it to addresses, joined it with other data, or counted it), how current it is on this server, what it covers and what is missing, the terms of use and the credit line to print, where to check a figure at the official record, where to report an error (to BetaNYC when BetaNYC modified or produced the data, to the publisher for the original records, and to this server's issues for a bug), which tools use it, and corrections that touched it. Call it whenever someone asks where an answer comes from, how current or accurate it is, or how to check or cite it. topic narrows it to one kind of data, or to the data behind one tool (give the tool's name). For who built this server, use about_betanyc. Topics on this server: charter, admin-code, rules.",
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

/** The pinned package: version 0.8.4 (0.3.1 through router 0.17.0), whose
 *  registry metadata states the commit below as its `gitHead`. It may reach no
 *  host. 0.3.0's hosting field, at a later pin; since 0.4.0 the `sandbox`
 *  variant carries it. */
export const NYC_CHARTER_HOSTING: SourceHosting = {
  kind: 'npm-package',
  package: '@betanyc/nyc-charter-laws-rules',
  version: '0.8.4',
  commit: '378a112b1c89b1c3931a64cd92a5dce83d8e5cc6',
  outbound: [],
};

/** The source's one variant: the pinned package, run in a sandbox the
 *  instance creates, while `NYC_CHARTER_HOSTING` is `sandbox` (the switch's
 *  value is the variant's name). Its one log holder is the platform the
 *  instance runs its sandboxes on, which the instance chooses, so the
 *  instance states its posture: the package reaches no host, so nothing goes
 *  onward. */
export const NYC_CHARTER_SANDBOX_VARIANT: NpmPackageVariant = {
  ...NYC_CHARTER_HOSTING,
  variant: NYC_CHARTER_HOSTING_SANDBOX,
  runsAt: 'instance-sandbox',
  logging: [{ statedBy: 'instance', role: 'sandbox-platform' }],
};

/**
 * The NYC Charter, Laws and Rules source. Its `id` is the package name and
 * repository address, given before the server was listed in the MCP Registry,
 * and does not change; it is listed there as
 * `io.github.BetaNYC/nyc-charter-laws-rules` (read on 2027-01-01). Optional,
 * and switched on by `NYC_CHARTER_HOSTING` rather than configured with an
 * address: a run is offered it only while the switch is on.
 */
export const NYC_CHARTER_ENTRY: CivicManifestEntry = {
  id: '@betanyc/nyc-charter-laws-rules@https://github.com/BetaNYC/nyc-charter-laws-rules',
  alias: 'nyc_charter',
  sourceId: 'nyc-charter',
  displayName: 'NYC Charter, Laws and Rules MCP Server',
  description:
    "New York City's own law: the full text of the New York City Charter, the Administrative Code and the Rules of the City of New York, by section, with title and chapter listings and keyword search. Covers New York City only. Holds no court decisions, no New York State or federal law, and no bills still in progress.",
  freshness:
    "Pinned to version 0.8.4 of the publisher's package and the index it bundles: the Charter and the Administrative Code are current through Local Law 2026/178, enacted December 12, 2026, and the Rules through rules effective December 10, 2026.",
  freshnessSource:
    "The publisher's release page for v0.8.4 (github.com/BetaNYC/nyc-charter-laws-rules/releases/tag/v0.8.4), and the currency lines the 0.8.4 server's get_version tool returned at capture (src/__fixtures__/nyc-charter-tools.json, getVersion).",
  configuration: {
    addressVariable: NYC_CHARTER_HOSTING_VARIABLE,
    requirement: 'optional',
  },
  tools: NYC_CHARTER_TOOLS,
  toolNames: NYC_CHARTER_TOOL_NAMES,
  guidance: {
    async fetchText() {
      return '';
    },
  },
  prompt: {
    citation: 'the section citation and the document it is from (for the NYC Charter, Administrative Code and Rules)',
    // The lock section lists the other sources with commas: a name without one.
    lockMention: 'the NYC Charter server for New York City law',
  },
  hostings: [NYC_CHARTER_SANDBOX_VARIANT],
  consentDefault: 'on',
  // The publisher's repository: "built and maintained by BetaNYC".
  publisher: 'BetaNYC',
};
