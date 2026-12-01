---
status: done
added: 2026-12-01
sim: no
size: S
---

# Stop hook silent at the slot cap

## Problem

Owner ask 2026-12-01: be more token efficient. `.claude/hooks/stop-agent-pool.sh` blocks the stop and forces an extra coordinator turn to "launch at most 1" even when the cpu-slot queue is already at cap, so the turn can only conclude that nothing useful can start.

## Proposed fix

When the cpu-slot queue is at or over cap (same source as `pool:check` pacing), the hook exits 0 without a message. Keep the block for genuine launchable gaps.

## Test

A shell or vitest test running the hook with a fake slot queue at cap (expects exit 0, empty output) and below cap with a gap (expects the block). Fails without the change.

## Result

Done 2026-12-01: `pool-queue-depth.ts --at-cap` exits 0 silently at or over QUEUE_DEPTH_CAP (else 1); the stop hook calls it after the pool-full check and exits 0 with no output at cap. Test in tests/repo/stop-agent-pool-hook.test.ts.
