---
status: done
added: 2026-12-01
sim: no
size: S
---

# e2e P0 estimate band after the durations refresh

Red: the PC gate (job raw-20261202-032724-unit-05e532) failed tests/repo/e2e-p0.test.ts:28 with
`expected 657 to be less than or equal to 520`. Commit 7c7e5b0 refreshed the e2e durations from the
real 2026-11-29 nightly, so the P0 estimate grew; the 380-520 band was a snapshot of the old data.

Fix: re-pinned the band to 525-790 s (measured 657 s, about +-20 %); the `< BUDGET_SEC` (3600)
assertion stays. Durations data and P0 tiers are unchanged.
