---
status: done
added: 2026-11-30
sim: no
size: S
---

# Nightly precheck: worktree-prune test fails inside nightly-wt

The nightly precheck runs `gate:commit` in `~/tamingTheElements/.scratch/nightly-wt`; tests/repo/worktree-prune.test.ts failed 13 tests there (for example "removes a merged clean worktree": expected true to be false; "respects --max") and passes from the main checkout (26/26). It blocked the nightly e2e for 4 nights.

Root cause (measured): `PROTECTED_RE` in tools/dev/worktree-classify.ts contains `nightly-wt` and was matched against the absolute worktree path. The test builds fixtures under `<cwd>/.scratch/wtprune-*`, so inside nightly-wt every fixture path contains `nightly-wt` and was classified protected. Fix: match against the path relative to the repo (`protectPath`), plus regression tests (fixture repo under a dir named nightly-wt is pruned; a worktree whose own path is nightly-wt stays protected).
