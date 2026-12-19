---
status: idea
added: 2026-12-17
priority: medium
sim: no
---

# Builder brief: commit after every green test file

## Goal
`briefSkeleton` in tools/ci/pool-launch.ts adds one line telling builders to make a local commit in their worktree after each green test file (small commits are fine), not only at the end.

## Why
Builders were interrupted (stopped, killed, timed out) before committing, so finished work sat uncommitted in worktrees and was lost or redone.

## Test
In tests/repo: call briefSkeleton (both the noLaptopGates and default branches) and assert the output contains the commit-after-each-green-file instruction.

## Files
tools/ci/pool-launch.ts, tests/repo/pool-launch-brief-commit.test.ts.
