---
status: done
added: 2026-12-30
priority: low
size: S
sim: no
class: test
---
# Direct tests for level-order-cli and tour-modes-cli

## Outcome

Both tools already had refusal tests (and `daily` rows for tour-modes). Added the `ladder` row shape and `--handicap`
what-if, plus more refused arguments. No bug found. Not covered: the `level-order-cli` rows (288 full fights) and the
`survival` rows (about 70 s per seed). Tests: tests/sim/level-order-cli.test.ts, tests/sim/tour-modes-cli.test.ts.
