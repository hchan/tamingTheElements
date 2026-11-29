---
status: idea
added: 2026-11-29
---

# Dazed look is faint: raise mote contrast and apply the sway to the hero sprite

Found checking `tests/e2e/cc-fx-shot.spec.ts` screenshots (2026-11-29): dazed motes are pale and low contrast against the arena, and the sway is not visible in a still because body pose and tint are not yet applied to the sprite ([cc-pose-wiring](../done/cc-pose-wiring.md)). Renderer only: stronger mote outline or size in `src/game/fx/cc-fx-parts.ts`, re-shoot with `SHOT_DIR`. Size S.
