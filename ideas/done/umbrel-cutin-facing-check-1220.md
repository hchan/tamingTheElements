---
status: done
added: 2026-12-20
sim: no
size: small
priority: medium
class: bug
---

# Umbrel cut-in facing vs the new arena facing

Follow-up from `umbrel-faces-wrong-way-arena-1220` (owner report 2026-12-20): the arena art strips were mirrored and `native-facing.ts` now says `umbrel: 'west'`. `CUTIN_NATIVE_FACING.umbrel` (src/game/fx/cutin-gate.ts) is still 1 (right), judged by eye on 2026-12-14, so the super cut-in composite may now disagree with the arena.

Goal: screenshot the Umbrel super cut-in (play-local skill, headless) and compare it with the arena facing; flip `CUTIN_NATIVE_FACING.umbrel` only if the cut-in reads wrong, with a test that fails on the old value. If it reads fine, record that in Outcome and move to done.

Files: `src/game/fx/cutin-gate.ts` and its test.

## Outcome

Checked 2026-12-20 with headless screenshots (Umbrel as left and right caster vs Treenoc): the cut-in reads right-facing and mirrors correctly, so `CUTIN_NATIVE_FACING.umbrel` stays 1. No code change.

The current facing stays pinned by `src/game/fx/cutin-gate.test.ts` ("umbrel composite looks right (claws forward, tentacles trailing): flipped when cast from the right, so it faces the foe").
