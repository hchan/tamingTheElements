---
status: done
class: process
added: 2026-12-20
priority: low
---

# coord:tick prints one line when load1 is 28 or more

Source: the coordinator, 2026-12-20 tick efficiency lines.

`pnpm coord:tick` prints the full summary even when the tick prompt says to reply in one line at load1 >= 28. Print a single `load N: no launch, no merges` line and skip the rest.

files: tools/ci/coord-tick.ts and its test. acceptance: a test with load 30 sees exactly one line.

## Outcome

`tick()` returns one `load N: no launch, no merges` line at load1 >= 28; test: tests/repo/coord-waiting-gate.test.ts.
