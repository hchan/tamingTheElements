---
status: done
added: 2026-12-01
---

# coord:tick: show dirty or unreported branches as "needs look"

sim: no | size: S

## Problem

coord:tick's new-branch lines skip worktrees that are dirty, or that have commits but no .scratch/builder-result.txt, so finished-but-unreported work is invisible.

## Shape
- List those worktrees as "needs look" with the reason (dirty, no result file).
- Test with fixture worktrees.
