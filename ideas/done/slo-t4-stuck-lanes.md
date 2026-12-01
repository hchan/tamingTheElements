---
status: done
added: 2026-12-01
---

# SLO T4: stuck lanes

pc:probe now reads cpu-short, cpu-full and cpu-unit, and records in `tte-gate/lane-state.json` when each lane first showed jobs queued but none running (or a hold) and, when supplied, since when the gate job sat at queue place > 1. `slo:check` loads it; the lanes row is a breach after `stuckMin` (20 min) stuck and a warn when the gate job waits over 30 min.
Open: pc-probe does not yet pass the gate job's queue place (needs pc-gate's job id), so the place warning has no live input; the RAM-floor hold reads a `hold` field the job server status may not emit yet.
