---
status: done
priority: medium
sim: no
added: 2026-12-11
---

# Echo Resonance Chime painter (view only)

Parent: [signature-slot3-echo](../brainstorm/signature-slot3-echo.md). Dedicated painter for the Resonance Chime (Gust kind, owner `echo`, stage 2 = `TrapView.ringIn` / `RenderArcade.trapRing`), following the Rime Urchin, Ash Maw, Brine Leech and Magma Vent precedents. No src/core change; gated on RESONANCE_CHIME_ENABLED.

- Files: `src/game/fx/resonance-chime-paint.ts`, hook in `src/game/fx/trap-paint.ts`, `src/game/fx/resonance-chime-paint.test.ts`.
- Poses: cast, idle, ring1 (stage 2 waiting, ripple closing in), ring2 (second ring, stronger), death, reduced-motion static pose.
- Note: `paintTrap` gained `chime` and `ringIn` params; the one src/core change is a barrel re-export of CHIME_OWNER and RESONANCE_CHIME_ENABLED in `src/core/index.ts` (deep imports are lint-banned). Live slice must pass `RenderArcade.trapRing[slot]` (-1 for stage 1) as `ringIn` and `latched` = the second ring firing (no view field exists for that moment yet), and the Gust's owner hero id.
