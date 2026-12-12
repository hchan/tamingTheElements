---
status: done
priority: medium
sim: no
added: 2026-12-11
---

# Cyclonius Dust Devil painter (view only)

Parent: [signature-slot3-cyclonius](../brainstorm/signature-slot3-cyclonius.md). Dedicated painter for the Dust Devil (Gust kind, owner `cyclonius`), following the Resonance Chime, Rime Urchin, Ash Maw, Brine Leech and Magma Vent precedents. No sim change; gated on DUST_DEVIL_ENABLED (off).

- Files: `src/game/fx/dust-devil-paint.ts`, hook in `src/game/fx/trap-paint.ts`, `src/game/fx/dust-devil-paint.test.ts`, barrel re-export in `src/core/index.ts`.
- Poses: cast, idle (low spinning dust), trigger (vortex rises and lifts), death, reduced-motion static pose. Cyclonius has no face or hands: a grim dust/wind vortex only.
- Note: `paintTrap` gained a trailing `devil` param (after `chime`, `ringIn`); the one src/core change is a barrel re-export of DEVIL_OWNER and DUST_DEVIL_ENABLED. Live slice must pass the Gust's owner hero id and `latched` = a shove firing (every DEVIL_SHOVE_TICKS; no view field exists for that moment yet), and the chime flag stays a separate param.
