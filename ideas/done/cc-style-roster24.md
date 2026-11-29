---
status: done
added: 2026-11-29
---

# CC stun-pose styles for the roster24 heroes

Renderer only, no `src/core`. `CC_STYLE` in `src/game/views/cc-pose.ts` now has rows for the 12 roster24 sprites.

- Heavy (amp 0.6-0.75, period 1.2-1.4): brazgor, quarrak, abyssor (hitbox 160-170, 140-150 hp), durrok (boar), ouroth (coiled wyrm). Short, slow sway.
- Light (amp 1.1-1.3, period 0.75-0.9): kindrel, nykra, glimmaw, umbrel, hyalia (extra 1.3), zephra, vortigal. Wide, quick sway.
- Basis: hitbox (`size.ts`), hp and speed (`characters.ts`) and the baked body plans in the roster24 idea docs. Family still comes from `locomotion.ts` flags already on main (only vortigal is winged there); locomotion.ts untouched.
- Tests: `src/game/views/cc-pose.test.ts` ("roster24 stun styles").
