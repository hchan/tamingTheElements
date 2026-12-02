---
status: done
added: 2026-12-02
---

# pc:gate tick can hang and silence the launchd job for hours

## Problem

launchd job dev.tte.pc-gate-tick runs `pc:gate tick` every 300 s but never starts a new run while the old one lives. On 2026-12-01 15:13-17:10 one hung tick silenced it for 2 h (no log lines).

## Proposed fix

`main` in tools/ci/pc-gate.ts arms an unref'd timer for `tick`/`submit`: after 240 s (`TTE_TICK_MAX_MS`, invalid -> default) it logs `pc-gate: WATCHDOG exit after <ms> ms` and exits 124. The lease holder pid dies with the process, so the next tick reclaims the lease at once.

## Test

tests/repo/pc-gate-watchdog.test.ts: a tick whose pcDown never resolves exits within a 100 ms override with the WATCHDOG line.
