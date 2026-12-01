---
status: done
added: 2026-11-30
size: S
sim: no
---
# Nightly fix prep takes open PC-gate reds

Parent: [pc-channel-open-decisions](../brainstorm/pc-channel-open-decisions.md). Brief 10 of the PC-to-Mac plan.

## Goal
`nightly-fix-prep` includes open (unresolved) gate-red ledger rows as fix candidates beside the nightly e2e reds, with the runId, file:line and suspect range, so the 05:00 fix loop repairs a daytime gate red too.

## Files
tools/ci/nightly-fix-prep.ts, tests/repo/nightly-fix-prep-gate-reds.test.ts (new). Does not touch pc-gate.ts. No package.json, docs/REPO-MAP.md or src/core/index.ts edit.

## Tests
A ledger with one open gate red and a clean nightly status: prep lists 1 candidate with that runId (fails today: none); a resolved red is not listed.

## Acceptance
Test passes; existing nightly-fix tests green; `gate:commit` green; no sim claim.

## Depends-on
pc-gate-writes-run-record (the rows must exist).

## Findings
Plan section 5 brief 10; nightly chain in section 1 (nightly-fix collect-and-fix reads only nightly-status.json today).
