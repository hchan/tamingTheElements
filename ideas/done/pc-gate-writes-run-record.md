---
status: done
added: 2026-11-30
size: S
sim: no
---
# PC gate collect writes a ledger row for every outcome

Parent: [pc-channel-open-decisions](../brainstorm/pc-channel-open-decisions.md). Brief 3 of the PC-to-Mac plan.

## Goal
In `collect` of tools/ci/pc-gate.ts, every finished, not-run and unreachable outcome upserts a PcRun row. `addNotice` fires on every new red sha, not only on the non-red to red transition (drops silent drop e: a second red on a new sha while red gave a notify line but no red-notice). Fetch failure records the failure detail instead of a bare red (drop d).

## Files
tools/ci/pc-gate.ts, tests/repo/pc-gate-run-record.test.ts (new). SHARED FILE: pc-gate.ts is also edited by pc-gate-hourly-cadence and pc-gate-retire-hourly-fast; these slices must run ONE AT A TIME (the pool claim on the file). No package.json, docs/REPO-MAP.md or src/core/index.ts edit.

## Tests
Two consecutive reds on two shas produce two ledger rows and two red notices (fails today: one notice); a fetch failure row carries a reason; collecting the same job twice leaves one row.

## Acceptance
Test passes; pc-gate-cadence, pc-gate-behind-main, pc-gate-supersede tests still green; `gate:commit` green; no sim claim.

## Depends-on
pc-run-record, pc-run-ledger, pc-gate-hourly-cadence (same file, serial).

## Findings
Plan section 1 L199-205 (addNotice transition only, evidence row), L183 (fetch fail -> red w/o detail), L165 (poll throw stays pending, no line); section 5 brief 3.
