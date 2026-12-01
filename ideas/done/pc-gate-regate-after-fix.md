---
status: done
added: 2026-11-30
size: S
sim: no
---
# Re-gate at once after a fix merges on a red gate

Parent: [pc-channel-open-decisions](../brainstorm/pc-channel-open-decisions.md). Brief 9 of the PC-to-Mac plan.

## Goal
With an open red in the ledger and main moved past the red sha, `decide()` returns 'run' now at high priority, ignoring the hourly gap and the unchanged-sha skip. The first green at a sha descending from the red sha sets `resolvedBy` and emits GREEN naming the red runId.

## Files
tools/ci/pc-gate-logic.ts (decide), tools/ci/pc-priority.ts, tests/repo/pc-gate-regate.test.ts (new). SHARED with pc-gate-freeze-first-red (same logic file): run serially after it. No package.json, docs/REPO-MAP.md or src/core/index.ts edit.

## Tests
Open red fixture, main moved, last submit 5 min ago: `decide()` returns 'run' with high priority (fails today: waits the gap); no open red keeps the gap; green on a descendant sets `resolvedBy`.

## Acceptance
Test passes; pc-gate-cadence, pc-gate-behind-main, pc-gate-supersede still green; `gate:commit` green; no sim claim.

## Depends-on
pc-gate-freeze-first-red (same file, serial), pc-run-ledger (open red and resolvedBy).

## Findings
Plan section 3 "Re-gate" and section 5 brief 9.
