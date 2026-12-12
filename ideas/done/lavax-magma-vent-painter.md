---
status: done
priority: medium
sim: no
added: 2026-12-11
---

# Lavax Magma Vent painter (view only)

Parent: [signature-slot3-lavax](../brainstorm/signature-slot3-lavax.md). Dedicated painter for the lava-crack trap, following the Brine Leech precedent (`src/game/fx/brine-leech-paint.ts`). No src/core change.

- Files: `src/game/fx/magma-vent-paint.ts`, hook in `src/game/fx/trap-paint.ts`, `src/game/fx/magma-vent-paint.test.ts`.
- Gate: `LAVA_CRACK_ENABLED` and owner `lavax` on a `TrapKind.fireBomb`; flag off or other owner keeps the Fire Bomb look.
- Poses: cast, idle, trigger, pool, death, reduced-motion static pose.
- Acceptance: unit tests per phase, gating and reduced motion.

Follow-up for the live slice (src/core view): `trapLatched` is set only for the Brine Leech Puddle, so a Lavax pool (fireBomb, armAt < 0) and the eruption moment need a view flag; `paintTrap` already reads `latched` as the pool stage.
