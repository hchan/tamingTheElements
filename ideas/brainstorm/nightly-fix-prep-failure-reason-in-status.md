---
status: idea
added: 2026-11-30
---

# Nightly fix: say WHY the fix worktree could not be prepared

On 2026-11-29 07:54 the nightly fix job ended `red-unfixed ... blocked: could not prepare the fix worktree` and the night stayed NOT PUSHED (origin/main stuck at 30564f3). `nightly:status` and the collect log carry no reason: the `nightly:fix: fix worktree prep failed: <why>` line is not in `~/Library/Logs/dev.tte.nightly-e2e-collect.log` and the status blocker has only the prefix.

Probable cause (unconfirmed): disk was at 99% on 2026-11-28 (`git worktree add` or `pnpm install` failed).

Do: (1) make the status blocker and the collect log keep the prep step's stderr tail (a few lines, redacted); (2) test that a failing prep step puts its reason in `blockers`; (3) run `pnpm nightly:fix --dry-run` by day (it now reaches the fix prompt at 86% disk). Files: tools/ci/nightly-fix-prep.ts, its test.
