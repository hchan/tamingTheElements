---
status: done
added: 2026-12-02
---
# pool:check --next: stale-idea summary line first

## Problem
`pool:check --next` prints "<slug>: merged but idea not moved to done" lines (tools/ci/pool-check.ts ~line 530) at the END of a long rest list, after in-flight lines, so the coordinator missed them for several ticks; they inflate the brainstorm count.

## Proposed fix
In `--next` output print ONE summary line FIRST, before candidates: `stale-ideas N: <slug>, <slug> (merged, run idea:move <slug> done)` when N > 0; keep the per-slug lines. No exit code changes (coord-tick parses them).

## Test
tests/repo: orderNextLines puts the summary first with one stale idea, nothing with none; staleIdeasLine format; coord-tick surfaces the line and its launchable line skips it.
