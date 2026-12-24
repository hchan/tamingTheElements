---
status: idea
priority: low
added: 2026-12-24
---

# Check the idle-aura duration against its design note

## Problem
A git grep of src/core, src/game and docs/design found no idle-aura duration constant and no design note naming one. Idle auras are view-only (src/game/fx/idle-aura.ts, wallFade window 24) and loop with the tick, so there is nothing to compare against.

## Proposed fix
Find or write the intended duration (owner note in ideas/done/idle-element-auras.md), then pin it as a named constant. Proposed value: none yet.

## Test
Unit test in src/game/fx/idle-aura-look.test.ts pinning the constant.
