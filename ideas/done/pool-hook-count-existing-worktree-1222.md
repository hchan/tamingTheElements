---
status: done
added: 2026-12-22
priority: medium
class: process
---

# Stop hook counts builders working in an existing worktree

`.claude/hooks/stop-agent-pool.sh` counted a general-purpose agent as a builder only when its meta showed its own worktree or its first transcript line named one. Coordinators also launch general-purpose builders that work inside an EXISTING branch worktree ("Work ONLY in the existing worktree ... .claude/worktrees/<name>"); those were counted as planners, so the hook demanded extra launches while the real pool was full. Count a non-reviewer general-purpose agent as a builder when its prompt (first lines of the transcript) names a `.claude/worktrees/` path or says "existing worktree"; planners and reviewers stay excluded.

## Outcome

The hook now scans the first 3 transcript lines and also matches "existing worktree" (case-insensitive). Test: tests/repo/stop-hook-existing-worktree-builder.test.ts.
