---
status: done
added: 2026-11-12
sim: yes (data/balance values, baseline re-record) | size: medium | blocked-by: one-game merge (project-one-game-menu)
---

# Classic spread: Sindarosa 100% vs Ishimi 0%

From docs/ABILITY-AUDIT.md finding 5. Classic tournament (deterministic, same at 2 and 6 seeds): Sindarosa 22 of 22, Ishimi 0 of 22, Treenoc and Echo 18%. Sindarosa Fire Blast is 66.7 DPS with a 40-damage heavy hit; Ishimi's Slime Blast is 6.7 DPS. Legacy values: change only with the one-game merge (project-one-game-menu) and a recorded balance baseline with a stated reason. See balance-outliers.

## Progress (2026-11-29, measurement, read-only)

`pnpm sim:match --tournament --json` on main 0bae8df37 (12 races, 2 seeds per pairing, 132 matches, 22 games each): sindarosa 22/22 (1.000), rokcore 18 (0.818), wispera 18 (0.818), cyclonius 17 (0.773), curomo 12 (0.545), lavax/morblass/pax 10 (0.455), fiara 7 (0.318), echo 4 (0.182), treenoc 4 (0.182), ishimi 0 (0). The gap is unchanged from the audit. Fixing it means editing sim data and re-recording the balance baseline, so it is held while the nightly push is blocked (and blocked-by the one-game merge). No files outside this note changed.
