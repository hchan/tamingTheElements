---
status: done
added: 2026-12-01
---

# gpu-queue client TTE_JOBS_POLL_MS accepts negative and tiny values

## Problem

`waitRaw` read `Number(env.TTE_JOBS_POLL_MS) || 2000`, so '-5', '0x10' and '1e1' passed through: a negative or tiny poll is a busy retry loop against the PC.

## Proposed fix

Exported pure `pollMsOf(env)`: decimal digits only, value >= `POLL_MS_FLOOR` (100), else 2000.

## Test

tests/repo/gpu-client-poll.test.ts.

Done: 2026-12-01, pollMsOf in tools/gpu-queue/client.ts.
