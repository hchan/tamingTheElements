---
status: idea
added: 2026-12-18
priority: medium
sim: no
size: S
---

# disk-guard-90pct runs the prune detached with a log

## Goal
`disk-guard-90pct.sh` times out at 100 s inside worktree-prune. Run the prune detached (background, own process group) writing to a log, return at once and print the log path.

## Why
A prune that outlives the 100 s limit is killed half way and the caller sees only a timeout, so the disk stays full with no record of what was removed.

## Test
tests/repo: a slow stubbed prune does not block the script past a short bound, the log path is printed and the log gets the prune output.

## Files
tools/ci/disk-guard-90pct.sh, tests/repo.
