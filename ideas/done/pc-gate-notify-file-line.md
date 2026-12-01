---
status: done
added: 2026-11-30
size: S
sim: no
---
# RED notify line names the failing file:line and runId

Parent: [pc-channel-open-decisions](../brainstorm/pc-channel-open-decisions.md). Brief 5 of the PC-to-Mac plan.

## Goal
The RED line in `~/claudetmp/pc-gate-notify.log` names the failing file:line and the runId instead of the step ("FAIL test 177.3 s"). This slice absorbs `pc-gate-notify-e2e-result` (same file); mark that idea merged into this one when done.

## Files
tools/ci/pc-gate-notify.ts, tests/repo/pc-gate-notify-file-line.test.ts (new). Does not touch pc-gate.ts. No package.json, docs/REPO-MAP.md or src/core/index.ts edit.

## Tests
A red notice with 2 failing entries renders `RED <sha> tests/x.test.ts:12 (+1) run <id>`; fails today (prints the step only). Dedupe key red:sha:stage unchanged.

## Acceptance
Test passes; existing notify tests green; `gate:commit` green; no sim claim.

## Depends-on
None hard; reads the failing[] shape from pc-run-record when available (else the analyzeFailure output).

## Findings
Plan section 1 drop (f) "RED line shows step not file:line" and section 5 brief 5 (absorbs pc-gate-notify-e2e-result).
