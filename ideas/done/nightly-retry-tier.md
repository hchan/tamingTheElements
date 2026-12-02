---
status: done
added: 2026-12-01
sim: no
size: S
---
# nightly-retry-tier

## Problem
The 23:00 submit runs `--tier important`, but the submit-retry jobs (00:15, 01:15) passed no `--tier`, and `submitRetry` defaulted to full: a retry would run the whole 2.3 h suite.

## Proposed fix
Give both retry jobs `--tier important` in nightly-install.ts; in nightly-e2e.ts, `submit-retry` without an explicit flag inherits `tierOf(prev)` from the failed status row. An explicit flag wins.

## Test
tests/repo/nightly-tier-schedule.test.ts (both retry jobs carry the args) and nightly-e2e-tier.test.ts (inherit important; explicit flag wins).
