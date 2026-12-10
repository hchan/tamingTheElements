---
status: done
added: 2026-12-01
source: builder report c4
priority: medium
---

# pool-done: decide fail-closed for launch decisions

## Problem
tools/ci/pool-done.ts warns UNKNOWN on a git failure but still fails open, so an unknown done-state can launch a duplicate builder.

## Evidence
Branch worktree-agent-a519baa59e3f096f0 added the UNKNOWN warning only.

## Proposed fix
Decide and implement fail-closed (treat UNKNOWN as done/blocked) for launch decisions in pool:check --next and --claim; keep fail-open for read-only display.

## Test
tests/repo: stub git failure, assert launch decision refuses with UNKNOWN.

sim: no
size: S

