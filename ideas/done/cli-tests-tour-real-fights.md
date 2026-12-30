---
status: done
added: 2026-12-30
priority: low
size: S
sim: no
class: bug
---
# A stopped challenges run of tour-real-fights-cli lost its rows

Both tour-real-fights scripts already had tests. The missing case: a `challenges` run saved nothing until its first Daily
line, though the rows were meant to survive a stopped run (none on disk after 87 s and three printed lines).

## Outcome

Rows are now saved after every fight and renamed into place. Test: tests/sim/tour-real-fights-cli.test.ts. Also added a
loss-of-wins case in tests/sim/tour-real-fights-compare.test.ts.
