---
status: done
added: 2026-12-30
priority: low
size: S
sim: no
class: bug
---
# tour-real-fights-compare counted unmatched fights as losses

The script already had tests (untested-modules-tests2-1230), none with a team or run present in one file only.
A tour team or survival run missing from the before file was counted as zero wins there, which made up a gain
(for example with a forgotten part file). A survival player with no before rows printed NaN and undefined.

## Outcome

The 95 % range now uses only the teams or runs in both files (`n/a` when there are none), and a survival player
with no before rows is shown as "after only". Test: tests/sim/tour-real-fights-compare.test.ts.
