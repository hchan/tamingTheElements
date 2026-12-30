---
status: done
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

## Outcome

Fixed in SIM_VERSION 193 (`src/core/sim/systems/arcade/run-route.ts`, FUN-DESIGN 2.29): a run takes the shortest way round the rocks to
where it was heading and stands only at contact, in the corner or where no way fits the hero. Test:
`src/core/sim/systems/arcade/run-rocks.test.ts` (14 of its cases fail on the 192 source). The same 400-seed probe on 99 earth matches:
Fiara held 96 before, 0 after; Brazgor 67 before, 5 after, and in those 5 no way round is wide enough for him.

Accepted limit: Run Towards can bob 5 to 15 px against a foe that paces beside a rock, as the shorter side changes with the foe (seed 2400,
Brazgor towards Fiara near x 1495, y 228; 4 of 3,156 pacing-foe runs in the independent review). Smoothing it would need new state, so it stays.
