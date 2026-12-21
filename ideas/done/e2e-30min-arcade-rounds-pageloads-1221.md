---
status: done
added: 2026-12-21
priority: medium
---

# arcade-rounds e2e: the time is page loads, not polls (e2e-30min-arcade-rounds-step-1221)

Measured on the PC, sha dc79fc1: tests/e2e/arcade-rounds.spec.ts takes 38.6 s (4.0, 6.7, 5.1, 10.9, 7.9 s). The sim is already
`?manual=1` stepped. Replacing the `expect.poll` calls with page-side `waitFor` predicates (async `rounds()`, live-region text)
passed but did not help: 44.5 s on the same PC (13.8 s for the reduced-motion test, noise included), so it was dropped.
The cost is the 8 page loads (3 `demo()` reloads in the reduced-motion test, 4 menu-to-Versus walks) and the 2-2 draw test's
audio unlock. Next slice: reach Versus by URL instead of the menu click, and share one load where a test reloads.

## Outcome

Done. No URL flag reaches the Arcade Versus fight with the same 1v1 setup (`?ff=arenaDemo,arcade` is the 2v2 demo), and the
reduced-motion pref is read when the match is built, so those reloads stay. Instead the three tests that each walked
menu -> Versus (round flow, hero-name strip, live-region lines plus leaving) became one test with every assertion kept
(5 tests -> 3; the only dropped expects are two repeated "round 1 banner is shown" polls and a repeated errors check;
`e2e-raw-waits.json` floor 45 -> 42). The sudden-death and reduced-motion tests are unchanged.

Before (PC, sha dc79fc1): 38.6 s; 4.0, 6.7, 5.1, 10.9, 7.9 s.
After run 1 (PC, sha a6a262c): 31.2 s (19% faster); 6.8 s (merged round-flow), 13.8 s (reduced motion, noise), 3.7 s (2-2 draw).
After run 2: 31.2 s with identical per-test times; the router printed the same queue job, so it may be a replay of run 1, not an independent run.
e2e ran on: PC (queue job raw-20261221-113406-short-5f5ae8, short lane, sha 1eff4b5 = snapshot of HEAD a6a262c, 2026-12-21T03:36-08:00) -> exit 0
e2e ran on (run 2): PC (same line printed, job 20261221-113645-short-d4f89a) -> exit 0
