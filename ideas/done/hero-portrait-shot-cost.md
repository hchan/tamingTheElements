---
status: done
added: 2026-12-01
---

# hero-portrait-shot e2e cost

`tests/e2e/hero-portrait-shot.spec.ts` was about 940 s, 20 percent of the nightly full e2e. Measured on an idle PC (short lane, job 20261201-200204-short-353744): 8 tests, 13-25 s each, 132 s of test time (2m18s job); under nightly load the same tests take several times longer, because each test reboots the game and lazily loads 4096 px atlases.

Chosen: rotation, not a shared boot. Sharing one page does not help: `arcade()` navigates with a full `page.goto` (the atlases reload), and the two heroes of each pair load their own atlases whichever page hosts them, so a shared boot saves only the boot. Instead the default run executes one of 6 slots per night (UTC day modulo 6): 5 disjoint hero pairs covering all 10 portrait heroes once, plus the World Tour test. Every hero is drawn at least every 6 nights; `TTE_E2E_PORTRAIT_FULL=1` or `SHOT_DIR` runs all 6, `TTE_E2E_PORTRAIT_SLOT=n` pins one. Assertions are unchanged. Dropped cross pairings (sindarosa vs curomo, curomo vs pax, cyclonius vs rokcore); each hero keeps a pair.

Follow-up: wire `TTE_E2E_PORTRAIT_FULL=1` into a weekly lane if one is wanted; today the rotation is the weekly coverage.
