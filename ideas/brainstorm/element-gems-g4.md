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

## Remaining (swept 2026-12-08)

Done on main: `src/game/hud/gem-buff-model.ts`, `src/game/fx/gem-shapes.ts`, `src/game/fx/gem-burst.ts` (all pure, tested, not mounted). Not on main: painter/mount in the Arena, Giant ring, audio cue, screenshot e2e, and wiring to the real `GemTaken` event and view fields (needs G1).
Progress 2026-12-08: the Giant ring geometry `src/game/fx/gem-giant-ring.ts` (+ test) is on main but not mounted (gem-giant-ring-geometry). Still open: painter/mount, audio, screenshot e2e.

Audio model done: `src/game/audio/gem-cues.ts` (pickup and fizzle per element, pure, tested, not wired); wiring to the audio player waits on G1 (`GemTaken`).

Progress 2026-12-09: shipped gem-taken-view.ts (gemTaken event to burst, buff reading, aria) in element-gems-g4-slice. Still open: RenderView gem fields, painter/mount, wiring of bursts, Giant ring and audio, screenshot e2e.
