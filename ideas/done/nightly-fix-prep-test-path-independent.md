---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---
# nightly-fix prep test independent of checkout path

tests/repo/nightly-fix-prep-this-night.test.ts goes red when the worktree path contains "stale". Strip the repo root from the output before matching.
