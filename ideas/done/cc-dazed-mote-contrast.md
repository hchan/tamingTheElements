---
status: done
added: 2026-11-29
---

# Dazed look is faint: raise mote contrast and apply the sway to the hero sprite

Found checking `tests/e2e/cc-fx-shot.spec.ts` screenshots (2026-11-29): dazed motes are pale and low contrast against the arena, and the sway is not visible in a still because body pose and tint are not yet applied to the sprite ([cc-pose-wiring](../done/cc-pose-wiring.md)). Renderer only: stronger mote outline or size in `src/game/fx/cc-fx-parts.ts`, re-shoot with `SHOT_DIR`. Size S.

## Done 2026-11-29

Dazed motes in `src/game/fx/cc-fx-parts.ts`: brighter unmuted gold (0xffe070), larger, each over a dark rim twin. Real-game shot (`tests/e2e/cc-fx-shot.spec.ts`, dazed case): three gold motes with a dark rim now read clearly against the brown arena. e2e ran on: Mac (fallback: PC busy (load)) -> exit 0, 7 passed. Body sway on the sprite stays with cc-pose-wiring.
