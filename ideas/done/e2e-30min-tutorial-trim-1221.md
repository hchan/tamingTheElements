---
status: done
added: 2026-12-21
priority: high
---

# e2e 30 min: trim tests/e2e/tutorial.spec.ts

Owner's top priority is a 30-minute nightly e2e. tutorial.spec.ts took 89 s of test time in the 12-20 nightly (sha e7d792b, 1 worker).
Make it faster without losing any assertion: manual stepping instead of real-time waits, drop unread screenshot attaches, share page loads.

## Outcome

Done. tests/e2e/tutorial.spec.ts: the two combo-counter tests looked at the HUD after a raf on every sim tick; now they step and place the foe every tick but wait for a painted frame only every 4th tick (same assertions, same 2-hit chain). The unread `page.screenshot` to `.scratch` in the mid-arena test is dropped. Test count unchanged (6).
Measured on the PC, sum of the 6 test times: before 85.2 s (job raw-20261221-113736-short-b34f52, 1m34s wall); after 47.3 s (raw-20261221-114010-short-6d00ce, 56 s wall) and 51.4 s (direct path job 20261221-114130-short-cde6bc, 58 s wall); 44 percent and 40 percent faster. Combo test 5: 15.3 to 3.8 s; test 6: 31.8 to 9.1 s.
e2e ran on: PC (queue job raw-20261221-113736-short-b34f52, short lane, sha 54e1b9c = snapshot of HEAD 4c32e2d) -> exit 0 (before)
e2e ran on: PC (queue job raw-20261221-114010-short-6d00ce, short lane, sha 6e1ea7f = snapshot of HEAD e9a9f21) -> exit 0 (after 1)
e2e ran on: PC (job 20261221-114130-short-cde6bc, short lane, sha unknown (no status.json was fetched from the job)) -> exit 99 (after 2: all 6 passed; exit 99 is only the missing sha status on the direct TTE_E2E_VIA_QUEUE=0 path)
