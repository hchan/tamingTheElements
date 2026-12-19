---
status: done
added: 2026-12-18
priority: medium
sim: no
size: S
---

# Stop hook reads free disk and its trend

## Goal
`.claude/hooks/stop-agent-pool.sh` reads free disk and its trend (rising or falling, from the disk-guard trend log) and skips its launch orders when free space is under about 10 GB and falling. It prints the GB and the trend behind the skip.

## Why
The hook orders launches by load only (see `stop-hook-respects-load-cap`); builders launched into a falling, nearly full disk make it worse.

## Test
tests/repo: with a stubbed df and trend log, under 10 GB falling prints no launch order; under 10 GB rising, or above it, still orders.

## Files
.claude/hooks/stop-agent-pool.sh, tests/repo.
