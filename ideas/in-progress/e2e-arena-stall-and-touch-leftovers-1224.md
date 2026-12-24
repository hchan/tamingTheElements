---
status: in-progress
class: tooling
added: 2026-12-24
priority: medium
sim: no
---

# e2e: retried arena tests (30-60 s stalls) and leftover touch tests

## Problem

The full PC browser run on dcda32b02 (175 tests, 14m18s, 3 workers) passed, but three tests failed once and passed on retry: arcade-local "touch buttons sit over the P1 boxes only" (60 s timeout), arcade Rematch click (30 s `locator.click` timeout, stuck at "performing click action") and tutorial.spec.ts:88 (60 s timeout). Touch-only tests should be gone since 2026-11-19 (no phone or touch support).

## Plan

1. Remove touch-only browser tests, keeping any non-touch coverage.
2. Find out from the collected evidence what the page does during the stalls; fix only a proven cause.

## Findings (measured 2026-12-24)

Probe: a temporary spec (not committed), 3 copies in parallel on the PC, SwiftShader, 640x360, PC load1 7 to 26. It timed long tasks, frame gaps and a CDP CPU profile per step.

- The guess "main thread blocked" is confirmed for Rematch and arena load.
- Rematch click: one long task of 5.4 / 9.2 / 9.9 s. In the profiled copy 9.85 of 9.9 s was `loseContext`, from the throwaway WebGL support probe in `src/game/boot/webgl-check.ts`, which ran on every match start.
- Fight! to arena ready: 26.9 / 31.1 / 31.9 s wall, 20.6 to 24.7 s of it long tasks. Half or more of that was Phaser texture upload (`_processTexture`). Not changed.
- Idle picker (no arena yet): a 6.5 to 7.4 s frame gap with no long task over 0.2 s. So a frame stall is not always a blocked main thread; cause not identified.
