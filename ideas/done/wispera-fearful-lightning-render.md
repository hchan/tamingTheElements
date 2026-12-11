---
status: done
priority: low
added: 2026-12-10
---

# Wispera fearful lightning: render the bolts and dark glow (flag off)

Done: src/game/fx/wispera-storm-view.ts (pure `stormPlan`, reduced motion = one static strike; lazy `WisperaStormView` Graphics) hooked into CharacterView (`placeStorm`). `WISPERA_STORM_ENABLED` stays false, so nothing is created or drawn by default; sim untouched (goldens and balance +0.0pp).

## Remaining

- Side-by-side gate (original, restored, modified) in chat, then flip `WISPERA_STORM_ENABLED`. Parent: ideas/brainstorm/wispera-fearful-lightning.md.
