---
status: idea
added: 2026-12-21
priority: high
---
# Trim tests/e2e/arcade.spec.ts (nightly important tier)

Goal: cut the summed test time of `tests/e2e/arcade.spec.ts` by at least 15% (nightly at e7d792b: 6 tests, 60 s, the slowest important-tier spec not changed since e7d792b and not claimed by another builder; the next unclaimed ones are tour 42 s and arcade-super 41 s). Candidates: drop the two unread screenshot attaches, one page load for the 2v2 and 3v3 button check, rAF waits in the 8-way aim test. Keep every assertion.

## Outcome
Open.
