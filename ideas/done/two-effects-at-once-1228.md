---
status: done
added: 2026-12-28
priority: medium
sim: yes
class: bug
---
# Two status effects on one hero at once now add up to what each one says.

## Files
`src/core/sim/systems/status.ts`
`src/core/sim/systems/debuffs.ts`
`src/core/sim/systems/melee.ts`
`src/core/sim/systems/projectile.ts`
`src/core/sim/systems/movement.ts`
`src/core/sim/systems/arcade/dash.ts`
`src/core/sim/systems/arcade/charge.ts`
`src/core/sim/systems/arcade/gem-effects.ts`
`src/core/sim/systems/arcade/super.ts`
`src/core/sim/systems/arcade/trap.ts`
`src/core/sim/systems/arcade/status-pairs.test.ts`
`src/core/sim/systems/arcade/status-bugs.test.ts`
`src/core/sim/systems/arcade/trap-leech.test.ts`

## Outcome
Fixed in SIM_VERSION 191, Arcade only. Tests: `src/core/sim/systems/arcade/status-bugs.test.ts`,
`src/core/sim/systems/arcade/status-pairs.test.ts` and `src/core/sim/systems/arcade/trap-leech.test.ts`.

The faults were found by driving pairs of effects through the real sim. Match counts are from 136 computer-versus-computer
matches (68 of 1v1, 68 of 2v2), before the fix.

- Two armour statuses added to 100 percent or more, so the hero took no damage (31 matches). Stacked armour now stops at 75.
- The first Fade to end cleared the see-through flag while a second one still ran (2 matches). The flag now stays.
- Tide and Tidal slows took half the current speed, so a boost ending under one could stop the hero or walk it backwards.
  A hero slowed to nothing now moves at half its normal speed, and so do its dash, charge and Brine Leech.
- Ice Blast's clamp at zero could leave a permanent speed boost until the next round (1 match). Each slow now gives back
  exactly what it took.
- A Bubble guard absorbed the hit but let the slow, the stun, the rope, the pull and the root through. It now takes them too.
- Venom halved heals but not Steal Health or a draining Super. It now halves those too.
