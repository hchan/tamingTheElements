---
status: done
added: 2026-12-01
---

# PC cpu lanes: admission by RAM reservation

On 2026-12-01 about 13:20 a full-lane e2e job was lost at 189 MB free RAM while unit and short jobs ran too: the RAM gate only checked free RAM at job start.

Shipped (tools/gpu-queue/ctl.py): per-lane reservations (ESTIMATES, no measured peaks in the repo: full 8 GB, short 5 GB, unit 3 GB; env `TTE_JOBS_RESERVE_FULL_MB`, `_SHORT_MB`, `_UNIT_MB`). A running cpu job counts its reservation until it has run `TTE_JOBS_RESERVE_SECS` (300 s, first seen by the watchdog). While any reservation is live, a waiting job starts only if MemAvailable - live reservations - its own reservation >= floor; hysteresis (clear above max(6 GB, 1.5 x floor)) is kept. A lone job uses the plain floor as before. Status shows `held: reserved 8.0 GB for running full job, next job needs 3.0 GB; free RAM ...`. Tests in test_ctl.py (12 GB avail holds a unit job next to a fresh full job; 20 GB starts it). Needs a coordinator deploy (gpu:setup).

Follow-up: replace the estimates with measured peaks (RSS per lane from job logs).
