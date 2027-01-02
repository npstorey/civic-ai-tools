# AGENTS.md

The hub of a four-repo project: MCP configs and setup for civic open data, the Typed Standards Specification and its ADRs,
the source of shared skill guidance, and the `publish-record` skill. [`docs/agent-guide.md`](docs/agent-guide.md) holds the
detail and incidents behind each line.

## Boundaries

- **This repo is public.** Never include external stakeholders, prospective collaborators, strategy, outreach plans or
  individuals' opinions; write "an external stakeholder". Scrub any prompt that carries them.
- **Never push to `main`** or bypass a hook. The pre-push guard scans every outgoing commit: rebuild the history, since
  a fix on top never clears it.
- **Dependabot's PRs** pass the same gates and merge only on the seat's GO.
- **Secrets:** never dump `.env*`, `auth.json`, `credentials*`, `*.pem`, `*.key`, `~/.ssh` or `~/.aws`, even through a
  redaction filter. Read one field by name. Keys go in `.env`, never a chat.

## Commands

Run `npm ci` before believing red. Every command exits 0; test runs print `# fail 0` or `OK`. `ci.yml` runs exactly this
set and is credential-free: never add a `secrets.` reference or placeholder-credential `env:` block. The second workflow,
`source-checks.yml`, runs daily, gates nothing and has no secret either.

| Command | Also run |
|---|---|
| `npm ci` | |
| `npm run build` | |
| `npm test` | |
| `npm run typecheck` | |
| `npm run lint` | |
| `npm run check:budgets` | `check:budgets:self-test` |
| `npm run check:engines-floor` | |
| `npm run check:spec-frontmatter` | `check:spec-frontmatter:self-test` |
| `npm run check:spec-subtype-table` | `check:spec-subtype-table:self-test` |
| `npm run check:verifier-subtype-set` | `check:verifier-subtype-set:self-test` |
| `npm run check:gate-table` | |
| `npm run check:inventory` | `check:inventory:self-test` |
| `npm run check:source-checks` | |
| `npm run check:onboarding` | |
| `npm run check:benchmark` | |
| `npm run check:skill-drift` | `check:skill-drift:self-test` |
| `npm run check:template-env` | `check:template-env:self-test` |
| `python3 .claude/skills/publish-record/test_publish.py` | |

## Read first

- [`docs/trust-and-evidence.md`](docs/trust-and-evidence.md): before touching evidence-integrity claims, capture-method UI
  or trust signalling; fix any claim it falsifies.
- [`docs/architecture/open-questions.md`](docs/architecture/open-questions.md): unresolved decisions.
- [`docs/skills/README.md`](docs/skills/README.md): before editing skill guidance.
- [`docs/setup.md`](docs/setup.md): MCP configuration.

## Rules

- **`git commit -s` on every commit;** the sign-off email is the exact author email.
- **Prove any install-path claim in a fresh `git clone`,** never an in-place reinstall.
- **Never mint brand-role "evidence" on a new surface, and never "fix" a prior-era name, route, scope or wire key.** The
  specification's Appendix J is canonical.
