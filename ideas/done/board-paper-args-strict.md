---
status: done
added: 2026-12-01
---

# board-paper: strict CLI arg parsing

## Problem

tools/sim/board-paper.ts parsed argv[2] with `Number()`: "abc" gave NaN (silent empty run); "1e3", " 5", "2.5" were accepted.

## Proposed fix

Exported `parseBoardPaperArgs(argv)`: digits only, positive safe integer, default 2000; a bad value prints a usage error naming `games` and exits 2.

## Test

tests/repo/board-paper-args.test.ts.

Done: 2026-12-01, strict parser added (board-paper-args-strict).
