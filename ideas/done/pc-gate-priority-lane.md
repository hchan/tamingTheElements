---
status: done
added: 2026-12-01
---

# Hourly PC gate jumps ahead of builder gates in the PC queue

## Problem

The hourly `pc:gate` job (gate:commit on main, cpu-short lane) queued behind ~15 builder gate:fast jobs; the 08:27 job sat about 90 min while main moved 5 times.

## Proposed fix

The queue already supports `submit-raw --priority high` (ahead of routine jobs, behind running jobs and jobs queued 30 min or more), used only for red retries. Chosen: submit every pc-gate job with it (`priorityFor({ gateWasRed: true })` in submitJob). Smallest mechanism: no server change, so no deploy step and no older-server issue (the `raw-priority` cap is already required by red retries). Builder gates pass no priority and stay normal. `TTE_PC_PRIORITY=normal` still opts out.

## Test

tests/repo/pc-gate-priority.test.ts: first pc-gate submit is high; builder-style priorityFor stays normal.

Done: pc-gate submissions always high priority (2026-12-01).
