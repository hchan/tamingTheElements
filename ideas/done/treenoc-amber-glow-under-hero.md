---
status: done
added: 2026-11-28
---

# Treenoc shows an amber glow disc behind it on the Earth floor (check source)

Found by qa-r73-treenoc-earth-intro-ghosted. In the demo screenshot a warm amber glow disc sits behind Treenoc (Rokcore has a red one). Not traced to a layer (candidates: idle-aura-view earth parts, stage-ambient, active-hero marker). If it is a per-hero marker, tone it down on the Earth floor where its amber blends with the brown body.

Next: toggle the layers in a dev run and name the source; then a code-only alpha tweak with a unit test.

Shipped: source is the per-hero idle-aura halo (src/game/fx/idle-aura-view.ts, HALO_COLOR.earth 0xe0b050, alpha 0.9; confirmed by idleAuraHide on/off at the same stepped tick, arenaDemo p1=treenoc). Earth halo alpha scaled by HALO_SCALE.earth = 0.45 via pure haloAlpha(); unit test in idle-aura-view.test.ts. Before/after crops in the WP worktree .scratch/treenoc-glow/. (Rokcore red is a different layer, the foe aura; not touched.)
