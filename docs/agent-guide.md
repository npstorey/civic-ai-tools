# Agent guide: the detail behind AGENTS.md

`AGENTS.md` loads in every agent session, so it holds each rule in a line or two. This file holds the full text: the
exceptions, the measurements and the incident each rule came from. Moved here on 2026-12-27; add a new incident here and
its one-line rule there. The list of gates is the Commands table in `AGENTS.md`, and only there.

## Boundaries

**This repo is public.** Strategic and relationship context — named external stakeholders, prospective collaborators,
pre-meeting strategy, private outreach plans, named individuals' opinions — lives in local-only planning docs, never here.
Use neutral phrasing ("an external stakeholder", "an upcoming demo") wherever output lands in this repo; if a prompt you
received carries strategic context, scrub it first.

**Never push to `main`,** and never bypass a git hook or the pre-push sensitivity guard. The guard scans the added lines
of *each outgoing commit*, not the net diff, so a fix commit on top never clears it — rebuild the branch history.

**Dependabot's PRs pass the same gates as any PR** and merge only on the seat's GO, never on the bot's green alone
([the two keys](architecture/chat-type-taxonomy.md#gates-and-the-two-keys)).

**Secret hygiene** (incident: civic#174, the 2026-08-22 token exposure). Never `cat`, `head`, `tail`, or otherwise dump
`.env*`, `auth.json`, `credentials*`, `*.pem`, `*.key`, or anything under `~/.ssh` or `~/.aws`. Two reads are permitted:
a field-scoped read by key **name** (`grep '^VAR_NAME=' .env`, or `jq` over non-secret fields), and a command the tool
itself exposes (`publish.py --list-tokens` prints prefix, scope, and expiry only). One prohibition: **never
load-and-print a credentials file, even through a redaction filter** — a filter applied at the wrong nesting level prints
the value it was written to hide. Publish tokens live in `~/.config/civic-ai-tools/credentials.json`; `--logout` is
local-only, revocation is the dashboard. Setup keys belong in `.env`; tell a user to paste them there, never into a chat.

## What healthy output looks like

One heading per command in the Commands table of `AGENTS.md`.

### `npm ci`

exit 0, and `packages/civic-typed-harness/dist` and `packages/civic-typed-router/dist` populated. The last line is the audit result: `found 0 vulnerabilities` when last measured (the date is in the next section). The package count moves with the lockfile, and the audit result also moves when a new advisory is published; neither gates anything

### `npm run build`

each package's `tsc -p tsconfig.json` echo and nothing after them, exit 0

### `npm test`

`# fail 0` (`node --test` TAP; includes the golden byte-compat suite). The pass total rises as tests are added — read it from the latest merge-ref run; `# fail 0` is the gate

### `npm run typecheck`

no output, exit 0 — runs the build config AND `tsconfig.test.json`, so a type error in a test file fails here (civic-ai-tools#197)

### `npm run lint`

no output, exit 0

### `npm run check:budgets`

`Dependency-budget check passed.` — twin `check:budgets:self-test` → `# fail 0`

### `npm run check:engines-floor`

`# fail 0` — holds each published package's `engines.node` to its locked runtime dependencies': a package fails when it admits a Node version one of them refuses (civic-ai-tools#387)

### `npm run check:spec-frontmatter`

`Spec-frontmatter check passed.` — twin `check:spec-frontmatter:self-test` → `# fail 0`

### `npm run check:spec-subtype-table`

`Spec-subtype-table check passed.` — twin `check:spec-subtype-table:self-test` → `# fail 0`

### `npm run check:verifier-subtype-set`

`Verifier-subtype-set check passed.` — twin `check:verifier-subtype-set:self-test` → `# fail 0`

### `npm run check:gate-table`

`# fail 0` — guards the Commands table: no pinned count, and the same command set as `ci.yml`; and holds any other gate list in the repository's markdown to that set, so point at that table rather than copy it

### `npm run check:inventory`

`Inventory check passed.` — twin `check:inventory:self-test` → `# fail 0`

### `npm run check:onboarding`

`# fail 0`, then `OK` (the source onboarding kit in `scripts/onboarding/`: the probe's `node --test` suite, then the posture tools' `unittest` suite; offline, against local stand-ins)

### `npm run check:benchmark`

`# fail 0` (first installs `benchmark/` from its own lock file, which pins the router, verify-core and produce-core, then runs `node --test` over `benchmark/test/`; where the owner's local copies under `benchmark/_local/` are absent, as in CI, two tests print a named skip line and pass: the originals test, `SKIP A…`, and the sources' re-extraction, `extract --check: SKIPPED`)

### `npm run check:skill-drift`

`Skill-drift check passed — every embedded copy matches its source of truth.` — twin `check:skill-drift:self-test` → `# fail 0`

### `npm run check:template-env`

`Template-env check passed — every name a template sets for the server has a reader.` — twin `check:template-env:self-test` → `# fail 0`

### `python3 .claude/skills/publish-record/test_publish.py`

`OK` (`unittest`; the test total rises as tests are added)

## Why no count is written down

**No line above pins a count.** Every pass total, package count and test total in the Commands table was wrong within a wave or
two of being written — the `npm test` row was stale by 25 when Wave N11 P-H1 moved it, and the `npm ci` row once claimed
`found 0 vulnerabilities` against a tree that reported one. That row's audit result was last measured on 2026-12-23, at
main `567d735`, with a fresh clone and `npm ci`. What holds still is the invariant (`# fail 0`, exit 0, the
checker's own sentence), so that is what is written down; `scripts/agents-md-gate-table.test.mjs` fails if a count comes
back to that table. Read a live total from the latest merge-ref run, never from this file.

`.github/workflows/ci.yml` is the only workflow and runs exactly these commands (each checker's self-test immediately
before its check). That agreement is guarded in both directions by the same test: a command in the Commands table that CI does
not run, or a gate CI runs that the table does not name, fails it. The workflow is **credential-free by construction**
— never add a `secrets.` reference or placeholder-credential `env:` block. `npm ci` before believing red.

## MCP configuration

Copy the tracked `.example` to the real path (gitignored — it holds your keys), or let `./scripts/setup.sh` do it. Install detail: [`docs/setup.md`](setup.md).

| Tool | Tracked template | Real path |
|---|---|---|
| Claude Code CLI | `.mcp.json.example` | `.mcp.json` |
| Cursor IDE | `.cursor/mcp.json.example` | `.cursor/mcp.json` |
| VS Code / Copilot | `.vscode/mcp.json.example` | `.vscode/mcp.json` |
| Codex CLI | `.codex/config.toml.example` | `.codex/config.toml` |

## Where the detail lives

- [`docs/trust-and-evidence.md`](trust-and-evidence.md) — **read before any change touching evidence-integrity
  claims, capture-method UI, or trust signalling.** It states what a signature on a record published by this codebase
  establishes and what it does not; such a change either confirms a claim it makes or falsifies one, and a falsified
  claim is fixed in the same change. Its measured `file:line` citations span three repos and can move without a fact moving.
- [`docs/architecture/open-questions.md`](architecture/open-questions.md) — the registry of unresolved decisions.
- [`docs/skills/README.md`](skills/README.md) — skill guidance is authored here and CI drift-checks the copies
  socrata-mcp-server embeds. [`docs/datasets.md`](datasets.md) is the curated Socrata catalogue and
  [`docs/skills/data-commons.md`](skills/data-commons.md) the DCID shapes.
- [`docs/publish-record.md`](publish-record.md) — the `publish-record` skill end to end.

Path-scoped rules in `.claude/rules/` load on a matching file: architecture and ADR docs, skill docs, fixtures, examples.

## Rules

- **`git commit -s` on every commit.** The `Signed-off-by` email must be the exact author email.
  *Incident:* The DCO probot matches the trailer to the commit author literally. Live failure and fix on civic#156 and
       website#260 (2026-08-17); unmerged branches had to be amended and force-pushed.
- **Prove any install-path claim in a fresh `git clone`,** never an in-place `rm -rf node_modules`; npm 10.x runs
  workspace `prepare` even under `--ignore-scripts`, and `prepare` has consumers outside CI.
  *Incident:* civic#122: a failed install had already repopulated packages/*/dist, so the next in-place attempt passed on
       leftovers. Removing typedstandards' prepare fixed CI and broke the Vercel preview build that relied on it.
- **Never mint brand-role "evidence" on a new surface, and never "fix" a prior-era name.** Appendix J of the
  specification is canonical; prior-era routes, scopes, wire keys, and the exempt-frozen list are permanent.
  *Incident:* civic#160 (closed 2026-08-21): fixtures proving the fallback leg, exempt-frozen paths, and old-wire-key stubs
       are load-bearing — "fixing" one breaks the settlement's guarantees.
