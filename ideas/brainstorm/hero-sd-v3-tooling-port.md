---
status: idea
added: 2026-11-30
priority: medium
sim: no
size: S
---

# Port hero-sd v3 tooling from an unmerged branch

Found by the unmerged-agent-branches-audit (ideas/brainstorm/unmerged-agent-branches-audit.md). Local branch `worktree-agent-a4c1edc62124b0061` (about 14 days old, 2 commits ahead) holds `4d0cb6429` "Hero-sd tooling: v3 block-in variants, paint knobs and promote, border-keyed cut (Brazgor bull)": larger `blockin.py` (+311), `cut.py`, `gaps.py`, `paint.py` (+191), `preview.py` and a long `briefs/brazgor.json`. On main `tools/assets/hero-sd/` has no `paint.py`.

Next step: the art GPU session (tte-art-gpu-server owns art) decides whether to port or drop the delta; no art-generation agent from the coordinator session. Do not delete the branch until then.
