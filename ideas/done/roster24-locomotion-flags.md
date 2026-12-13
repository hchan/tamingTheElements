---
status: done
added: 2026-11-29
---
# Roster24 locomotion flags

`LOCOMOTION` in `src/game/views/locomotion.ts` had only sindarosa, pax, treenoc and vortigal. Added the other roster24 heroes,
judged from the approved cut-in art (`public/assets/img/cutin/<id>.png`) and the rig notes in `ideas/done/roster24-<id>.md`:

| Hero | wings | legs | Evidence |
| --- | --- | --- | --- |
| kindrel | no | yes | fox on four legs (quadruped rig); the flame behind it is scenery |
| brazgor | no | yes | boar, quadruped rig |
| nykra | no | yes | horse, hooves (Hoof Crash) |
| glimmaw | no | yes | turtle walking on four legs |
| abyssor | no | yes | crab-like, walking legs (quadruped landmarks) |
| quarrak | no | yes | tortoise with shell, quadruped rig |
| durrok | no | yes | elephant-like, quadruped rig |
| umbrel | no | yes | mushroom body on four legs |
| hyalia | yes | yes | wyvern: bat wings plus walking legs |
| zephra | yes | yes | winged hoofed beast: feathered wings plus legs |
| ouroth | no | no | limbless serpent (serpent body plan); left without an entry |
| vortigal | yes | no | already present: eagle, flies |

Pinned in `src/game/views/locomotion.test.ts`.
