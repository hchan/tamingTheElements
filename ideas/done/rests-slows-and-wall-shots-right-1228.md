---
status: done
added: 2026-12-28
priority: medium
class: bug
sim: yes
---
# Resting never takes health, slows give back what they took, a shot fired into a wall still hits a foe there, and an unhurt sudden death is a draw.

## Faults (live rules only; Classic is as before)

- A resting partner healed above its rest cap before the tag lost that health on a later rest tick.
- A third halving slow stored thousandths but took the exact amount, so speed came back half a thousandth short.
- A wide shot fired point-blank left or up left the arena by its top-left corner before its hit test. Seen with Crimson
  Fire, Fire Blast and Stinging Filament. A shot's first step now tests its far corner on that side.
- Time over measured sudden-death life against full max life, though each hero starts on a rounded-down tenth of it, so
  rounding picked the winner (Kindrel 58/588 lost to an unhurt Curomo 71/717). It now measures against the start.
- A Stinging Filament spawned past the left wall and parried on its first step vanished: turned round, its corner was
  still past the wall and it no longer got the far-corner test. A parry now puts it back inside.
- A team's score rounded each hero down, so a team with two scratches could lose to one that lost more. It now rounds
  down once per team.

## Looked at and left alone

- Stinging Filament fired east from the left wall without a parry: only Hyalia has it, its body is 100 px wide, so the
  shot starts at -5 and its first step (12 px, 10.8 in a sandstorm) brings it inside.
- `src/core/sim/systems/arcade/steer.ts` turns a heading without turning the box, but no shipped ability steers
  (`src/core/data/abilities-b-helper.test.ts` pins the list as empty). Turn the box there before any ability does.

## Files

`src/core/sim/systems/rest.ts`
`src/core/sim/systems/status.ts`
`src/core/sim/systems/projectile.ts`
`src/core/sim/systems/arcade/rest-slow-wall.test.ts`
`src/core/sim/systems/arcade/parry-wall.test.ts`
`src/core/sim/systems/arcade/team-fights-rules-kit.ts`
`src/core/sim/systems/arcade/round.ts`
`src/core/sim/systems/arcade/sudden-death-time-over.test.ts`
`src/game/scenes/random-fight.dom.test.ts`
`docs/FUN-DESIGN.md`
`docs/DETERMINISM.md`

## Outcome

Shipped in `SIM_VERSION` 192: all the faults listed above are fixed, for the live rules only (Classic golden hashes are
unchanged). The goldens are re-recorded, and the re-recorded 1v1 and 2v2 baselines are in tests/fixtures/balance, with their
numbers in docs/BALANCE.md.

Three golden replays reach the rest, wall-shot and time-over rules ([sim192-golden-cover-1229](sim192-golden-cover-1229.md)):
`tests/repo/arcade-rules-golden.test.ts` and `tests/repo/replay-fixtures.test.ts`.

Not done: the balance effect of these rules was not measured apart from the rest of `SIM_VERSION` 192, and 3v3 match length
and time-over share were not measured. The cases under "Looked at and left alone" are unchanged.

Tests: `src/core/sim/systems/arcade/rest-slow-wall.test.ts` and `src/core/sim/systems/arcade/team-fights-rules.test.ts`
(its two tolerances for the rest and slow faults are gone). Parried shots at both side walls:
`src/core/sim/systems/arcade/parry-wall.test.ts`. Sudden death and team scores:
`src/core/sim/systems/arcade/sudden-death-time-over.test.ts` and `src/game/scenes/random-fight.dom.test.ts`.
