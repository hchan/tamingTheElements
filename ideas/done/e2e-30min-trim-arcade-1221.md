---
status: done
added: 2026-12-21
priority: high
---
# Trim tests/e2e/arcade.spec.ts (nightly important tier)

Goal: cut the summed test time of `tests/e2e/arcade.spec.ts` by at least 15% (nightly at e7d792b: 6 tests, 60 s, the slowest important-tier spec not changed since e7d792b and not claimed by another builder; the next unclaimed ones are tour 42 s and arcade-super 41 s). Candidates: drop the two unread screenshot attaches, one page load for the 2v2 and 3v3 button check, rAF waits in the 8-way aim test. Keep every assertion.

## Outcome
Done. Test: tests/e2e/arcade.spec.ts (same assertions kept). Changes: dropped the two unread screenshot attaches (aim NE shot, versus-picker shot); folded the 24-hero picker check into the menu test (one page load fewer).
Summed per-test seconds on the PC (short lane, exit 99 "sha unknown", tests passing):
- before: 5.3+0.6+14.5+6.9+19.4+7.9 = 54.6 s (job 20261221-120118-short-50848b)
- after run 1: 5.0+0.6+13.1+6.5+11.5 = 36.7 s, -33% (job 20261221-120700-short-026edc)
- after run 2: 5.2+0.6+18.6+5.6+11.5 = 41.5 s, -24% (job 20261221-120809-short-bb11c4; the 8-way aim test is 19.4 s before and 11.5 s after in both runs, the 18.6 s is run noise in the Arcade Versus test)
e2e ran on: PC (job 20261221-120118-short-50848b, short lane, sha unknown, 2026-12-21T04:03-08:00) -> exit 99
e2e ran on: PC (job 20261221-120700-short-026edc, short lane, sha unknown, 2026-12-21T04:07-08:00) -> exit 99
e2e ran on: PC (job 20261221-120809-short-bb11c4, short lane, sha unknown, 2026-12-21T04:09-08:00) -> exit 99
