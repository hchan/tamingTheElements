---
status: idea
added: 2026-12-12
priority: medium
sim: no
size: S
---

# Fiara Ember Moth follow-ups (after the go-live branch merges)

From the go-live builder (branch db9ae906c, SIM_VERSION 156, 2026-12-11):

1. The fluttering bomb still draws with the plain Fire Bomb painter. Hook `paintEmberMoth` into `src/game/fx/trap-paint.ts` keyed on the new `trapOwner` view field (shared file: one builder).
2. A real-game screenshot of the moving bomb is owed (PC e2e only).
3. Watch Fiara's 2v2 win rate: a 64-seed run past +5 pp means a retune (damage 20 to 16, or cooldown 500 to 600).

Parent: [signature-slot3-fiara](signature-slot3-fiara.md).
