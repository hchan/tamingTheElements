---
status: done
added: 2026-11-29
---

# Glimmaw victory still: replace the angler-fish still with the approved seal-turtle matte

The art-director APPROVED the unwarped seal-turtle matte (4.2/5) as the Glimmaw victory still; the old angler-fish victory is a hard reject (it redesigns a released hero). Source (art session worktree, read only): `.claude/worktrees/gpu-job-server/.scratch/matte/glimmaw-96303.png`, 998x1008 RGB with NO alpha, so it needs the same keying step as the other mattes (`tools/assets/victory-gen/victory-key.py`, add a glimmaw entry; copy the source to `provenance/`). Keep a bottom margin: the feet sit near the edge. Verdict: `.scratch/victory-warp/waveB/approval-glimmaw.json` in the same worktree.

Steps: key and bake the still, update the sha pin in `tests/repo/victory-frames.test.ts`, new real-game screenshot via `tests/e2e/victory-still.spec.ts`, art-director in-game check. Shares the victory-key tool with [wispera-victory-rekey](../brainstorm/wispera-victory-rekey.md): one builder at a time on `victory-key.py`.
