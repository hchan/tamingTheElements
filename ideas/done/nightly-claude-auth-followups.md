---
status: done
added: 2026-11-28
---
# Nightly claude auth follow-ups

- Run the same preflight in redmain-fix.ts before its first round (it uses claudeEnv too, so it gets the env file but no early clear blocker).
- Have the morning report surface the preflight blocker at the top (it is already in the status blockers).
- Add a `pnpm nightly:claude-check` one-shot that runs the preflight under a launchd-like minimal env, so env drift is caught by day.

## Progress
- Item 3 script: `tools/ci/nightly-claude-check.ts` (launchd-like env, runs the real preflight, prints OK/FAIL only). Test: tests/repo/nightly-claude-check.test.ts.
- 2026-11-28: the `nightly:claude-check` package.json script was already wired; a test now pins it.
- 2026-11-28: item 1: redmain-fix.ts runs the claude preflight before the first round (state stopped, exit 11, no worktree or spend). Test in tests/repo/redmain-fix.test.ts.
- 2026-11-28: item 2: the morning report adds a `PREFLIGHT BLOCKER:` line right under the headline. Test in tests/repo/nightly-fix-pure.test.ts.

Shipped: 2026-11-28, branch nightly-claude-auth-2.
