---
status: idea
added: 2026-12-01
---

# Rerun stage-noise-shot spec and judge the 4 shots

sim: no | size: small | blocked-by: none

`pnpm e2e -- tests/e2e/stage-noise-shot.spec.ts` with SHOT_DIR set exited 93 on the PC (job lost, free RAM 189 MB, overlapping unit and short jobs). Rerun when the PC is quiet, check the 4 shots (noise faint, fighters not hidden); if it hides fighters, file a retune idea.
