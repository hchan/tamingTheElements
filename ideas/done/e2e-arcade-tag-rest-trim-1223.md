---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---

# Trim tests/e2e/arcade-tag-rest.spec.ts by 40%

Owner goal: full e2e at most 30 min. The spec summed 150 s in nightly raw-20261223-073044-full-2322b6.
Share one Arcade page where state allows, merge duplicated settles, step quiet ticks blind. Keep all cited titles and assertions.

## Outcome

Test count 4 -> 3 (reduced-motion call-scale check merged into the swap press test, same page, callScale assertion kept; titles not cited in known-red.json or QA-REGRESSIONS). The three tests share one page (beforeAll/afterAll), and the swap retry loop reads the tag state blind (no two-rAF wait per retry).

Summed test time on the PC short lane, all passed:
- Before: raw-20261223-085137-short-bff3f2: 4 tests, 12.8 + 7.1 + 4.9 + 12.1 = 36.9 s.
- After 1 (shared page and merge only): raw-20261223-085509-short-4ae3bd: 3 tests, 42.3 s (page sharing alone did not help: the cost is arena stepping, not page boot).
- After 2 (plus blind reads): raw-20261223-090031-short-4e150a: 3 tests, 3.3 + 9.3 + 13.8 = 26.4 s = -28% (target 40% NOT met).

The nightly 150 s figure was load-inflated; the quiet-PC baseline is 36.9 s. The rest is arena boot (about 3 s per test) and sim stepping through two KO rounds in the 3v3 test, which is needed for the results assertions.
