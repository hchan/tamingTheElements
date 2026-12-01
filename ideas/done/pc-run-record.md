---
status: done
added: 2026-11-30
size: S
sim: no
---
# PcRun record: one pure shape for every PC result

Parent: [pc-channel-open-decisions](../brainstorm/pc-channel-open-decisions.md). Brief 1 of the PC-to-Mac plan (`.scratch/pc-to-mac-comms-plan.md`).

## Goal
Add a pure module that turns a PC result into one `PcRun` record: `{runId (job id), kind gate|gate-fast|e2e-nightly|e2e-short, sha, lastGreenSha, suspect {from,to,count}, machine 'pc', verdict, code, failing[] file:line (max 10), logPath (tte-gate-relative), stage, next 'fix'|'resubmit'|'report'|'none', finishedAt, seenAt?, briefSlug?, resolvedBy?}`. The Mac builds it at collect from the gate-summary.json the PC job already writes (no PC-side change, no new fetch); e2e records come from results.json via the e2e-result-contract classify. Exports `fromGate(StoredStatus)` and `fromNightly(NightlyStatus)`.

## Files
tools/ci/pc-run.ts (new), tests/repo/pc-run.test.ts (new). No pc-gate.ts edit (that is pc-gate-writes-run-record). No package.json, docs/REPO-MAP.md or src/core/index.ts edit.

## Tests
`fromGate(red status, 1 failing file)` yields `failing[0]` as file:line and `next: 'fix'`; a green status yields `next: 'none'`; suspect range counts commits lastGreenSha..sha. Fails today because the module does not exist.

## Acceptance
Test passes; `gate:commit` green; no sim claim.

## Depends-on
e2e-result-contract (for the e2e codes and failure shape). Blocks pc-run-ledger consumers, pc-gate-writes-run-record, nightly-writes-run-record.

## Findings
Plan section 3 "PcRun record (pure, tools/ci/pc-run.ts)" and section 5 brief 1; today the status holds only the latest sha (section 1 line 8, silent drop i) and the RED line shows a step, not file:line (drop f).
