---
status: done
priority: HIGH
size: S
added: 2026-11-29
---
# worktree-cleanup-e-builder-clean-tree

Slice of the HIGH worktree cleanup (owner 2026-11-30; parent idea disk-guard-merged-dirty-worktrees). Opus plan (read it first, safe removal rules in section 3 are binding): /Users/henry.chan/tamingTheElements/.scratch/worktree-cleanup-plan.md

Files: .gitignore, .claude/agents/wp-implementer.md (and other builder agent files), tests/repo/builder-worktree-rule.test.ts (one shared file group, no sim).

Plan slice E: ignore /.scratch-*.log and node_modules symlinks; builders finish with an empty git status (commit follow-ups, scratch under .scratch/) and report 'worktree clean: yes'.

Rules: never delete unmerged work without keeping the branch ref; never stash; never touch ~/claudetmp, ~/.cache/sct-local-ci or uv; tests fail without the change; dry run is the default for anything that removes worktrees.
