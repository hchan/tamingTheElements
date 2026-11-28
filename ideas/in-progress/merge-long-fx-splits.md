---
status: in-progress
added: 2026-11-27
---

# Merge: long-function splits in src/game/fx (12 branches)

Unmerged finished branches, one file each, no behaviour change. None touch src/core, goldens or shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md). None duplicate each other. All: next step merge via merge:queue.

- wt-long-fx3 (9d751120, UNQUEUED): status-ring.ts, ringFrame per-status helpers.
- wt-long-fx4 (f4bc9c89, queued): cc-view.ts, mountCcView helpers.
- wt-long-fx5 (d26015d6, queued): super-view.ts createRunner helpers, plus super-runner.test.ts.
- wt-long-fx6 (d3039ea3, queued): hazard-view.ts, drawWarning/drawStrike/drawDust.
- wt-long-fx7 (747ccc78, queued): shock-view.ts, createShockLayer helpers.
- wt-long-fx8 (7cfd0d75, queued): phaser-fx-sink.ts spark pool, plus sink test.
- wt-long-fx9 (3066a01c, queued): ability-aura-view.ts paintKfx, plus mount test.
- wt-long-fx10 (3e673e66, 3598cad3, edfe3a91, queued): weather-view.ts split, 3 commits (one tagged long-tools8: same file, same series, not a separate branch).
- wt-long-fx15 (0d45e9d1, queued): idle-aura.ts idleLines per-element helpers.
- wt-long-fx16 (fe5152c2, queued): echo-afterimage.ts helpers.

Notes: 10 branches listed (fx1/2/11-14 not in this chunk). Only fx3 is not in a queue chain; queue it. Possible conflicts: none (distinct files).

Progress 2026-11-28: fx3 (status-ring) redone on main as a clean cherry-pick (applies without conflict). fx4-16 still to do, one per slice.
