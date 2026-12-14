---
status: idea
priority: high
added: 2026-12-14
sim: no
size: S
---

# p3d-hero-depth-shade

Goal: Add the shading the brainstorm asked for on the card flip, plus a little light on the step toward the camera. A pure `shadeFor(z, flipScale, reduced)` gives a brightness of 1 at rest, up to about 1.08 at depth 1 (super), and down to about 0.75 when the flip is edge-on (scale 0.2). It returns exactly 1 under reduced motion. A `HeroShade` per slot adds one internal ColorMatrix to the hero image the first time it is needed, and turns it off whenever the brightness is 1. In `pose-layer.ts`, keep the result of `this.turn.scale(...)` in a local and call `shade.apply(img, i, depth.z[i], flipScale, reduced)` after `this.depth.step`. Turn it off when the hero is hidden, reset, or the scene ends. Never call setTint, because CharacterView owns the tint.

Files: src/game/fx/hero-shade.ts (new), src/game/fx/hero-shade.test.ts (new), src/game/views/pose-layer.ts

Test: `hero-shade.test.ts`: `shadeFor` gives 1 at rest, more than 1 at z=1, less than 1 mid-flip, and 1 under reduced motion. A fake image gets `enableFilters` once only and the filter is off at rest. With no WebGL renderer nothing happens. Run `corepack pnpm gate:fast`.

Acceptance: Real-game screenshots (Arcade, `?ff=arenaDemo`) of a super (brighter hero) and a mid-flip frame (darker). At rest `img.willRenderFilters()` is false. The gate is green.
