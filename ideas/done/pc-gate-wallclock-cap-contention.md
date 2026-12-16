---
status: done
added: 2026-12-16
sim: no
priority: high
---

# PC gate rc=124: is the wall-clock cap contention or a hang?

Answer: neither a counting bug nor contention. The rc=124 runs are hangs after vitest has reported its last file; the cap value is fine.

## Where the cap is

`tools/ci/pc-job.ts` `LANES.unit.hardSec = 25 * 60` (1500 s). The job script runs `timeout -k 30 <hardSec> <command>` at "# 6. Run." after `T2=$SECONDS`, so the cap counts from the start of the run step only. Queue wait (`TQ`, lock and RAM waits) and sync (`TS`) are NOT in it. The `job end rc=124 after Ns` line counts from job start (`T0`), so N = queue + sync + 1500 plus kill grace (1502 s = 2 s sync; the 1678 s job had about 176 s of queue/sync before its 1500 s run). Measurement from `status.json` of 161 unit jobs under `.git/tte-gate/pc-gate`: every rc=124 has `runSec=1500`.

## Measured durations (measurement, `status.json` runSec, gate:commit --keep-going --full on the unit lane)

- Idle PC (maxLoad 4-9): 380-402 s.
- Contended (maxLoad 15-20, another job on the 12 cores): 518-579 s (about 1.4x idle).
- The cap is 2.6x the slowest contended run and 3.9x idle. Contention alone does not reach it.
- Three rc=124 jobs in the kept logs: b50dae (maxLoad 4.55, idle, so not contention), e40fdc (16.18), 7a5a6f (15.7).

## Cause (log evidence)

In a green run (68ae8a) vitest prints `Test Files 2205 passed | 1 skipped`, `Duration 499 s`; its last file line is `tests/repo/portrait-mesh-py.test.ts`. In 7a5a6f and b50dae the log ends on exactly that last file line and no `Test Files` summary ever appears: all 2200+ files passed (no failure in the log) and the vitest process (`test --project core --project repo`) never finished, then the 1500 s cap killed it. In e40fdc the summary printed but the log has `[vitest-pool]: Timeout terminating forks worker for test files .../tests/repo/browser-slot.test.ts`, then silence until the cap. So the hang is vitest pool teardown (a worker or open handle that does not exit), not slow tests and not the PC load.

A builder pays 1500 s plus queue for a green run, and the gate is reported red/error although tests passed.

## Recommendation (no cap change, no code change here)

Do not raise `hardSec`: a hang would just wait longer. Instead make the hang cheap and named (follow-up idea `pc-gate-vitest-teardown-hang-watchdog`): detect "all files reported, no summary for N s" or the `Timeout terminating forks worker` line, print the file and open handles, and end the stage with a distinct reason. Also `e2e-failure-detail.ts` describes rc=124 as "wall-clock cap after Ns" using the T0 figure, which overstates the cap by queue+sync; minor wording.

pool:check exit 13 (idea created in this branch).
