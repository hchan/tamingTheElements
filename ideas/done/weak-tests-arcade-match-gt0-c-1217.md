---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# Pin weak arcade match assertions (chime, gnarl, leech, tusks, trap-flag-matrix, bench-heal)

Replaced `> 0` / `>= 0` on seeded matches with exact values (each measured twice, identical): chime `moved` 88; gnarl `kites` 60 (lock match 40);
leech and tusks `plants` 1, `firstPlant` 0; bench-heal `casts` 1; trap-flag-matrix (b) plants 1, firstPlant 0, live 1, near-control plants 1,
and (c) cooldown-cleared plants per hero in `FREE_PLANTS` (chime 51, devil 1, flutter 33, leech 1, slime 1, tusks 67), live 1.
Mutations (reverted): chime escape distance +40 fails; leech attach range /3 fails; gnarl home x4 fails (both files); bench-heal dropping the
pool-ready check fails. No quick mutation found that fails only the new pin for tusks or the trap-flag-matrix (candidates for later).
