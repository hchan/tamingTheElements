---
status: done
added: 2026-12-21
priority: high
---

# Full-lane workers override

Measure 3 workers against 4 on the full e2e lane without editing code. The router already had `--workers N` (sent as `TTE_E2E_WORKERS`
and `--workers=N`); it now clamps to 1..6 (`WORKERS_MAX`, 0 becomes 1) and the full lane default stays `FULL_LANE_WORKERS` when the flag is absent.

## Outcome

Done: `tests/repo/e2e-route-workers-flag.test.ts` (absent = default, `--workers 3` = 3, clamps). No `--retries` flag exists in the router; none was added.
