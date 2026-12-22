---
status: done
added: 2026-12-20
priority: high
---

# PC lanes: short and unit jobs run beside a full job

Measured 2026-12-20: five builder `check:pc` jobs waited 10-40 min on the PC while Mac load1 was 2-12. Causes: job.sh's
pre-lock guard needs PC load1 <= 10 for every non-reserved job, but a full e2e runs at load1 12-17 on the 12-core PC
(health.csv of the 2026-12-12 full runs); builder `check:pc` jobs share the single unit clone and lock with the hourly
reserved `gate:commit`; the router's `shortHold` holds a short submit up to 600 s whenever the full lane is busy.

## Done in this slice
- `tools/ci/pc-lane-concurrency.ts`: pure `admit(slot, view)` (cap 2 short/unit jobs, the reserved gate not counted;
  load1 <= 16; second unit slot needs its clone and 8 GB free RAM) and its shell mirror `ADMIT_SH` used in job.sh.
- `renderJob(spec, { concurrent })`: short/unit jobs admit at load1 <= 16; a unit job takes unit slot b
  (`lanes/unit-b`, `locks/unit-b.lock`, `tmp/unit-b`) when slot a is busy. The reserved gate always takes slot a and the
  full lane is unchanged, so two full jobs never run at once.
- `shortHold` (pc-decide.ts): with `besideFull`, a busy full lane alone no longer holds a short run at probe load1 <= 16.
- `tools/dev/pc-setup.sh` creates the unit-b clone. Until it runs on the PC, slot b is skipped (serial unit lane).
- Rollback switch: `touch .claude/pc-lanes-serial.on` (or `TTE_PC_LANES_SERIAL=1`) renders the old serial job.sh and
  restores the router hold.
- Test: tests/repo/pc-lane-concurrency.test.ts.

## Follow-ups
- Run `tools/dev/pc-setup.sh` on the PC (creates the unit-b clone) so slot b is live.
- ctl.py keeps pueue parallel 1 per cpu group, so a short e2e still queues in `cpu-short` behind the hourly pc-gate job
  (which is submitted there) and only one `check:pc` runs at a time in `cpu-unit`. Raising `cpu-unit`/`cpu-short` to 2
  needs a ctl.py change (ensure() only sets parallel for new groups) and a `pnpm gpu:setup` deploy.
- `pc:probe` reports slot a only; add unit-b to the lane view.
- Measure: queue seconds of check:pc jobs before/after (status.json `queueSec`).

## Outcome

Shipped: merge 3b93bc1be; follow-ups (run pc-setup on the PC, ctl.py parallel 2) are PC-side, not tracked here.
