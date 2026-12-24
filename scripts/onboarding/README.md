# Source onboarding kit

Tools that prepare a new data source for the inventory. A source here is an MCP server: a program that
gives an AI model tools to query a public data source. The kit answers two questions with things a person
can check:

1. **What tools does the server offer?** The probe starts the server, asks for its list of tools, and
   saves the list with a fingerprint (a hash). If the publisher later changes a tool, the fingerprint
   changes.
2. **What does the server do, and on whose terms?** The posture tools build a checklist of plain
   statements: what the server covers, which keys it needs, which hosts it contacts, what it stores, under
   what licence and terms. Each statement stands beside the exact words it rests on and a link to them.

The kit adds nothing to the inventory and publishes nothing.

## What stays the owner's decision

The kit prepares each of these as a page or a command. It decides none of them.

- Whether a source is included.
- Whether each posture statement is a fair reading of its quote. The checker proves that the words are
  in the file. It cannot prove that the statement beside them is right.
- Whether the terms and the licence are acceptable.
- Keys, and what they cost.
- Every merge and every publish.
- The settings of the production site.

## The probe

`probe.mjs` reaches a server in one of three ways and never calls a tool:

```bash
node scripts/onboarding/probe.mjs --package <name>@<version> --out <folder>
node scripts/onboarding/probe.mjs --repo <https address> --ref <commit> --out <folder>
node scripts/onboarding/probe.mjs --url <https address> --out <folder>
```

Run `npm ci` in this repository first: the fingerprint comes from the router's own code.

**The first two start someone else's program on your computer.** The probe installs it without running its
install scripts, in a temporary folder that it removes. It passes on none of your environment variables,
gives the program an empty home folder, and stops it when it has the list. The program still runs as you: it could
read or write your files if it looked for them, and it can use the network. `--help` lists what the probe
does and does not protect against. Read it before the first run.

A server that needs a dependency fetched with git is refused, because such an install can start a program.

## The posture tools

In `posture/`, in the order they are used:

| Tool | What it does |
|---|---|
| `fetch-repo.py` | Fetches a public GitHub repository's text files at one commit. Runs none of them. |
| `save-page.py` | Saves the text of a page from the organization that holds the data (terms, privacy, key sign-up), with its address and date. It takes a page saved from a browser too. |
| `posture-brief.md` | Instructions for the reader, a person or an AI model, who finds the quotes and writes the posture file. |
| `add-data-terms.py` | Adds the licence lines a repository lists in its own `DATA-SOURCES.json`, where it has one. |
| `verify-quotes.py` | Checks every quote against the lines it cites, and that each search that found nothing says what was searched. |
| `render-checklist.py` | Checks the quotes again, then writes the checklist with a box to tick beside each line. |

```bash
cd scripts/onboarding/posture
python3 -I fetch-repo.py <owner/name> <full commit sha> <folder>
python3 -I save-page.py <https address> <folder> --name terms
python3 -I verify-quotes.py <posture.json> <folder>
python3 -I render-checklist.py <posture.json> - <checklist.md> <folder>
```

If no page of the holder's was saved, the checklist says nothing about the holder's terms or privacy
([ADR-0036](../../docs/adr/0036-source-hosting-variants-and-logging-posture.md)).

## Tests

`npm run check:onboarding` runs both suites. They are offline: small servers written for the tests, and
stand-ins for `curl` and the package registry.

No checklist or capture of a real source is kept in this folder.
