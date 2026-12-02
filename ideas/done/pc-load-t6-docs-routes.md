---
status: done
added: 2026-12-01
sim: no
size: S
blocked-by: pc-load-t1-builders-no-pc, pc-load-t2-single-poll, pc-load-t3-ctl-dedupe, pc-load-t4-gate-reserved, pc-load-t5-short-e2e-via-queue
---

# 4060 load plan T6: docs and routes match the new PC load rules

## Problem

After T1-T5 the docs still describe the old placement. `CLAUDE.md` (line about 12) still names `gate:fast` as the per-merge check, and `check:builder` is not pinned in the routes data.

## Proposed fix

Update `docs/TESTING.md`, `docs/OPTIMISTIC-CI.md`, `.claude/rules/gpu-pc.md`, `.claude/rules/coordinator-loop.md` and `CLAUDE.md`. Document builder placement, the dedupe key, the reaper settings (reuse 12 h, stale queue 3 h) and the reserved gate path. In `tools/ci/offload-routes.json` pin `check:builder` to "PC for risk rows only".

## Test

`tests/repo/offload-routes.test.ts` asserts the `check:builder` route reads "PC for risk rows only"; the REPO-MAP test stays green.
