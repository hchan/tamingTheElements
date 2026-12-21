---
status: done
added: 2026-12-21
priority: high
---

# Re-record e2e-durations.json from the 2026-12-21 PC nightly and guard its age (e2e-durations-refresh-1221)

tools/ci/e2e-durations.json was recorded 2026-12-02 from a 2026-11-29 run; a scout ranked slow specs from it and two builders trimmed specs that were already slimmed.

## Outcome

Re-recorded (partial merge, no `--full`: the nightly runs 93 of the 200+ specs on disk, so the other rows stay as recorded and are older) from the PC nightly at e7d792b (results in the git common dir `tte-gate/nightly-results.json`, 415 tests, 1 worker, playwright 1h53m). Rows not in that run (for example combo-anchor, idle-aura) are still the 2026-12-02 values.
Staleness guard: `durationsStale` / `durationsAgeDays` in tools/ci/e2e-durations.ts, CLI `corepack pnpm e2e:durations -- --age` (exit 3 when older than 7 days), pinned by tests/repo/e2e-durations-stale.test.ts (which also warns on the real file).
