---
status: done
added: 2026-11-28
---

# Darker lava floor (fire row of arena-floor.py)

Art director approved (readability 4/5, beats shipped). Candidate generator: `.claude/worktrees/art-shots/.scratch/shots/arena-floor-dark.py` (only `fire()` differs from `tools/assets/stage-gen/arena-floor.py`); atlas `arenafloor-dark.png`, before/after `sheet-lava-before-after.png`, verdict `approval-lava-floor-dark.json` (optional: raise glow 0.6x to about 0.75x).

Work: port the `fire()` edits into `tools/assets/stage-gen/arena-floor.py`, apply the glow 0.75x suggestion, regenerate `arenafloor.png`, confirm water/earth/air/void rows are byte-identical to the shipped atlas, check nothing pins the atlas hash, run affected tests, take a headless fire-arena screenshot into `.scratch/`.
Acceptance: fire row darker, other rows unchanged, tests green.

Done: 3101a34fb
