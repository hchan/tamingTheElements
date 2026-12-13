---
status: brainstorm
added: 2026-12-12
priority: medium
---

# fun-noise-unknown-flag-exit-2

Running the tool with an unknown flag (`--bogus`) crashes with an uncaught ERR_PARSE_ARGS_UNKNOWN_OPTION stack and exit 1 because `parseArgs` sits outside the try. Sibling tools (ai-duel-args, stun-lock-cli) print one line and exit 2.

- **Files:** tools/ci/fun-noise.ts, tests/repo/fun-noise-cli.test.ts (new)
- **Goal:** move parseArgs into the existing try so an unknown flag or missing value prints a usage line and exits 2.
- **Test:** spawnSync as tests/repo/stun-lock-cli.test.ts does: --bogus gives exit 2, stderr names --bogus, no TypeError.
- **Acceptance:** the test fails before the change and passes after; no src/core edits; `--bogus` no longer prints a stack.
