---
status: done
added: 2026-12-01
---

# tour-opening-damage CLI: strict arg parsing

## Problem

The tour-opening-damage CLI args were not parsed strictly.

## Proposed fix

Added tools/sim/tour-opening-args.ts and used it in tools/sim/tour-opening-damage-cli.ts.

## Test

Added tests/repo/tour-opening-cli-args.test.ts.

Done: 2026-12-01. `parseTourOpeningArgs(argv)` exported from tools/sim/tour-opening-damage-cli.ts accepts digits-only positive integers (defaults 12 and 6); a bad value prints a usage error naming the argument and exits 2. CLI body is in `main()` behind an entry-point guard. Test: tests/repo/tour-opening-cli-args.test.ts.
