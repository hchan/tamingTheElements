---
status: done
added: 2026-12-30
priority: low
size: S
sim: no
class: bug
---
# Sim tools accepted bad input or failed late on it

- lock-search crashed with ENOENT after the first hero's search when the report's folder (default .scratch/) did not exist.
- tour-real-fights-cli crashed on `--stages=10` and ran `--retry=4` or more, a run with fewer than no continues.
- tour-modes-cli read `--from=2026-02-30` as March 2.
- tour-real-fights-compare and level-order-cli ignored surplus arguments, so a forgotten comma compared the wrong files.

## Outcome

Each is refused with exit 2 (or the folder is made). Tests: tests/sim/lock-search.test.ts, tests/sim/tour-real-fights-cli.test.ts,
tests/sim/tour-modes-cli.test.ts, tests/sim/tour-real-fights-compare.test.ts, tests/sim/level-order-cli.test.ts.
