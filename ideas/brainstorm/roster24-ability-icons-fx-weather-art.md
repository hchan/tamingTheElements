---
status: idea
added: 2026-11-16
sim: no
size: big
blocked-by: final roster24 hero art; shared asset manifest
priority: medium
---

# Ability icons, effect sprites, weather and terrain art for the 12 roster24 heroes

Goal: new artwork for each roster24 hero: ability icons for the action bar, effect sprites (projectiles, hit marks, status), and any weather and terrain pieces their kits need. Decide GPU generation versus procedural Phaser particles per asset.

Why: roster24 art was scrapped and is being redone ([roster24-art-redo](../done/roster24-art-redo.md)); kits are not playable without icons and effects ([effect-sprite-style-pass](../done/effect-sprite-style-pass.md), [weather-particle-art](../done/weather-particle-art.md)).

- Size: L.
- Dependencies: final roster24 hero art; shares the asset manifest (one agent at a time).
- GPU-suitable: yes for painted icons and sprite sheets; procedural particles for simple effects need no GPU.
- Owner-gated: yes (new artwork; show a sheet first).

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

No stale claim: no icon or effect-art commit on main since 2026-12-20; the idea has no Next/Remaining line. Still owner-gated art (show a sheet first), owned by the art session. Next slice: none for a builder.
