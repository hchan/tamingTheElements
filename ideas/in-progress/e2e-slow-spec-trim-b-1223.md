---
status: in-progress
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---

# Trim tests/e2e/tutorial.spec.ts by at least 40%

Owner goal: full e2e at most 30 min. tutorial.spec.ts is the slowest eligible spec in nightly raw-20261223-073044-full-2322b6 (114 s over 7 tests, 49.9 s for the lessons 9-11 walk alone). Cut at least 40% of its measured time: share one page where no fresh state is needed, fold the Skip and Escape leave tests together, merge the two lesson walks, step known-quiet ticks blind. Keep every assertion.

Acceptance: summed test time drops 40% or more (PC e2e before and after).
