---
status: in-progress
priority: medium
sim: no
added: 2026-12-11
---

# Sindarosa Ash Maw painter (view only)

Parent: [signature-slot3-sindarosa](signature-slot3-sindarosa.md). Dedicated painter for the Ash Maw trap, following the Brine Leech and Magma Vent precedents (`src/game/fx/brine-leech-paint.ts`, `src/game/fx/magma-vent-paint.ts`). No src/core change.

- Files: `src/game/fx/ash-maw-paint.ts`, hook in `src/game/fx/trap-paint.ts`, `src/game/fx/ash-maw-paint.test.ts`.
- Gate: `ASH_MAW_ENABLED` and owner `sindarosa` on a `TrapKind.spike`; flag off or other owner keeps the Spike look.
- Poses: cast, idle (smouldering buried jaws), trigger (bite), death, reduced-motion static pose.
- Acceptance: unit tests per phase, gating and reduced motion.
