---
status: done
added: 2026-12-12
priority: low
---

# ideas-report-cli-unknown-flag

Verified by scout 8 (read and run with no side effects).

- **Files:** tools/ci/ideas-stale.ts, tools/ci/ideas-shipped.ts, new tests/repo/ideas-report-cli.test.ts
- **Goal:** Both tools ignore unknown arguments and exit 0: `--help` prints the full report, and a typo like `--aply` silently does a dry run. ideas-stale accepts only --apply, ideas-shipped no arguments, both accept --help (usage, exit 0); anything else prints a one-line message plus usage on stderr and exits 2 before any git call or move.
- **Test:** per tool: spawn --bogus (status 2, stderr has it, no stale lines on stdout) and --help (status 0, stdout has usage:). Never spawn ideas-stale with --apply.
- **Acceptance:** the new test fails before the change and passes after; the tool's existing tests stay green; no src/core edits.
