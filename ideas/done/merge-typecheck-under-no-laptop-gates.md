---
status: done
added: 2026-11-30
size: S
sim: no
---
# merge:queue runs `tsc -b` even with the no-laptop-gates switch on

With no-laptop-gates on, merge:queue runs only the conflict-marker scan and the changed-JSON check. On 2026-11-30, three test-file type errors reached main within a few hours this way:
- `pc-run.test.ts` used `hourly`;
- `pc-channel-overdue.test.ts` used `verdict: 'green'`;
- `pc-gate-regate-priority.test.ts` passed an optional priority where a string was required.

Each one turned main red, and the 23:00 precheck on main's tip would have failed. coordinator-loop rule 5 already names typecheck as part of the cheap merge check.

## Change
- tools/ci/merge-queue.ts: under no-laptop-gates, still run `tsc -b` (incremental, about 1-2 min) after the merge and before the "merged" line. On failure, revert the merge as other red checks do and print the first 10 error lines.

## Tests
- A fake check runner whose typecheck fails: the merge is refused and main is unchanged.
- With typecheck passing: the merge lands.
