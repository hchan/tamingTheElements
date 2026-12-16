---
status: done
added: 2026-12-16
sim: no
priority: high
---

# Dom, core and lint red sweep (dom-core-suite-red-sweep-1216)

Base main dd9d9ebf6, run in a worktree on 2026-12-16 after about 60 merges that only ran typecheck.

Run (output in the worktree .scratch/):
- `corepack pnpm exec vitest run --project dom`: 190 files passed, 1395 tests passed, 0 failed.
- `corepack pnpm exec vitest run --project core`: 1017 files passed, 9336 tests passed, 5 expected fail, 2 skipped, 0 failed.
- `corepack pnpm lint`: exit 0, no findings.

Failures: none, so nothing to fix and no follow-up ideas. The known tests/repo/e2e-spec-retries.test.ts:29 red (another builder) did not show in the core project run.
