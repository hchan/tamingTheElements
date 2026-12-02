---
status: idea
added: 2026-12-02
source: builder tests-repo-reds-undetected-hours
sim: no
size: S
---

# pc-gate-notify unreadable-status test red on main

## Problem
tests/repo/pc-gate-notify.test.ts "unreadable status file > writes one RED unreadable line per state change" fails on main (expected null at the line after writing `{}`; emitUnreadableStatus returned a line). Seen at 97bbbee02 without my change; log in the builder worktree .scratch.

## Test
That test passes on main.
