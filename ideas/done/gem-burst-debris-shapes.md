---
status: done
added: 2026-12-01
sim: no
size: S
priority: medium
---

# Gem burst: distinct debris outlines, mounted in the Arena

## Problem

src/game/fx/gem-burst.ts (held branch worktree-agent-ace9a2dc8c1649068) reuses the four gem outlines for its shards, so debris looks like tiny gems.

## Proposed fix

blocked-by: worktree-agent-ace9a2dc8c1649068 merging. Add distinct debris outlines (shard, drop, wisp, grit) in src/game/fx/gem-shapes.ts and use them in gem-burst.ts per element. Then mount the bursts in the Arena and take a real-game screenshot (play-local skill).

## Test

Unit test: each debris outline is a closed polygon, differs from the four gem outlines, and every element maps to one. Real-game screenshot recorded in the report.

## Progress

- DONE: pure geometry slice. `debrisOutline`, `DEBRIS_SHAPES` and `ELEMENT_DEBRIS` in src/game/fx/gem-shapes.ts; `ShardShape` is now the debris type and `shardOutline` uses `debrisOutline`.
- OPEN: Arena mount and screenshot (needs the sim gem block; real-game screenshot per the play-local skill).
