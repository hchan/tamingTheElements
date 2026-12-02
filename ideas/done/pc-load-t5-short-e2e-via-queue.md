---
status: done
added: 2026-12-01
sim: no
size: S
blocked-by: pc-load-t4-gate-reserved
---

# 4060 load plan T5: short e2e goes through the job queue

## Problem

`tools/ci/e2e-route-remote.ts` (about lines 299-300) lets short-lane e2e bypass the PC job queue, and it follows the log with a 0.3 s loop (`tools/ci/pc-remote.ts:90-119`). Dedupe, reuse, priority and the reaper therefore never apply to short runs.

## Proposed fix

Short e2e uses the queue by default (opt out with `TTE_E2E_VIA_QUEUE=0`), so dedupe, reuse, priority and the reaper apply. Sort and dedupe the spec args before building the job spec, so the same set of specs always gives the same command. No Mac fallback.

## Test

`viaQueue({}, 'short')` is true; specs `b,a` and `a,b` give the same command.
