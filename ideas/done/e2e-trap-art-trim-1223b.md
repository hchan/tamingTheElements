---
status: done
added: 2026-12-23
size: S
sim: no
class: chore
priority: high
---

# Trim tests/e2e/trap-art.spec.ts by UTC-day rotation

trap-art.spec.ts costs about 175 s for 8 tests (tools/ci/e2e-durations.json), each with its own Arcade boot. Keep the World Tour decal test and the Ember Moth test daily; rotate the three hero cases and the two wall cases by UTC day (tests/e2e/support/day-subset.ts); `TTE_E2E_TRAP_ART_FULL=1` or a SHOT_DIR run runs all.

Acceptance: daily cost about 4 tests instead of 8, every case runs at least once every 3 days, green on the PC.

## Outcome

tests/e2e/trap-art.spec.ts keeps the World Tour and Ember Moth tests daily and rotates the three hero cases and two wall cases over 3 UTC-day slots (day-subset.ts); TTE_E2E_TRAP_ART_FULL=1 or SHOT_DIR runs all (the weekly rest run picks the flag up by nightly-e2e-full-flags). Measured on the PC (short lane): before 7 passed, 1m02s (raw-20261223-164722-short-e76324); after 3 passed, 33 s (raw-20261223-164905-short-e1af69). The 175 s in e2e-durations.json was stale (the real cost was 62 s); a day with two rotating cases runs 4 tests, about 45 s.
