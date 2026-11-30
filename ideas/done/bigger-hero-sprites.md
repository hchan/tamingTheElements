---
status: done
added: 2026-11-13
sim: no (view only, hero-scale.ts) | size: small | blocked-by: none
---

# Giant heroes (in progress)

Owner feedback: heroes were about 60 px in a 1750 px arena and got lost. Fighting games keep fighters at about a third of the screen height.

Done (view only, sim coordinates unchanged):
- Arcade heroes drawn at 2x about the feet centre (`src/game/views/hero-scale.ts`, `arcadeHeroScale`; giants capped near 200 px).
- Soft elliptical ground shadow per hero (`CharacterView.placeShadow`).
- FX that hug the body (status marks, auras, embers, aim ring, dash afterimage) use `visualBox`.
- Hit flash, hit-stop, camera shake and breathing already existed (event-fx, motion, pose-layer) and honour reduced motion.

Open: Classic keeps its 1.4x; hit-spark anchors in defence-view still use the sim box; tune shadow strength.

Status: Arcade 2x scale and shadows shipped (hero-scale.ts); open: Classic 1.4x, hit-spark anchors, shadow tuning (triaged 2026-11-27)

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

Progress (2026-11-28, ideas hygiene): 91b1d63db shipped Arcade 2x scale and shadow. Remains: Classic 1.4x, hit-spark anchors, shadow tuning.

Progress (2026-11-29): hit-spark/ring anchors in defence-view now use the drawn body (bodyAnchor in hero-scale.ts, tested). Remains: Classic 1.4x, shadow tuning.

Done (2026-11-29, closed): Arcade 2x scale, ground shadow (foe tint, ghost alpha, depth pose) and body-anchored sparks all shipped. The two leftovers are closed by decision, no code change: Classic keeps its deliberate 1.4x (CLASSIC_SPRITE_SCALE, legacy-parity look, not the player-facing game) and the shadow strengths (0.55 own, 0.95 foe, 0.25 ghost) are already tuned for mirror readability. Reopen as a new idea with a screenshot if either should change.
