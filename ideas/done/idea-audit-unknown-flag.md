---
status: done
added: 2026-12-13
priority: medium
---
# idea-audit-unknown-flag

`tools/coord/idea-audit.ts` ignored unknown flags, so a typo such as `--aply` silently ran a dry run. Now an unknown
flag prints usage to stderr and exits 2 before any read or write; `--help`/`-h` prints usage and exits 0. Entry
removed from `tests/repo/fixtures/argv-unknown-flag.json`; tests in `tests/repo/idea-audit.test.ts`.
