---
status: done
priority: low
added: 2026-12-30
sim: no
size: S
class: bug
---

# A second Freeze or Trap press was swallowed by one already lost to a stun

## Problem
Press while stunned (no line, the press expires), press again free within 10 ticks: the second was not watched, so neither got a line.

## Outcome
A waiting press marked blocked or busy no longer swallows a later free one. Tests: `src/game/scenes/swap-freeze-refusal.dom.test.ts`, `src/game/hud/trap-refusal.test.ts`.
