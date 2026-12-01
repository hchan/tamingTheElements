---
status: done
added: 2026-11-30
size: S
sim: no
---
# PC channel overdue alarm

Parent: [pc-channel-open-decisions](../brainstorm/pc-channel-open-decisions.md). Brief 7 of the PC-to-Mac plan.

## Goal
A pure function evaluated by `coord:show` AND the tick (so it still works when the tick skipped on load or PC-down): gate due = main moved more than 75 min ago in the day window with no ledger record for a sha at or after it; nightly = no e2e record by 06:30; nothing at all in 26 h. Any hit prints a `pc-run OVERDUE ...` line.

## Files
tools/ci/pc-channel-overdue.ts (new), tests/repo/pc-channel-overdue.test.ts (new), a small hook in tools/ci/coord-state.ts. SHARED FILE: coord-state.ts is also edited by pc-runs-unseen-ack; run serially after it. No package.json, docs/REPO-MAP.md or src/core/index.ts edit.

## Tests
Fixed-clock fixtures: main moved 80 min ago with no record yields OVERDUE; 30 min yields none; no e2e record at 06:31 yields OVERDUE; a 26 h silent ledger yields OVERDUE. All fail today (no module).

## Acceptance
Test passes; `gate:commit` green; no sim claim. Residual risk recorded in pc-channel-open-decisions: the alarm only fires when someone runs coord:show while the launchd tick stays uninstalled.

## Depends-on
pc-runs-unseen-ack (coord-state serial), pc-run-ledger.

## Findings
Plan section 3 "Heartbeat/overdue" and section 2 failure modes (Mac asleep / no session: nothing; high-load skip stdout only); drops (a), (b) in section 1.
