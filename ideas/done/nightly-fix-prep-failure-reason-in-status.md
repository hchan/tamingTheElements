---
status: done
added: 2026-11-30
---

# Nightly fix: say WHY the fix worktree could not be prepared

On 2026-11-29 07:54 the nightly fix job ended `red-unfixed ... blocked: could not prepare the fix worktree` and the night stayed NOT PUSHED (origin/main stuck at 30564f3). `nightly:status` and the collect log carry no reason: the `nightly:fix: fix worktree prep failed: <why>` line is not in `~/Library/Logs/dev.tte.nightly-e2e-collect.log` and the status blocker has only the prefix.

Probable cause (unconfirmed): disk was at 99% on 2026-11-28 (`git worktree add` or `pnpm install` failed).

Do: (1) make the status blocker and the collect log keep the prep step's stderr tail (a few lines, redacted); (2) test that a failing prep step puts its reason in `blockers`; (3) run `pnpm nightly:fix --dry-run` by day (it now reaches the fix prompt at 86% disk). Files: tools/ci/nightly-fix-prep.ts, its test.

## Progress

2026-11-29: already on main, no new code. a0434f962 keeps the failing prep step, its exit or timeout and up to 2000 chars of redacted output in the status blocker, and tools/ci/nightly-fix-prep.ts (line ~166) writes `nightly:fix: fix worktree prep failed: <why>` to the log. Tests: tests/repo/nightly-fix-prep.test.ts (3f7cdec6c, 1948a6fdb, a0434f962). The 2026-11-29 07:54 run predates these commits. Remaining owed step (3), a daytime `pnpm nightly:fix --dry-run`, is an operator check, not a code change. See ideas/done/nightly-fix-prep-worktree-reason.md.
