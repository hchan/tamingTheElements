---
status: done
added: 2026-12-01
---

# gate:fast releases its cpu-slot while waiting on a PC job

Related: gate-fast-release-cpu-slot-on-pc-wait (may land from another branch).

## Findings

Measured 2026-12-01 01:30-02:00: gate:fast held a .git/tte-cpu-slots/cpu-slot-N.lease (TTE_CPU_SLOTS default 2) while it submitted a
job to the PC lane (gate: submitted raw-...-unit-...) and waited. Holders sat 17-25 min at 0% CPU while 10-12 other gates queued with
load1 5-7. While waiting it spawned a new ssh to the PC (python3 tte-jobs/...) about every 0.3 s (about 24 in 8 s): runOnPc polled in a tight loop.

## Done

- cpu-slot.ts exports the slot (TTE_CPU_SLOT_NAME/ROOT/PID); gate-pc.ts calls beforeWait (tools/ci/cpu-slot-release.ts) after submit, before the wait. No local stage follows a submitted PC job (no Mac fallback), so no re-acquire is needed.
- PC wait polls every PC_POLL_MS (10 s), one ssh at a time.
- Test: tests/repo/gate-pc-slot-release.test.ts.
