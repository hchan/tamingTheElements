---
status: done
added: 2026-12-28
priority: medium
sim: yes
class: bug
---
# The Quake step gem starts no new stun inside the stun-immune window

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

## Outcome

Fixed under SIM_VERSION 191: `quake()` returns when `stunImmune(s, foe)`, so a Quake step starts no stun inside the window
and staggers again once it has passed. Tested in `src/core/sim/systems/arcade/gem-quake-immune.test.ts`; the combo stun cap
under mashed casts is tested in `src/core/sim/systems/arcade/no-endless-lock.test.ts`.

Not changed: Quake step still staggers a foe that is holding guard.

## Files

- `src/core/sim/systems/arcade/gem-earth-air.ts`
- `src/core/sim/systems/arcade/gem-quake-immune.test.ts`
- `src/core/sim/systems/arcade/no-endless-lock.test.ts`
