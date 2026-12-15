---
status: done
added: 2026-12-15
sim: no
size: S
priority: medium
---

# nightly:submit stale-target guard

`pnpm nightly:submit` picked the last PC-gate green (49 commits behind main) while the gate on main was red or pending, and queued a 1.5 h full e2e that cannot prove main and cannot be cancelled by the submitter. When the chosen last-green target is more than `MAX_TARGET_BEHIND_COMMITS` (30, tools/ci/nightly-target.ts) behind main, submit prints `skipped: target X is K behind main; wait for the PC gate on main` and exits 0 without submitting, unless `--allow-stale`. Fresh targets unchanged. Test: tests/repo/nightly-submit-stale-target-guard.test.ts.
