---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Mutation probe 3 of fx helpers (hit-feel, danger-zone, earth-light, element-colors)

Modules no earlier probe covered; sibling tests checked direction only. One sed mutation per run, only
src/game/fx/fx-hud-3-mutation-probes.test.ts run, reverted by `git checkout -- <file>`. 14 mutations: ring reach and width,
recoil envelope, lunge envelope, pop alpha, pop merge and near boundaries, streak width and alpha, danger alpha steps,
dash `<` bound, shaft x sign, shaft period, shaft triangle floor. Lunge (envelope 0.25 to 0.4) and streak alpha were green
against the first draft and got exact cases; all 14 are now red. A lunge 0.25 to 0.3 envelope change is equivalent at the
boundary (t = 0.25 gives 1 either way). No real bugs found.
