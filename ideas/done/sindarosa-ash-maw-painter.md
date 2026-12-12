---
status: done
priority: medium
sim: no
added: 2026-12-11
---

# Sindarosa Ash Maw painter (view only)

Parent: [signature-slot3-sindarosa](../brainstorm/signature-slot3-sindarosa.md). Dedicated painter for the Ash Maw trap, following the Brine Leech and Magma Vent precedents (`src/game/fx/brine-leech-paint.ts`, `src/game/fx/magma-vent-paint.ts`). No src/core change.

- Files: `src/game/fx/ash-maw-paint.ts`, hook in `src/game/fx/trap-paint.ts`, `src/game/fx/ash-maw-paint.test.ts`.
- Gate: `ASH_MAW_ENABLED` and owner `sindarosa` on a `TrapKind.spike`; flag off or other owner keeps the Spike look.
- Poses: cast, idle (smouldering buried jaws), trigger (bite), death, reduced-motion static pose.
- Acceptance: unit tests per phase, gating and reduced motion.

Follow-up for the live slice (src/core view): the bite pose needs a view flag passed as `latched` for a Sindarosa spike that has just triggered (the trap may vanish at once, so a short hold of the bite may be needed).
