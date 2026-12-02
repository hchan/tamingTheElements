---
status: done
added: 2026-12-01
---

# Rerun stage-noise-shot spec and judge the 4 shots

sim: no | size: small | blocked-by: none

`pnpm e2e -- tests/e2e/stage-noise-shot.spec.ts` with SHOT_DIR set exited 93 on the PC (job lost, free RAM 189 MB, overlapping unit and short jobs). Rerun when the PC is quiet, check the 4 shots (noise faint, fighters not hidden); if it hides fighters, file a retune idea.

## Verdict (2026-12-02)

Rerun on the PC (job raw-20261202-011541-short-f22ec5): 4 passed. Shots floorlight-{fire,water,earth,air}.png judged by eye: noise faint, fighters clearly visible, look matches the element stage. Fire: warm ember glow, fighters clear. Water: rain, dark blue haze, clear. Earth: sandy backdrop, clear. Air: grey-blue wind streaks, clear. No retune needed.
