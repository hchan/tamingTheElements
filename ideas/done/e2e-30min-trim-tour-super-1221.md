---
status: done
added: 2026-12-21
priority: high
---
# Trim the tour and arcade-super e2e specs (e2e-30min-trim-tour-super-1221)

Goal (nightly e2e under 30 min): per the nightly at e7d792b, tests/e2e/tour.spec.ts (~42 s) and tests/e2e/arcade-super.spec.ts (~41 s) are the next slowest untouched important-tier specs. Trim each by folding same-page tests with test.step, stepping with `?manual=1`, and dropping unread work, keeping every assertion. Keep a spec change only if it passes twice and its summed time drops 15 percent or more on both after-runs.

## Outcome

Not kept: neither fold reached the 15 percent bar on both after-runs, so both specs were reverted to main's version (no spec change merged).

Tried: tour.spec.ts folded the splash-skip test into the "Controls on the stage card once" test (one page and arena load fewer); arcade-super.spec.ts folded the listeners test into the first test (one demo arena load fewer). Every assertion kept (one `#tourHudStage` expect added so the e2e-raw-waits floor held). Method: `TTE_E2E_VIA_QUEUE=0 corepack pnpm e2e -- <both specs>` on the PC (no `--fresh` on main), exit 99 "sha unknown" with all tests passing each time.

Summed per-test times (s):
- before (10 tests, job 1m18s): arcade-super 38.2 (4.3 11.6 8.9 9.5 3.9), tour 36.5 (16.0 11.9 4.7 3.3 0.56)
- after run A (8 tests, job 1m05s): arcade-super 35.2 (-7.9%), tour 26.6 (-27%)
- after run B (8 tests, job 1m09s): arcade-super 34.9 (-8.6%), tour 31.4 (-13.9%)

Runs: before `e2e ran on: PC (job 20261221-121124-short-897c6d, short lane, sha unknown, 2026-12-21T04:13-08:00) -> exit 99`; after A `PC (job 20261221-122047-short-d59bf5, ...) -> exit 99`; after B `PC (job 20261221-122217-short-5164b9, ...) -> exit 99`. Both specs are dominated by page and arena loads that the folds cannot remove (the reduced-motion and Classic super tests, and the tour first test, need their own loads); run to run noise is about 3 s per test. A bigger win would need a shared pre-loaded arena fixture across the super tests, or `?manual=1` for the tour fight round, which is already stepped.
