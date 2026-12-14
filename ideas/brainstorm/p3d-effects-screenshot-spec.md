---
status: idea
added: 2026-12-14
sim: no
size: S
priority: medium
---

# One e2e spec with real-game screenshots for the four pseudo-3D slices

files: tests/e2e/pseudo3d-hero-effects.spec.ts (new)

The builders of p3d-hero-depth-shade, p3d-frost-rim-glow, p3d-iced-shatter-shards and p3d-lunge-ghost-recede were not allowed to add a spec, so the real-game screenshots their briefs asked for are owed. Add one spec (copy the setup of tests/e2e/pseudo3d-orbit.spec.ts) that shoots: a hero on a super (brighter), a mid turn flip (darker), an iced hero with the edge glow, a freeze breaking (shard strip), and a lunge trail with shrinking ghosts. Named screenshots, WebGL only, headless.

Test: the spec passes through the PC router (`pnpm e2e -- tests/e2e/pseudo3d-hero-effects.spec.ts`); report the `e2e ran on:` line. Also assert no hero image has filters rendering at rest.
Acceptance: five named screenshots in the run output, spec passes, no new banned words, `tests/repo/test-tiers.test.ts` green.
