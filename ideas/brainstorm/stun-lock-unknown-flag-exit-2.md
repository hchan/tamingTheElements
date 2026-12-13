---
status: brainstorm
added: 2026-12-12
priority: low
---

# stun-lock-unknown-flag-exit-2

Running the tool with an unknown flag (`--bogus`) crashes with an uncaught ERR_PARSE_ARGS_UNKNOWN_OPTION stack and exit 1 because `parseArgs` sits outside the try. Sibling tools (ai-duel-args, stun-lock-cli) print one line and exit 2.

- **Files:** tools/sim/stun-lock.ts, tests/repo/stun-lock-cli.test.ts
- **Goal:** wrap parseArgs in the CLI block (about line 103) so an unknown flag exits 2.
- **Test:** add a --bogus case (status 2, stderr names the flag) next to the existing --ai-level 6 case.
- **Acceptance:** the test fails before the change and passes after; no src/core edits; `--bogus` no longer prints a stack.
