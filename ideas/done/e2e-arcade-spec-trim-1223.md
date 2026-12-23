---
status: done
added: 2026-12-23
priority: high
class: e2e-trim
---

# Trim tests/e2e/arcade.spec.ts by at least 40%

goal: cut `tests/e2e/arcade.spec.ts` (117 s in nightly raw-20261223-073044-full-2322b6) by at least 40%, keeping every assertion and every title cited by known-red.json or QA-REGRESSIONS.md.
files: tests/e2e/arcade.spec.ts
test: the spec itself
acceptance: PC e2e before and after seconds recorded in the Outcome
sim: no

## Outcome

Done. The two no-save `?ff=arcade` tests (8-way aim, touch Super) now share one page and one arena (the aim test boots it, the touch-Super test plays it out and then also walks Escape-from-the-picker), and the aim checks poll instead of waiting two rAF frames each. All five titles and assertions are kept.

- Before: PC e2e job raw-20261223-085131-short-3e6fa9 (sha ec6254d): 5 passed, per-test 6.8+0.7+16.0+9.4+11.4 = 44.3 s, run 1m16s.
- After: PC e2e job raw-20261223-090421-short-0f6f38 (sha 3a6a7b4): 5 passed, per-test 5.2+0.6+13.8+4.4+6.5 = 30.5 s, run 44 s.
- Cut: 31% of per-test seconds, 42% of the run wall time. The per-test sum is short of the 40% goal: arena boots (2-4 s each, five left) dominate and are not shareable across the menu-flow test and the 1280x720 2v2/3v3 test.
- A first after-run (raw-20261223-085904-short-42afa8) was red: a super fired right after the aim test's Fire Blast did not start; fixed with 150 idle ticks.
- Follow-up candidate: test 3 (13.8 s, seed + two axe audits + rematch boot) is the remaining big item.
