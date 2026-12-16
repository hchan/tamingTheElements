---
status: done
added: 2026-12-16
priority: medium
---
# Dev and test URL switches table

docs/TESTING.md had no table of dev/test URL switches. Added one (switch, effect, where read) and
tests/repo/dev-url-switches-doc.test.ts, which fails when a switch read in src/game has no row.
