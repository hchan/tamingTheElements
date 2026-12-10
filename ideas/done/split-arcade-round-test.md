---
status: done
added: 2026-12-08
sim: no
size: S
---

# Split src/core/sim/systems/arcade/round.test.ts

round.test.ts is 480 lines (limit 500). Split by describe group into two files; shared helpers go into one small non-test helper file.
Test-only change.

## Result

Split into round.test.ts (191 lines: table, intro, KO, time over), round-match.test.ts (241 lines: between rounds, best of 3, Classic,
determinism) and round-helpers.ts (70 lines, shared helpers). `it` count before 19, after 11 + 8 = 19 (the brief said 27; the file
had 19 `it` calls in 8 describe blocks). vitest on both files: 19 passed.
