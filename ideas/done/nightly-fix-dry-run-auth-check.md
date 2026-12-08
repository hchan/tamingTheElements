---
status: done
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# nightly:fix --dry-run also checks claude auth

The Nov 28 nightly:fix claude call exited 1 (auth), and the dry run (`pnpm nightly:fix --dry-run`) passes worktree prep but never exercises the claude call, so the blocker only shows at 02:00.
Task: make the dry run run a cheap `claude` auth probe (no tokens spent beyond a trivial call, or a login-state check) and print `auth: ok|FAILED (re-authenticate claude)`; add a test with an injected probe that fails without the change.
Files: tools/ci/nightly-fix-attempt.ts or nightly-fix-loop.ts (check size, 500-line rule), tests/repo/nightly-fix*.test.ts. Acceptance: dry run prints the auth line; tests green.

Progress (2026-11-29): done. prepNight (tools/ci/nightly-fix-prep.ts) runs the real PREFLIGHT_ARGS probe in the dry run and prints `auth: ok` or `auth: FAILED (re-authenticate claude)`; tests in tests/repo/nightly-fix-command-a.test.ts.
