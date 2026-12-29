---
status: idea
added: 2026-12-28
priority: medium
class: bug
sim: yes
---
# Resting never takes health, slows give back what they took, and a shot fired into a wall still hits a foe there.

## Faults (live rules only; Classic is as before)

- A resting partner healed above its rest cap before the tag lost that health on a later rest tick.
- A third halving slow stored thousandths but took the exact amount, so speed came back half a thousandth short.
- A wide shot fired point-blank left or up left the arena by its top-left corner before its hit test. Seen with Crimson
  Fire, Fire Blast and Stinging Filament. A shot's first step now tests its far corner on that side.

## Looked at and left alone

- Stinging Filament fired east from the left wall: only Hyalia has it, its body is 100 px wide, so the shot starts at -5
  and its first step (12 px, 10.8 in a sandstorm) brings it inside. It does not disappear in a real fight.
- `src/core/sim/systems/arcade/steer.ts` turns a heading without turning the box, but no shipped ability steers
  (`src/core/data/abilities-b-helper.test.ts` pins the list as empty). Turn the box there before any ability does.

## Owed

`SIM_VERSION` bump, goldens and baselines, to be done once together with another rule change.

## Files

`src/core/sim/systems/rest.ts`
`src/core/sim/systems/status.ts`
`src/core/sim/systems/projectile.ts`
`src/core/sim/systems/arcade/rest-slow-wall.test.ts`
`src/core/sim/systems/arcade/team-fights-rules-kit.ts`

## Outcome

Tests: `src/core/sim/systems/arcade/rest-slow-wall.test.ts` and `src/core/sim/systems/arcade/team-fights-rules.test.ts`
(its two tolerances for the rest and slow faults are gone).
