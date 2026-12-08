---
status: done
added: 2026-11-30
---

# Make the other disk-guard tests hermetic against inherited env

`tests/repo/disk-guard-prune-tier1.test.ts` was fixed (see ideas/done/disk-guard-prune-tier1-flake.md): a shell that exports `DISK_GUARD_DRY_RUN` (or `WT_CAP`, `FLOOR_GB`, `PRUNE_*`, ...) made every case fail. These files spread `process.env` into the script the same way and have the same exposure: disk-guard-keeps-fix-worktrees, -finished-agents, -90pct, -real-prune, -reflog-idle, -log, -tier7, -tier6, -tick-tiers (dry-run-env sets the variable on purpose). Share one `hermetic(env)` helper (for example in tests/repo/helpers) and use it in each; add a guard test that fails when one of them spreads `process.env` unscrubbed. Prove with `DISK_GUARD_DRY_RUN=1 pnpm exec vitest run tests/repo/disk-guard` before and after.
