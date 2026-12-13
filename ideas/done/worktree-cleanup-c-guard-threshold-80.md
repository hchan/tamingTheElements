---
status: done
priority: HIGH
size: S
added: 2026-11-29
---
# worktree-cleanup-c-guard-threshold-80

Slice of the HIGH worktree cleanup (owner 2026-11-30; parent idea disk-guard-merged-dirty-worktrees). Opus plan (read it first, safe removal rules in section 3 are binding): /Users/henry.chan/tamingTheElements/.scratch/worktree-cleanup-plan.md

Files: tools/ci/disk-guard-90pct.sh, tools/ci/disk-guard-tick.sh, rm-merged-worktrees.sh, 90pct/tick tests (one shared file group, no sim).

Plan slice C: start at DISK_GUARD_MAX=80, stop under 78; T1 derived from the volume size (not a fixed 120 GiB); rm-merged-worktrees becomes a wrapper over worktree:prune.

Rules: never delete unmerged work without keeping the branch ref; never stash; never touch ~/claudetmp, ~/.cache/sct-local-ci or uv; tests fail without the change; dry run is the default for anything that removes worktrees.
