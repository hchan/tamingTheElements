---
status: done
added: 2026-12-17
priority: medium
sim: no
---

# coord:tick prints top processes and load history when load1 is high

## Goal
When load1 > 28, `pnpm coord:tick` adds a detail line with the top 3 processes by CPU and top 3 by memory (name, pid, percent) and a short load1 history (last few samples), so the coordinator sees the cause without a manual `ps`.

## Why
Load once spiked to 58 from fseventsd, a stray cp and a VM; the tick only said the load was high, so finding the cause took manual digging while the pool was held back.

## Test
Pure formatter unit test: given fake `ps` output and a load list, assert the lines; assert nothing extra prints at load1 <= 28; assert a failing `ps` degrades to one "ps unavailable" line.

## Files
tools/ci/coord-tick.ts (summary hook), a new pure helper under tools/ci/, tests/repo/coord-tick-top-processes.test.ts.

Closed 2026-12-19: superseded by coord-tick-top-processes-1218co (tools/ci/coord-tick-top.ts, commit 7c0e0a0bb on main); branch worktree-agent-a65dbba54be4443bf abandoned (add/add conflict, same feature).
