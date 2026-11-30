---
status: done
added: 2026-11-30
---

# Rerun online specs after wait-up migration

Verify in a browser the five specs migrated to tests/e2e/support/wait-up.ts in 4347911ed (chat-screenshot, online-lobby-live, online-p2-action-bar, online-quick, online-result), including the 150-tick hidden-tab test. Run via the e2e router, then repeat for stability.

Result 2026-11-30 (PC): round 1 had a real test bug (hidden-tab runTicks(a,150) can never be reached: lockstep stalls a about 108 ticks after b hides); fixed to runTicks(a,75). Round 2: 12 passed, no retries (router exit 3 was only the result fetch, ssh 255). Round 1 flakes (p2 bar screenshot timeout, quickMenu click timeouts) passed in round 2.

Result 2026-11-30 (PC): round 1 had a real test bug (hidden-tab runTicks(a,150) can never be reached: lockstep stalls a about 108 ticks after b hides); fixed to runTicks(a,75). Round 2: 12 passed, no retries (router exit 3 was only the result fetch, ssh 255). Round 1 flakes (p2 bar screenshot timeout, quickMenu click timeouts) passed in round 2.
