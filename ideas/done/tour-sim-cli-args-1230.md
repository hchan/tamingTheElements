---
status: done
added: 2026-12-30
priority: low
size: S
sim: no
class: bug
---
# Tour sim tools still took some bad input

- tour-real-fights-compare printed a stack for a missing or broken file, and printed nothing with exit 0 for a file without rows.
- tour-real-fights-cli printed a stack for a bad `--curve`, read `--retry=1=2` as 1, ignored tour-only flags in other modes,
  did nothing with only the idle player outside tour, and lost the rows when the output folder did not exist.
- tour-modes-cli ran a rung above the ladder's top or a made-up season, and ignored another mode's flags.

## Outcome

Each is refused with exit 2 (the output folder is made). Tests: tests/sim/tour-real-fights-compare.test.ts,
tests/sim/tour-real-fights-cli.test.ts, tests/sim/tour-modes-cli.test.ts.
