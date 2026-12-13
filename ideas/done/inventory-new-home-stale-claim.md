---
status: done
added: 2026-12-13
priority: low
---

# Inventory "New home" stale claim

`docs/legacy/INVENTORY.md` said the "New home" paths "do not exist yet", but several exist (`src/game/input/key-map.ts`, `src/core/data/settings.ts`, `src/core/rules/damage.ts`, `src/core/rules/progression.ts`). Reworded: the paths are migration-plan destinations, some now built, and bare paths are relative to `src/core/`. `tests/repo/inventory-new-home-claim.test.ts` fails if the stale phrase returns while a listed `src/...` path exists.
