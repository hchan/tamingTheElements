---
status: done
added: 2026-12-01
---

# tour-opening-damage CLI: strict arg parsing

## Problem

TODO

## Proposed fix

TODO

## Test

TODO

Done: 2026-12-01. `parseTourOpeningArgs(argv)` exported from tools/sim/tour-opening-damage-cli.ts accepts digits-only positive integers (defaults 12 and 6); a bad value prints a usage error naming the argument and exits 2. CLI body is in `main()` behind an entry-point guard. Test: tests/repo/tour-opening-cli-args.test.ts.
