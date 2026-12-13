---
status: done
added: 2026-12-13
priority: low
---

# golden:record argv handling and atomic writes

`tools/gen/record-golden.ts` threw an uncaught parse error on an unknown flag and wrote its fixtures one by one, so a throw mid-way left a half
re-recorded set. Now `main(argv)` prints usage and returns 2 on a bad flag or ruleset (0 on `--help`), records and serializes everything in
memory before the first write, and writes through `writeAtomic`. `tools/sim/balance.ts` writes the baseline and report through `writeAtomic` too.
Test: `tests/repo/golden-tools-argv-atomic.test.ts`. No fixture or baseline changed.
