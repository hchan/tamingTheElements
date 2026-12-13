---
status: done
added: 2026-11-30
---
# PC queue: a retry of a red runs first

Goal (owner 2026-11-30): a job that re-runs failing specs or a red gate is queued ahead of routine jobs on the 4060, never preempting a running job, never starving others (age cap 30 min).

Findings: order was FIFO by pueue task id per lane (cpu-short, cpu-full, gpu). The job server source is in this repo (tools/gpu-queue/ctl.py) and is installed on the PC by `pnpm gpu:setup`, so the ordering lives there.

Files: tools/gpu-queue/ctl.py (`submit-raw --priority high`, `jump_count`, cap `raw-priority`), tools/gpu-queue/client.ts, tools/ci/pc-priority.ts (+ pc-priority-red.ts), tools/ci/e2e-route-remote.ts, tools/ci/pc-gate.ts.
Test: tests/repo/pc-priority.test.ts, tools/gpu-queue/test_ctl.py.
Acceptance: unit tests green; after `pnpm gpu:setup` a retry job reports place 1 behind running jobs. An old server without the cap gets plain FIFO.
