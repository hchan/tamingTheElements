---
status: done
added: 2026-12-01
---

# Floor light retune: fire stage, slightly lower glow

sim: no | size: small | blocked-by: none

From the 2026-12-01 review of `floorlight-fire.png` (see noise-backdrop-shots-rerun): the orange floor glow under the left fighter is wide and bright enough that the wing flames of the dragon blend into it (low contrast against the warm backdrop). Not a blocker; fighters stay readable. Try a slightly lower floor-light alpha or a narrower radius for fire only in `src/game/fx/floor-light.ts`, then re-shoot with `SHOT_DIR=.scratch/shots pnpm e2e -- tests/e2e/stage-noise-shot.spec.ts` and compare. Water, air and earth need no change.
