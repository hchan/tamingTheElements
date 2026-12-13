---
status: done
added: 2026-12-01
---
# Stop hook stays quiet while launch pacing holds

## Problem
`.claude/hooks/stop-agent-pool.sh` ordered the coordinator to launch N builders even while `pool:check --claim` was refused by launch pacing (exit 19, `pacingVerdict`). Those orders cannot be obeyed and cost tokens. The "at the cap launch at most 1" branch was dead, since the hook already exits silently at the cap.

## Proposed fix
`pool-check.ts --pacing` (read-only, reuses `pacingVerdict`) exits 19 when pacing holds, else 0. The hook calls it (time-bounded, `perl alarm 5`) and exits 0 silently on 19. Dead queue-cap branch removed.

## Test
`tests/repo/stop-agent-pool-hook.test.ts`: fresh claim of another slug -> silent exit 0; no claim or a 30 min old claim -> still blocks (exit 2). Fails without the change.
