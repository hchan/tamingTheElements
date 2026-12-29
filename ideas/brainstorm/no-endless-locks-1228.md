---
status: idea
added: 2026-12-28
priority: medium
sim: yes
---
# The Quake step gem stuns a foe again inside the window where no new stun may start

## Problem

After any stun ends, a plain hit starts no new stun for `STUN_IMMUNE_TICKS` (30 game ticks, SIM_VERSION 98 and
later retunes). Only parry, guard break and Supers are meant to ignore that. The earth gem power Quake step
(`quake()` in `src/core/sim/systems/arcade/gem-earth-air.ts`) calls `applyStun` with no `stunImmune` check, so a
dash that ends within 140 px of the foe stuns it again for 20 ticks, every time the dash is ready.

It is not an endless lock: the foe still gets free ticks between two Quakes and can leave the radius.

Measured with rokcore holding Quake step against pax at the wall, 600 ticks, the same input with and without the
missing check:

- Dash only, foe standing still: stunned for 360 ticks without the check, 189 with it; life lost in one lock 5 % then 0.
- Dash, Super, then both casts, against a foe that keeps dashing: stunned for 373 ticks then 176; longest lock 105
  wall ticks (65 game ticks) then 47 (29).

## Fix

One line: return from `quake()` when `stunImmune(s, foe)`. It changes Arcade play, so it needs a SIM_VERSION bump
and re-recorded goldens. A test that fails without it: a foe whose stun ended 10 ticks ago takes no new stun from a
Quake step, and one whose stun ended `STUN_IMMUNE_TICKS` ago does.

Open question, not part of the fix: Quake step also staggers a foe that is holding guard.

## Files

- `src/core/sim/systems/arcade/gem-earth-air.ts`
- `src/core/sim/systems/arcade/gem-quake-immune.test.ts` (new)
