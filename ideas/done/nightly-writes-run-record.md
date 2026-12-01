---
status: done
added: 2026-11-30
size: S
sim: no
---
# Nightly e2e collect writes a ledger row

Parent: [pc-channel-open-decisions](../brainstorm/pc-channel-open-decisions.md). Brief 4 of the PC-to-Mac plan.

## Goal
When nightly-e2e collects the 23:00 PC run, build a PcRun (`kind: e2e-nightly`, via `fromNightly`) and upsert it, so the nightly result sits in the same ledger as gate runs and the overdue check can see "no e2e record by 06:30".

## Files
tools/ci/nightly-e2e.ts, tests/repo/nightly-e2e-run-record.test.ts (new). Does not touch pc-gate.ts, so it can run parallel with the pc-gate.ts slices. No package.json, docs/REPO-MAP.md or src/core/index.ts edit.

## Tests
A collected nightly fixture (green, and one with 2 failing specs) writes one row with the right verdict and file:line failing list; collecting twice leaves one row. Fails today: no row is written.

## Acceptance
Test passes; existing nightly-e2e and nightly-diagnose tests green; `gate:commit` green; no sim claim.

## Depends-on
pc-run-record, pc-run-ledger.

## Findings
Plan section 1 "Nightly:" chain (nightly-e2e submit 23:00 -> nightly-watch -> nightly-fix collect-and-fix -> nightly-status.json) and section 5 brief 4.
