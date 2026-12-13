---
status: idea
added: 2026-12-12
priority: medium
---

# stalemate-probe-unknown-flag

Verified by running the tool today (scout 7).

- **Files:** tools/sim/stalemate-probe.ts, tests/repo/sim-tools-unknown-flag-b.test.ts
- **Goal:** `--bogus`, `--seeds` and `--help` crash with an ERR_PARSE_ARGS_UNKNOWN_OPTION stack and exit 1 because parseArgs in main() has no try. Wrap it: print the message plus the existing USAGE and exit 2; `--help` prints USAGE and exits 0.
- **Test:** add the tool to the describe.each list in sim-tools-unknown-flag-b (status 2, stderr has --bogus, no ERR_PARSE_ARGS), plus a --help case (status 0).
- **Acceptance:** the test fails before the change and passes after; existing tests for the tool stay green; no src/core edits.
