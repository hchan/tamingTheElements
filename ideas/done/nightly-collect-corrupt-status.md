---
status: done
added: 2026-12-02
sim: no
size: S
---

# nightly collect: a corrupt status file must not read as "nothing to collect"

## Problem

`readStatus` in `tools/ci/nightly-e2e.ts:68-82` returns `undefined` for a missing file and for an unparseable or invalid one alike (the catch at line 80). `collect` (`tools/ci/nightly-e2e.ts` first lines of `collect`) then prints `nothing to collect (no status)` and returns 0, so a pending PC run recorded in a damaged `nightly-status.json` is dropped silently.

Exit-code consumers: the weekly rest launchd job runs `nightly-e2e.ts collect --tier rest` directly (`tools/ci/nightly-install.ts:34`); the 02:00 job runs `nightly-fix.ts collect-and-fix`, whose `collectWithRetry` (`tools/ci/nightly-fix.ts:102-120`) ignored collect's return value; `nightly-diagnose-slot.ts:141` wraps collect in `void spawnSync`, ignoring the exit. Exit 2 is already usage; 20-22 belong to nightly:diagnose.

## Proposed fix

Missing file: unchanged. Existing but unparseable or invalid: print a stderr line with the path and error, leave the file's bytes alone, return the new `COLLECT_CORRUPT_STATUS` = 5. `collectWithRetry` throws on it so `collect-and-fix` records an early exit and a needs-human fix status instead of carrying on.

## Test

`tests/repo/nightly-e2e-cli.test.ts`: garbage in the status file gives a stderr line naming the path, exit 5 and identical bytes; a missing file still exits 0 with "nothing to collect". Fixtures live under the worktree `.scratch/`.
