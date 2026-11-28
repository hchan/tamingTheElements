---
status: in-progress
added: 2026-11-28
---
# Nightly claude auth follow-ups

- Run the same preflight in redmain-fix.ts before its first round (it uses claudeEnv too, so it gets the env file but no early clear blocker).
- Have the morning report surface the preflight blocker at the top (it is already in the status blockers).
- Add a `pnpm nightly:claude-check` one-shot that runs the preflight under a launchd-like minimal env, so env drift is caught by day.

## Shipped so far
- Item 3 script: `tools/ci/nightly-claude-check.ts` (launchd-like env, runs the real preflight, prints OK/FAIL only). Test: tests/repo/nightly-claude-check.test.ts.
- Still open: `nightly:claude-check` package.json script (shared file); items 1 and 2.
