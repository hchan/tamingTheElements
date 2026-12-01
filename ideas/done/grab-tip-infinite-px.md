---
status: done
added: 2026-12-01
---

# Grab tip: treat Infinity px as invalid

## Problem

grabTip in src/game/hud/grab-tip.ts accepted `px > 0`, so `grabThrowPx: Infinity` read "throws the foe Infinity px".

## Proposed fix

Require `Number.isFinite(px) && px > 0`; a non-finite distance shows the plain "Grab: beats Guard" line.

## Test

grab-tip.test.ts: Infinity and NaN give 'Grab: beats Guard' (failed before the fix).
