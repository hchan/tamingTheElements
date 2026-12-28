---
status: idea
added: 2026-12-28
priority: high
size: M
sim: no
class: bug
---

# Nothing leaves the arena, sticks in a wall or lives forever

A stability hunt over the physical limits of the real fight rules: walls, corners, floor and ceiling with small and giant
heroes, pushes and teleports, spawned things that must end, the full entity table, and no broken numbers in the state.

- OPEN slice: fix the four sim bugs below (a sim change: bump SIM_VERSION) and turn each `it.fails` in
  `src/core/sim/arena-limits.test.ts` into `it`.

## Bugs (all in src/core, confirmed by script)

Setup for 1 to 3: seed 1, Arcade, stage = fire (`ArcadeW.stage` 1), the team's gem `used` mask 0b011 (only Giant left), a
gem moved onto the hero.

1. Major. A Giant gem taken next to a wall or the ceiling grows the hero outside the arena (brazgor v curomo, x=0 y=512:
   x=-32 y=448, 192x192), and walking then moves 0 px in all four directions for the whole buff (about 600 ticks) unless a
   dash or a hit moves them. Same at the right wall and the ceiling. Fix: in `src/core/sim/systems/arcade/gems.ts:144`,
   after `growGiant`, clamp `s.x`/`s.y` (and `px`/`py`) into `world.arena` using the new `s.w`/`s.h`.
2. Major. Same hero, second route: grow, `Cmd.swap1`, walk the partner into the bottom right corner, `Cmd.swap1`: brazgor
   returns at x=1792 with 192 px width (right edge 1984, bottom 704) and cannot walk. Cause:
   `src/core/sim/systems/swap.ts:99` compares definition sizes, so a grown benched hero is not clamped. Fix: take the
   incoming size from `s.w[to]`/`s.h[to]` in Arcade (keep `boxOfDef` for `from`, a dead one has size 0).
3. Minor. The same grown hero called as an assistant at a wall stands 64 px past it (partner against the right wall facing
   left, `Cmd.assist`). Cause and fix: `src/core/sim/systems/arcade/assist.ts:135` uses `boxOfDef`; use `s.w`/`s.h`.
4. Minor. With Double Missile (mask 0b101) a shot fired from the left wall (lavax, x=arena.x, y=350) is widened to x=-28,
   counts as outside and is deleted on its first step, cooldown spent. Fix: in `gemOnSpawn`
   (`src/core/sim/systems/arcade/gem-effects.ts:67`) keep x and y at or above the arena's left and top, as
   `fireBlastStep` does.

Not reachable in play: with a full entity table a ring (omni) cast books its cooldown although no shot spawns
(`src/core/sim/systems/projectile.ts:114`). Shots, melee and Supers cost nothing then. Fix: return before the cooldown
when none of the eight spawned. The most live entities seen under omni spam was 56 of 64.

## Looked at and fine

Sweeps of over 1.3 million ticks: no broken or non-integer number, life out of range, negative cooldown, stuck count,
entity that never ends, or non-giant hero outside the arena. A hero who runs into a corner stands there while the
direction stays held; releasing and pressing again breaks the run (FUN-DESIGN 2.29). The pan camera keeps both fighters in
view out to the full arena width.
