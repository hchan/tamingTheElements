---
status: done
added: 2026-12-12
priority: low
---

# summarize-partners-usage-errors

Verified by running the tool today (scout 7).

- **Files:** tools/sim/summarize-partners.mts, tests/repo/sim-cli-int.test.ts
- **Goal:** with no argument, a missing file or `--help` the tool exits 1 with a readFileUtf8 ENOENT stack. Handle a missing argument, `--help` and an unreadable file: print the usage line and exit 2 (0 for --help).
- **Test:** spawn with --bogus (missing file): status 2, stderr has no node:fs; --help status 0.
- **Acceptance:** the test fails before the change and passes after; existing tests for the tool stay green; no src/core edits.
