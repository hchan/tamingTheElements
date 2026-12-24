---
status: done
added: 2026-12-24
sim: yes
size: S
priority: medium
---

# A Cleanse reaches as far as the Mote Swarm's touch

## Problem

The swarm's touch (`strikeFoe`) reaches the minion box inflated by `TRAP_TRIGGER_PX` (24 px), but a Cleanse (`disperseMinions`) hits only a minion box overlapping the caster's own box. A hero in the 24 px ring is stolen from and cannot clear the swarm. Dark (`MINIONS_ENABLED = false`).

## Proposed fix

Touch and Cleanse share one overlap helper and one reach constant; other area hits keep the bare box. Also pin: no steal from an invulnerable foe, the swarm ends when its owner is knocked out in 2v2, an unarmed swarm survives a Cleanse.

## Test

`src/core/sim/systems/arcade/trap-minion-reach.test.ts`.

## Outcome

Done dark (`MINIONS_ENABLED` false; no SIM_VERSION bump, goldens or baselines). The mismatch was real: a swarm up to 23 px clear of a hero's box touched it, and a Cleanse left it. Touch and Cleanse now share `minionBoxOverlaps` and `MINION_TOUCH_REACH_PX` (`trap-minion-area.ts`); attacks and Charge keep the bare box. Tests: `src/core/sim/systems/arcade/trap-minion-reach.test.ts` (edges on four sides and a corner, touch and Cleanse agree at every gap; no steal from an invulnerable foe; in 2v2 a knocked-out owner's swarm ends `doused` on the next trap pass; an unarmed swarm survives a Cleanse). The stale `MINION_HERO_ROWS` note in `version.ts` is corrected.
