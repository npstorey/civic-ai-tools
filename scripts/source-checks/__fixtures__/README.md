# Source-check fixtures

- `nyc-checkbook-registry.json`: the npm registry's record of the NYC Checkbook MCP server, read on 2027-01-01 and cut to
  the releases from 1.6.3 on and to the fields the check uses. E-mail addresses are left out.
- `nyc-checkbook-1.8.0-whats-changed.md`: `WHATS-CHANGED.md` from that package's 1.8.0 release, with one e-mail address cut out.
  The text is the publisher's (BetaNYC), under the MIT licence, from <https://github.com/BetaNYC/nyc-checkbook-mcp>.

The tests pack the notes into a tarball of their own and put its hash in the record. Every other case is written in the
tests.
