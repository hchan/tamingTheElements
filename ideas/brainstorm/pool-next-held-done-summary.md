---
status: idea
added: 2026-12-02
---
# pool:check --next: held-done summary line

## Problem
`--next` reports ideas done on an unmerged branch only as scattered `blocked <slug>: done on unmerged branch` lines (Blocker at tools/ci/pool-check-next.ts:370-376; the branch name is known in tools/ci/pool-done.ts:86), so the coordinator cannot see at a glance how much finished work waits on merges.

## Proposed fix
One summary line right after the stale-ideas line: `held-done N: <slug> (<branch short>), ...` when N > 0. Keep the per-slug lines; change no exit code. Surface it in coord-tick the same way `staleIdeasOf` does.

## Test
tests/repo: orderNextLines order (stale line, held-done line, candidates); none gives no line; one CLI case with a branch holding ideas/done/<slug>.md not merged to main prints `held-done 1: <slug>`; coord-tick `countCandidates` still counts only candidate lines.
