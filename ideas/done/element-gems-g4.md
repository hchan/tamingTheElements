---
status: done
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

Progress 2026-12-10 (element-gems-g4-mount-slice): mounted. `src/game/fx/gem-view.ts` (lazy chunk via arena-lazy-views, fed by the tick pipeline `gemFx` sink, reads `SimState.gems` and `gemTaken` only) draws untaken gems in the stage element with a steady glow under reduced motion, plus pickup and fizzle bursts; unit test `gem-view.test.ts`, probe `arena.gems()`, long-gate screenshot spec `tests/e2e/arcade-gems-view.spec.ts` (PC, passed). Remaining now: gems read small and low-contrast under the hazard telegraph in the shot (raise depth or radius, check with a screenshot), Giant ring mount, HUD buff icon with draining timer, audio cue wiring (arcade-cues `gemTaken` is still a skip note), screen-reader line via announcer, a screenshot of a burst.

Progress 2026-12-10 (element-gems-g4-hud-icon-slice): HUD buff chip with draining timer shipped (`gem-buff-chip.ts`, status chip word, seconds, bar). Remaining list now: Giant ring mount, audio cue wiring, screen-reader line via announcer, burst screenshot (and a screenshot of the chip).

Progress 2026-12-10 (element-gems-g4-chip-shot-slice): chip screenshot shipped (`tests/e2e/arcade-gem-chip-shot.spec.ts`, long gate, PC: shows "HOMING 12S" legibly in the HUD). Remaining list now: Giant ring mount, audio cue wiring, screen-reader line via announcer, burst screenshot.

Progress 2026-12-10 (element-gems-g4-giant-ring-slice): Giant ring mounted (`gem-giant-ring-view.ts`, drawn in `gem-view.ts`, steady under reduced motion, unit tests). Remaining list now (with the audio slice): burst screenshot only.
Progress 2026-12-10 (element-gems-g4-audio-announce-slice): audio cue (arcade-cues `gemTaken`) and screen-reader line (announcer) shipped. Remaining list now: Giant ring mount, burst screenshot.

Progress 2026-12-10 (element-gems-g4-burst-shot-slice): burst screenshot spec shipped (`tests/e2e/arcade-gem-burst-shot.spec.ts`, long gate) but the burst was not legible (shards too small and faint). Burst legibility fixed (gem-view.ts draws bursts at 3x radius above fighters; shot at 8 ticks shows the shards). Remaining list is now empty.
