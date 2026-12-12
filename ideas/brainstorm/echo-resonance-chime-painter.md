---
status: in-progress
priority: medium
sim: no
added: 2026-12-11
---

# Echo Resonance Chime painter (view only)

Parent: [signature-slot3-echo](signature-slot3-echo.md). Dedicated painter for the Resonance Chime (Gust kind, owner `echo`, stage 2 = `TrapView.ringIn` / `RenderArcade.trapRing`), following the Rime Urchin, Ash Maw, Brine Leech and Magma Vent precedents. No src/core change; gated on RESONANCE_CHIME_ENABLED.

- Files: `src/game/fx/resonance-chime-paint.ts`, hook in `src/game/fx/trap-paint.ts`, `src/game/fx/resonance-chime-paint.test.ts`.
- Poses: cast, idle, ring1 (stage 2 waiting, ripple closing in), ring2 (second ring, stronger), death, reduced-motion static pose.
