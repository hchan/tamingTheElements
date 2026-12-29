---
status: idea
added: 2026-12-29
priority: medium
---

# A run stands still against an earth-stage rock

On the earth stage, Fiara's Run Away from the round's start spot moves her from x 640 to x 530 and then she stands at the rock for
the rest of the run, with the Run tile saying "Running" and no trail. Sim cause: `runDirection`
(`src/core/sim/systems/arcade/run-move.ts`) looks at arena edges only, and `rockStop` (`arcade/terrain.ts`) reverts both axes, so the
same direction is picked again every tick. A 400-seed probe at SIM_VERSION 192 (both players idle but for one Run press) had her held
for more than 20 ticks in 96 of 99 earth-stage matches, and in none on the other stages. Brazgor running towards was held in 67 of 99.

Sim change (SIM_VERSION, goldens, balance), so it is its own work package.
