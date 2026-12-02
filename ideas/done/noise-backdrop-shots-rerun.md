---
status: done
added: 2026-12-01
---

# Rerun stage-noise-shot spec and judge the 4 shots

sim: no | size: small | blocked-by: none

`pnpm e2e -- tests/e2e/stage-noise-shot.spec.ts` with SHOT_DIR set exited 93 on the PC (job lost, free RAM 189 MB, overlapping unit and short jobs). Rerun when the PC is quiet, check the 4 shots (noise faint, fighters not hidden); if it hides fighters, file a retune idea.

## Verdict (2026-12-02)

Rerun on the PC (job raw-20261202-011541-short-f22ec5): 4 passed. Shots floorlight-{fire,water,earth,air}.png judged by eye: noise faint, fighters clearly visible, look matches the element stage. Fire: warm ember glow, fighters clear. Water: rain, dark blue haze, clear. Earth: sandy backdrop, clear. Air: grey-blue wind streaks, clear. No retune needed.
## Result (2026-12-01)
e2e ran on: PC (queue job raw-20261202-011619-short-16b809, short lane) -> exit 0 (4 passed). Shots: `floorlight-{fire,water,air,earth}.png` (1280x720 canvas, headless).
Per stage (judged by eye; fighters visible, no seams or artifacts that need a fix, no wash-out):
- fire: pass, one soft note. Warm orange floor glow is strong; the left fighter's wing flames blend into the backdrop (lower contrast than the right one, which has the red target ring). Still readable. Filed as a low-priority tune: floor-light-retune-fire.
- water: pass. Blue floor light and rain puddles are subtle; both fighters clearly separated from the backdrop.
- air: pass. Pale floor light is faint; horizontal wind streaks are hard-edged but read as intended weather. Fighters clear.
- earth: pass. Warm sand floor light is even; a darker ceiling band edge at about y=190 reads as the horizon, not a seam. Armoured fighters contrast well. The earth and air shots had never been reviewed before this run.
