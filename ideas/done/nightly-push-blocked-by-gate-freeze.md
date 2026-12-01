---
status: done
added: 2026-11-30
size: S
sim: no
---
# Nightly push refuses while a PC-gate freeze is on

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md), coordinator decision 1.

## Goal
Today pcGate is note-only for the 02:00 push (docs/OPTIMISTIC-CI.md L125). Make tools/ci/nightly-push.ts refuse (non-zero, one-line reason naming the frozen sha and the status file) when a freeze from pc-gate-freeze-first-red is on for a sha contained in the push range (`git merge-base --is-ancestor <frozenSha> <pushHead>`). A freeze on a sha not in the push stays a note. The refusal is reported by nightly:diagnose as NOT PUSHED so the fix loop picks it up.

## Files
tools/ci/nightly-push.ts (file name verified with git grep; the pure freeze check may live in a small new module), tests/repo/nightly-push-freeze.test.ts (new)

## Test that fails without the change
With a freeze fixture whose sha is an ancestor of the push head, nightly-push returns the refusal (today it pushes); with an unrelated sha or no freeze it still pushes.

## Acceptance
Test passes; existing nightly-push and nightly-diagnose tests green. No package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
After pc-gate-freeze-first-red (defines the freeze state). Parallel with pc-gate-red-to-fix-brief (different files).

## Decision from the PC-to-Mac plan
(`.scratch/pc-to-mac-comms-plan.md` section 5 brief 11 and D2, 2026-11-30.) Block the push only on an open gate red in the push range that is NOT classified flaky (redClass), read from the PcRun ledger, not from freeze.on (a freeze ages). A flaky red stays a note so it cannot stall a night. Files: tools/ci/nightly-push.ts (526 lines, one function), tools/ci/nightly-pc-gate.ts and the test. Risk row: run `gate:commit` in the worktree. Depends on pc-gate-writes-run-record. See [pc-channel-open-decisions](../done/pc-channel-open-decisions.md).
Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md), coordinator decision 1.
(`.scratch/pc-to-mac-comms-plan.md` section 5 brief 11 and D2, 2026-11-30.) Block the push only on an open gate red in the push range that is NOT classified flaky (redClass), read from the PcRun ledger, not from freeze.on (a freeze ages). A flaky red stays a note so it cannot stall a night. Files: tools/ci/nightly-push.ts (526 lines, one function), tools/ci/nightly-pc-gate.ts and the test. Risk row: run `gate:commit` in the worktree. Depends on pc-gate-writes-run-record. See [pc-channel-open-decisions](../done/pc-channel-open-decisions.md).
