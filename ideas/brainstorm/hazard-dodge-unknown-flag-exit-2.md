---
status: brainstorm
added: 2026-12-12
priority: low
---

# hazard-dodge-unknown-flag-exit-2

Running the tool with an unknown flag (`--bogus`) crashes with an uncaught ERR_PARSE_ARGS_UNKNOWN_OPTION stack and exit 1 because `parseArgs` sits outside the try. Sibling tools (ai-duel-args, stun-lock-cli) print one line and exit 2.

- **Files:** tools/sim/hazard-dodge-probe.ts, tests/repo/hazard-dodge-probe-args.test.ts
- **Goal:** move parseArgs (about line 80) inside the existing try so an unknown flag prints the Usage line and exits 2.
- **Test:** spawn case --bogus gives status 2 and stderr contains Usage:; the --seeds tests unchanged.
- **Acceptance:** the test fails before the change and passes after; no src/core edits; `--bogus` no longer prints a stack.
