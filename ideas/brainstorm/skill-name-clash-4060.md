---
status: idea
added: 2026-12-01
source: builder report c4
priority: medium
---

# Skill name clash: careful-cleanup-of-4060-files

## Problem
A user-level skill ~/.claude/skills/careful-cleanup-of-4060-files (another project) has the same name as the repo skill added on branch worktree-agent-a7db89ba9f881e85c; which one loads is ambiguous.

## Evidence
Branch worktree-agent-a7db89ba9f881e85c.

## Proposed fix
Owner decision (record only): rename the repo skill to careful-cleanup-of-4060-files-tte.

## Test
None until decided; then a repo test that skill dir names are unique to tte.

sim: no
size: S

