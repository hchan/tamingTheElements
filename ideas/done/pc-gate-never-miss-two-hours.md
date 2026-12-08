---
status: done
added: 2026-12-01
---

# PC gate: never miss two hourly slots

Owner 2026-12-01: missing one hourly gate:commit is OK, missing 2 is VERY bad, 3 VERY VERY bad. On 2026-12-01 10:00, 11:00 and 12:00 were missed
(PC restart, lost nightly marker), then the 12:08 job queued 80+ min behind builder jobs and 13:00 was missed too.

Root cause: a pc-gate job was queued `high`, but the server only lets a high job jump normal jobs younger than 30 min (`jump_count`, AGE_CAP_S)
and never other high jobs, so it sat behind aged builder jobs; and the tick never replaced a still-queued job at the next slot (decide: pending
means collect), so one stuck job blocked every later slot.

Done:
- Server (`tools/gpu-queue/ctl.py`): priority `top` (cap `raw-priority-top`) jumps every waiting job whatever its age, behind running jobs and
  other top jobs. Needs `pnpm gpu:setup` to deploy the new ctl.py.
- Client (`submitPlan` in `tools/gpu-queue/client.ts`): pc-gate submits `top`; a server with only `raw-priority` gets `high`; a server with
  neither gets the `cpu-full` lane (builders never use it). Never cancels other jobs.
- `decide` (`pc-gate-logic.ts`): a pending job from an earlier clock hour at a new daytime slot returns cancel-stale with `slotRollover`; the
  shell cancels it only when still queued (an executing job is left alone), then resubmits on main at once.
- Alarm: `emitMissedAlarm` (run first in every tick, even with the PC down or the Mac loaded) writes `pc-gate RED stage=missed pc-gate MISSED N
  slots ...` to the notify log from 2 consecutive missed daytime slots while main is untested; deduped per (count, last submit).
- Tests: `tests/repo/pc-gate-never-miss-two-hours.test.ts`, `tools/gpu-queue/test_ctl.py`.
