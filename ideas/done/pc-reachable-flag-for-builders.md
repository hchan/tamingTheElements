---
status: done
added: 2026-11-30
---

# pc:probe writes a reachable flag that builders and gate:fast read

sim: no. size: S.

## Goal
Builders keep starting PC-routed work (e2e, gate steps) while the PC is down and fail late with exit 94 after long waits. `pc:probe` should write one small flag file (reachable or unreachable, with timestamp) that builders and `gate:fast` read before starting PC-routed work, so they report "PC down" at once instead.

## Files
- tools/ci/pc-probe (write the flag file under the gitignored state dir; no host or IP in it)
- tools/ci/e2e-route.ts (read the flag; exit early with a clear message when unreachable and the flag is fresh)
- tools/ci/gate.ts (gate:fast reads the same flag)
- a test for flag freshness (a stale flag is ignored)

## Acceptance
- Fresh unreachable flag: router and gate:fast print "PC down (probe <age>)" and exit 94 without queueing.
- Missing or stale flag: behaviour unchanged.
- No host, IP, user or key written to the flag or the repo.
