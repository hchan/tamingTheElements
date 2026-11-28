---
status: idea
added: 2026-11-28
---

# coord:show flags abandoned builders

## Goal
Make `pnpm coord:show` flag builders whose worktree output has been quiet for 15 minutes, or whose claim has no running agent, so abandoned claims are visible and can be released.

## Why
Abandoned builders hold shared-file and sim claims and block the pool without notice.

## Size
Small (coord-show script plus a test).

## Sim-blocked
no

## Shared files
coord tooling; the claims file.
