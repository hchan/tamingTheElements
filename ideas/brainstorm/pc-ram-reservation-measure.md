---
status: idea
added: 2026-12-01
sim: no
size: S
---

# pc-ram-reservation-measure

## Problem

tools/gpu-queue/ctl.py lane reservations (full e2e 8 GB, short 5 GB, unit 3 GB) are estimates; the code says no measured peaks are recorded in the repo. Wrong values either waste PC capacity or let lanes grow together past the 4 GB floor (a full e2e job was lost at 189 MB free).

## Proposed fix

Have the watchdog sample available RAM per running job and record each job's peak (kind, lane, peak MB) in the job's meta. Add a small script that summarises the last N jobs per lane and prints p50 and max. Record the measured peaks in docs and set the reservations from them with headroom.

## Test

Python or vitest test with a fake meminfo sequence: the recorded peak equals the largest drop in available RAM; the summary prints per-lane max. Plus one real run per lane with the numbers pasted in the idea's Progress.

## Progress

- 2026-12-01 (builder): watchdog_tick now samples available RAM per running job (`sample_peaks` in tools/gpu-queue/ctl.py) and records `peak_mb` and `peak_kind` in the job meta (lane is already there). New verb `ctl.py ram-summary [--last N]` prints per-lane n, p50 and max. Tests: `RamPeaks` in test_ctl.py (fail without the change).
- Owed (coordinator): deploy (gpu:setup), one real run per lane with the numbers pasted here, then set the LANE_RESERVE_MB values from them with headroom and record in docs. A TS wrapper was not added.
- 2026-12-01 (builder, verification): the code is on main (ctl.py `sample_peaks` line 416, `peak_summary` line 434, `watchdog_tick` call line 503, `ram-summary` parser line 1270; jobs.ts `ram-summary` case; test_ctl.py `RamPeaks` line 1081; documented in .claude/rules/gpu-pc.md line 8). Measurement: `pnpm gpu:ram-summary --last 50` printed "no recorded peaks" and `gpu:status` shows all lanes idle (0 running, 0 queued), so the deployed watchdog has recorded nothing yet. Nothing left to implement in-repo.
- OPEN: owed on the PC (coordinator): confirm `pnpm gpu:setup` deployed the `sample_peaks` watchdog, run one real job per lane (cpu-full, cpu-short, cpu-unit), paste `gpu:ram-summary` output here, then set `LANE_RESERVE_MB` (ctl.py:37-39, currently 8192/5120/3072 estimates) to p50/max plus headroom and update the estimates sentence in gpu-pc.md line 11 and the comment at ctl.py:35.
