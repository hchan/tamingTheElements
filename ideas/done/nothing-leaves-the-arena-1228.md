---
status: done
added: 2026-12-28
priority: high
size: M
sim: yes
class: bug
---


# Giant heroes, tags and shots stay inside the arena, and nothing carries on after a fighter leaves play

## Outcome

SIM_VERSION 190, Arcade only. Fixed, each with a test seen failing on the old code:

- Bugs 1 to 4 below: `src/core/sim/arena-limits.test.ts` (its four `it.fails` cases are now `it`).
- A partner tagged in for a grown hero (tagged or knocked out) stands on its centre, old knockback does not wait on the
  bench, and a knocked-out Arcade caster's Hurricane ends (tagged-out and Classic casters keep theirs):
  `src/core/sim/arena-limits.test.ts`.
- While a called weather shows, the sky's own rain and wind do nothing:
  `src/core/sim/systems/arcade/weather-effect.test.ts`, `src/core/sim/systems/arcade/weather-wind.test.ts`.

- A ring attack that finds the entity table full (not reachable in play) no longer costs its cooldown:
  `src/core/sim/arena-limits.test.ts`.

Balance baselines were not re-recorded; team fights change (old knockback at tag-in
was common), 1v1 is almost untouched by the arena fixes (2 of 192 matches differ in the review); the sky-under-called-weather fix does change ordinary 1v1 and team fights.

A stability hunt over the physical limits of the real fight rules: walls, corners, floor and ceiling with small and giant
heroes, pushes and teleports, spawned things that must end, the full entity table, and no broken numbers in the state.

## Bugs as found (all in src/core, confirmed by script; 1 to 4 are fixed, line numbers are the old ones)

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

## Files

- `src/core/sim/systems/arcade/ambient-weather-step.ts`
- `src/core/sim/systems/arcade/assist.ts`
- `src/core/sim/systems/arcade/gem-effects.ts`
- `src/core/sim/systems/arcade/gems.ts`
- `src/core/sim/systems/arcade/over-time.ts`
- `src/core/sim/systems/arcade/weather-effect.test.ts`
- `src/core/sim/systems/arcade/weather-wind.test.ts`
- `src/core/sim/systems/melee.ts`
- `src/core/sim/systems/projectile.ts`
- `src/core/sim/systems/swap.ts`
- `src/core/sim/arena-limits.test.ts`
- `src/core/version.ts`
- `src/core/agents/scripted-ai/arcade-tags.test.ts`
- `tests/repo/docs-claims-batch-12-1218.test.ts`
- `tests/repo/fun-metrics.test.ts`
- `tests/repo/tools-sim-fun-report-audit-1218x.test.ts`
- `docs/ARCHITECTURE.md`
- `docs/DETERMINISM.md`
- `docs/design/archon-magic.md`
- `docs/design/delayed-hyper.md`
- `ideas/done/nothing-leaves-the-arena-1228.md`
- `tests/fixtures/replays/arcade-1v1.replay.json`
- `tests/fixtures/replays/arcade-assist.replay.json`
- `tests/fixtures/replays/arcade-cc.replay.json`
- `tests/fixtures/replays/arcade-elemental.replay.json`
- `tests/fixtures/replays/arcade-magic.replay.json`
- `tests/fixtures/replays/arcade-moves.replay.json`
- `tests/fixtures/replays/arcade-ot.replay.json`
- `tests/fixtures/replays/arcade-roster24-b1.replay.json`
- `tests/fixtures/replays/arcade-roster24-b2.replay.json`
- `tests/fixtures/replays/arcade-roster24-b3.replay.json`
- `tests/fixtures/replays/arcade-run.replay.json`
- `tests/fixtures/replays/arcade-tag.replay.json`
- `tests/fixtures/replays/arcade-tag3.replay.json`
- `tests/fixtures/replays/arcade-traps.replay.json`
- `tests/fixtures/replays/arcade-weather.replay.json`
- `tests/fixtures/replays/random-2v2-ch3.replay.json`
- `tests/fixtures/replays/random-vs-random.replay.json`
