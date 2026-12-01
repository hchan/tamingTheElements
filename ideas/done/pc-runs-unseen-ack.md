---
status: done
added: 2026-11-30
size: S
sim: no
---
# Unseen PC runs: CLI ack and a coord:show section

Parent: [pc-channel-open-decisions](../brainstorm/pc-channel-open-decisions.md). Brief 6 of the PC-to-Mac plan.

## Goal
`tsx tools/ci/pc-run-ledger.ts unseen --ack` prints the unseen rows and sets `seenAt` (ack is Mac-side; the Monitor `tail -F` becomes optional, missed lines are no longer lost). `coord:show` gains a "== pc runs ==" section listing unseen rows. The tick runs the unseen command. CLI via tsx, no package.json script.

## Files
tools/ci/pc-run-ledger.ts (CLI entry), tools/ci/coord-state.ts, tests/repo/pc-runs-unseen.test.ts (new). SHARED FILE: coord-state.ts is also edited by pc-channel-overdue; run serially (this one first). No package.json, docs/REPO-MAP.md or src/core/index.ts edit.

## Tests
A ledger with 2 unseen rows: the section lists both; after `--ack` the section is empty and a second call prints nothing (fails today: no section).

## Acceptance
Test passes; existing coord-state tests green; `gate:commit` green; no sim claim.

## Depends-on
pc-run-ledger.

## Findings
Plan section 1 line 8 and drop (g) (Monitor gap: lines written while unarmed are not replayed, no cursor) and section 5 brief 6; coord:show reads notices+status at coord-state.ts L217-222.
