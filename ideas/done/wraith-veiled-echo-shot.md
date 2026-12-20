---
status: done
priority: medium
added: 2026-11-30
---

# Wraith veiled Echo: real-game screenshot run

Work package for the owed screenshot in [wraith-shimmer-screenshot](wraith-shimmer-screenshot.md) (not edited here). Run `tests/e2e/status-fx.spec.ts -g "veiled Echo"` through the router, read `echo-veiled-a`, `echo-veiled-b`, `echo-unveiled`, and record whether the veil reads clearly.

## Run 2026-11-30 (wraith-veiled-echo-shot): not verified

`corepack pnpm e2e -- tests/e2e/status-fx.spec.ts -g "veiled Echo"` queued behind other short jobs for 2700 s, then `PC busy: lock wait timed out`, job end rc=95. No results.json and no screenshots, so whether the veil reads clearly is still unknown.
`e2e ran on: PC (job 20261130-105838-short-0d560a, short lane) -> exit 0` (the router wrapper printed exit 0 but the job itself was rc=95 with "no results.json"). No Mac fallback by rule. Rerun when `pnpm pc:probe` shows the short lane idle (it showed load 34.7, all lanes busy). Idea stays in brainstorm.

- Done: rerun succeeded, see the third attempt below (verified).

## Run 2026-12-01 (main): not verified

Worktree on main 3dd72ab. `SHOT_DIR=.scratch/shots corepack pnpm e2e -- tests/e2e/status-fx.spec.ts -g "veiled Echo"` was routed to the full lane (job 20261201-203413-full-115409, snapshot db6a026), ran 1203 s, then `PC busy: load 18`, job end rc=95; result fetch failed (ssh 255), no results.json, no screenshots. Router exit 3.
`e2e ran on: PC (job 20261201-203413-full-115409, full lane) -> exit 3`. No Mac fallback by rule, no rerun. Verdict on `echo-veiled-a`, `echo-veiled-b`, `echo-unveiled`: none, shots do not exist. Idea stays in brainstorm.

- Done: rerun succeeded in the third attempt below.

## Run 2026-12-01 (wraith-veiled-echo-shot, third attempt): verified

`SHOT_DIR=.scratch/shots corepack pnpm e2e -- tests/e2e/status-fx.spec.ts -g "veiled Echo"`: 1 passed (job raw-20261202-004235-short-14a93b, short lane).
`e2e ran on: PC (queue job raw-20261202-004235-short-14a93b, short lane) -> exit 0`. Shots: `.scratch/shots/echo-veiled-a.png`, `echo-veiled-b.png`, `echo-unveiled.png` (1280x720, Echo vs Rokcore).
Verdict: the veil reads, but subtly. In `echo-veiled-a` the tornado is soft and slightly washed out, a faint ring and sparkle around the body, the FADE 1s chip is in the HUD. In `echo-veiled-b` (a later frame) the ring is gone and the body is a little brighter, so the shimmer visibly pulses between frames. In `echo-unveiled` a clear pale shell ring with sparkles surrounds the tornado (the end-of-veil flash), clearly stronger than either veiled frame. Not mistaken for a hit flash. Possible polish (not needed): a bit more contrast on the veiled state against the dark background.

## Outcome
Verified: `tests/e2e/status-fx.spec.ts -g "veiled Echo"` passed on the PC (job raw-20261202-004235-short-14a93b); shots echo-veiled-a, echo-veiled-b, echo-unveiled viewed, the veil reads (subtly). Related commit 09f1067af.
