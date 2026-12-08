---
status: done
added: 2026-11-30
size: S
sim: no
---
# pc-gate.ts: pass decide().priority to the queue and set resolvedBy on green

Follow-up of [pc-gate-regate-after-fix](../done/pc-gate-regate-after-fix.md). `decide()` now returns `priority: 'high'` for a re-gate after main moved past an open red, but tools/ci/pc-gate.ts line ~222 still uses `priorityFor({ gateWasRed: isFirstRedResubmit(s) })` (true only when status.sha === firstRedSha), so a re-gate after a second red runs at normal priority. Wire the decision's priority into the submit call (or broaden isFirstRedResubmit and its pinned test). Also the `resolvedBy` / GREEN-names-red-runId part needs pc-run-ledger, which does not exist yet.

## Files
tools/ci/pc-gate.ts (serial with the builder retiring the hourly fast job), tests/repo/pc-gate-regate.test.ts.

## Depends-on
pc-gate-retire-hourly-fast, pc-run-ledger.
