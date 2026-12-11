---
status: done
added: 2026-12-01
sim: no
size: S
priority: medium
---

# Review arena floor look now that the stage-noise layer is translucent

arena-decor-layer-not-rendered found the stage-noise Shader (depth -0.78) drew opaque (Shader.setAlpha is a NOOP), hiding the painted floor, tile details and decor. Alpha now lives in the noise colours, so players see the real floor for the first time. Review: fighter readability and contrast (arcade-floor-contrast-shots.spec.ts), veil alpha, decor/tile alpha and the noise alphas in STAGE_NOISE, and the floor-light sheet (-0.77). Shots: .scratch/arena-decor-layer-not-rendered/shots (in the builder worktree). Also check other Shader-based layers for setAlpha no-ops (git grep setAlpha near noisesimplex2d / Shader).

## Review 2026-12-02 (builder, on HEAD 955a343d8 = main + veil rev2 for water and air)

Shots: `.scratch/floor-look/*-idle-<element>.png` and `*-super-<element>.png` (spec arcade-floor-contrast-shots, e2e on PC, sha 3a77439). The art-director verdict is still owed. The builder read the 4 idle shots plus water and air super.

- fire: floor visible (cracked lava ground, ember decor); fighters readable (Sindarosa pink against orange-brown is the weakest pair, wing flame glow blends into floor); decor does not hide fighters; the orange trap telegraph panels are readable but sit under the glow, the foe's red ring and the banner text at bottom ("FIRST BLOOD" tutorial hint) are very faint.
- water: floor visible (teal tile plus puddles); fighters readable (white dragon on blue is clear); decor small, does not hide fighters; telegraph panels are darker blue and subtle, the border is visible but low contrast.
- air: floor visible (grey-lilac tiles); Echo (pale tornado) is the least contrasted fighter against the veil, readable only thanks to blue eyes; decor fine; telegraph panels are faint, the spiral icon is readable but the panel edge is thin. Gust streak lines cross the foe.
- earth: floor visible (sand-olive, strongest painted look); fighters readable (grey golem on sand is clear); decor ok; no telegraph in the shot (not in view), so telegraph readability unchecked.
- water super: the full-screen cut-in hides the floor by design. Air super: the banner is readable over the floor.

Follow-ups (no art or CSS changed in this WP):
- Air: raise the contrast of Echo against the veil (a darker contact shadow or a slightly darker veil under the left half), or a rim light on the tornado.
- Fire: reduce the glow behind pink Sindarosa wings or dim the floor lava near fighters; the tutorial hint text at the bottom is nearly invisible on all four floors.
- Telegraph panels: bring fill alpha up a notch on water and air; check earth telegraphs in a shot with a trap in view.
- Not done: the setAlpha-on-Shader audit (git grep setAlpha near noisesimplex2d) and the veil/decor alpha tuning from the idea text remain open.
