---
status: done
sim: no
size: S
added: 2026-12-08
---

# Test and empty-input guard for tour-opening-damage summarize

`summarize(rows)` in `tools/sim/tour-opening-damage.ts` has no test and returns `{min: Infinity, max: -Infinity, mean: NaN}` on `[]`. Throw `summarize: no rows` instead and pin the behaviour in `tests/repo/tour-opening-damage-summarize.test.ts`.
