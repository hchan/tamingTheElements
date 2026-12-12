---
status: idea
priority: medium
sim: no
added: 2026-12-11
---

# Morblass Rime Urchin painter (view only)

Parent: [signature-slot3-morblass](signature-slot3-morblass.md). Dedicated painter for the Rime Urchin trap, following the Ash Maw, Brine Leech and Magma Vent precedents (`src/game/fx/ash-maw-paint.ts`). No src/core change.

- Files: `src/game/fx/rime-urchin-paint.ts`, hook in `src/game/fx/trap-paint.ts`, `src/game/fx/rime-urchin-paint.test.ts`.
- Gate: `RIME_URCHIN_ENABLED` and owner `morblass` (`URCHIN_OWNER`) on a `TrapKind.spike`; flag off or other owner (including sindarosa's maw) keeps the current look.
- Poses: cast, idle (frosted urchin half-buried), trigger (ice spines burst), death (fire melts it), reduced-motion static pose.
- Acceptance: unit tests per phase, gating and reduced motion.
