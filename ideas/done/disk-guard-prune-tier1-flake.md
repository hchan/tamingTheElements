---
status: done
added: 2026-11-30
---

# disk-guard-prune-tier1 test flake under load

`tests/repo/disk-guard-prune-tier1.test.ts:58` (`expect(existsSync(merged)).toBe(false)`, first case) failed in the full `gate:commit` of two unrelated builder branches (a8a20e26, a62297aa) under load but passes alone (4/4). Find the race or load dependence (thresholds reading the real machine, a timeout, env leaks such as the git env vars, HOME or DISK_GUARD_DRY_RUN), fix the test or script minimally, and prove it with 15 runs under artificial load before and after.

## Findings (2026-11-30)

Load is not the cause: 15 runs of the file under 14 `yes` busy loops at load 30-60 gave 0 failures, and a 40x replay of the first case's script phase gave 0 survivors. The cause is an env leak: the test spread `process.env` into the script, and `DISK_GUARD_DRY_RUN` (set by builder shells; it forces a dry run) makes the first case fail at line 58 exactly (`expected true to be false`) and the other three cases fail too. Fixed by scrubbing the script's knobs (`DISK_GUARD_*`, `T1..T7_GB`, `FLOOR_GB`, `WT_CAP`, `PRUNE_*` and the others) from the inherited env in the test. After: passes with `DISK_GUARD_DRY_RUN=1 WT_CAP=0 DISK_GUARD_STUB_TIERS=1` exported, 0/15 under load. Mutation: without the scrub, `DISK_GUARD_DRY_RUN=1` fails 4/4.

Follow-up: the other `disk-guard-*.test.ts` files that spread `process.env` have the same exposure.

Residual (not root-caused): the committed fix failed the same assertion in 3 consecutive full-suite runs (2 `gate:commit`, 1 `pnpm test`, 04:11-04:21 local) and then passed 7 full-suite runs and 40+ runs of `tests/repo/disk-guard`, also under 14 busy loops at load 77. A captured failing rerun showed the script reaches tier 1, prints nothing and removes nothing, so `busy`, `idle` or `clean` skipped the merged worktree (a grep self-match put `<WT>/[^` into BUSY, harmless). The assertion now prints the script output so the next occurrence names its cause. Suspects: a `ps`/`lsof` hit on the fixture path or a timing edge in `idle`.
