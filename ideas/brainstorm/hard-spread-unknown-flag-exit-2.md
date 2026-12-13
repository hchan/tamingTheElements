---
status: brainstorm
added: 2026-12-12
priority: medium
---

# hard-spread-unknown-flag-exit-2

Running the tool with an unknown flag (`--bogus`) crashes with an uncaught ERR_PARSE_ARGS_UNKNOWN_OPTION stack and exit 1 because `parseArgs` sits outside the try. Sibling tools (ai-duel-args, stun-lock-cli) print one line and exit 2.

- **Files:** tools/sim/hard-spread.ts, tests/repo/hard-spread.test.ts
- **Goal:** export main and put parseArgs inside its try so an unknown flag returns 2 with a hard-spread: message.
- **Test:** main(['--bogus','x.json']) returns 2; main([]) returns 2; pure-module tests unchanged.
- **Acceptance:** the test fails before the change and passes after; no src/core edits; `--bogus` no longer prints a stack.
