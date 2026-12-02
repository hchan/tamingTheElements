---
status: done
added: 2026-12-01
sim: no
size: S
---

# Audit Shader-family objects for setAlpha no-ops and guard against them

Phaser 4 Shader objects (NoiseSimplex2D, other Noise*, Gradient, Shader, CaptureFrame) ignore setAlpha. stage-noise.ts relied on it and drew opaque for weeks. Audit src/game and src/ui for other Shader-derived objects with setAlpha or alpha tweens, and add tests/repo/shader-no-setalpha.test.ts (static scan, `shader-alpha-ok` escape comment) that fails on the pre-fix stage-noise.ts.

Findings: stage-noise.ts is the only live Shader object with alpha (already fixed, alpha in setNoiseColor). floor-light.ts draws a noise object once into a dynamic texture and destroys it; its setAlpha is on an Image sheet, not a Shader.
