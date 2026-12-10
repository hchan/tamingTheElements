---
status: done
priority: medium
added: 2026-12-10
---

# Umbrel sporeBurst procedural slice: already built (twin)

Step A check found the procedural burst already on main: `src/game/fx/spore-specks.ts` (+ test), drawn by `ability-aura-view.ts`, sprite hiding in `projectile-view.ts`, reduced motion falls back to the shipped sprite plus one faint puff (commits 167a911d8, 7a9c4c4b5).
The art-director parked it at round 2 (3.5, flat discs read as vector bubbles) and `SPORE_PROCEDURAL = false` keeps the shipped sprite; rule 13 forbids more rounds of this method. Nothing new built here. Source idea: `ideas/brainstorm/umbrel-sporeburst-procedural.md` (revisit only with a changed method: soft textured atlas, 120-180 px throw).
