---
status: done
added: 2026-12-13
---

# pad-select unit tests

`src/game/platform/input/pad-select.ts` (`firstPad`, `nthPad`) had no colocated test. Added `pad-select.test.ts` covering empty and
null lists, null holes, disconnected pads (skipped; a missing `connected` flag counts as connected), `n` of 0 and 1, `n` beyond the
list and a negative `n`. No behaviour bug found; the source is unchanged.
