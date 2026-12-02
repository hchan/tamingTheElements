---
status: done
added: 2026-12-01
---

# Fix tests/repo reds on main 1201

## Problem

Builders reported tests/repo failures on main (checked on a fresh main-based worktree, base 3e9331e16).

## Proposed fix

| test | red on main | cause | fix |
| --- | --- | --- | --- |
| tools-ci-headers | yes | tools/ci/pc-probe-queue.ts had no comment in its first 3 lines | added a header comment |
| ideas-links | yes | ideas/done/e2e-on-the-job-server.md linked ../in-progress/e2e-queue-default-flip.md, which is in brainstorm/ | link points to ../brainstorm/ |
| arcade-playfield-hud | yes | BAR_Y, ACTION_BAR_HEIGHT, LOGICAL_HEIGHT moved to hud/action-bar-layout.ts in the action-bar split | test reads them from action-bar-layout.ts |
| pc-runs-unseen | yes under load (240 s timeout) | showCoord ran git status in every real linked worktree (unfinished builders block), about 47 s per call at load 19, twice per test | showCoord takes an optional unfinished-builders function; the test passes a stub (289 ms) |
| pool-check-blocked-by-deps | not confirmed | same slow pool:check --next path | passes after pool-check-next-slow |
| test-file-size (tests/repo/pool-check.test.ts) | no on current main | file is 497 lines after the pool-check-next-slow merge (limit 500) | none needed; no split, limit untouched |

## Test

The existing tests above; `vitest run tests/repo` once.
