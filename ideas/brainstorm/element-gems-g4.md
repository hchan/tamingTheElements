---
status: idea
added: 2026-11-28
priority: medium
---

# Element gems g4: gem and power-up view

Design: [docs/design/element-gems.md](../../docs/design/element-gems.md). Do not re-decide; tune estimates with `balance:compare`.

Procedural gem painters per element (shape, not colour alone), pickup and fizzle bursts, HUD icon with draining timer, Giant ring, screen-reader line, audio cue, reduced-motion steady glow. Lazy chunk mounted by the Arena; screenshot e2e. Reads RenderView and GemTaken only.

Progress 2026-11-30: shipped the pure HUD model `src/game/hud/gem-buff-model.ts` (+ test): drain fill, shape key, screen-reader line, reduced-motion steady flag, against an assumed `GemBuffReading` until G1 lands. Gem shapes are already in `src/game/fx/gem-shapes.ts`. Still open: painter/mount, bursts, Giant ring, audio, screenshot e2e.

Sim-blocked: no
Size: M. Depends on: G1 (event and view fields); may run parallel to G2 and G3 once G1 lands
Progress 2026-12-02: shipped pure burst geometry src/game/fx/gem-burst.ts (+ test), pickup and fizzle per element, not mounted (gem-burst-geometry). Still open: painter/mount, Giant ring, audio, screenshot e2e.

## Remaining (corrected 2026-12-10)

G1 and GEMS_ON are on main (SIM 151), so the event and sim fields exist. Done, pure and tested: `src/game/hud/gem-buff-model.ts`, `gem-taken-view.ts`, `src/game/fx/gem-shapes.ts`, `gem-burst.ts`, `gem-giant-ring.ts`, `src/game/audio/gem-cues.ts`. The only mount is the dev `gemBurstPreview` flag (`gem-burst-preview.ts`). Still open: RenderView gem fields, painter and Arena mount, wiring of bursts, Giant ring and audio to real events, HUD icon, reduced-motion glow, screenshot e2e.
