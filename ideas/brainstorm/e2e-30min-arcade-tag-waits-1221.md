---
status: idea
added: 2026-12-21
size: S
priority: high
sim: no
class: chore
---

# Remove wall-clock waits from tests/e2e/arcade-tag.spec.ts (e2e-30min-arcade-tag-waits-1221)

Goal: no real-time holds or hovers in arcade-tag.spec.ts; step sim ticks or wait on conditions. Test: the spec itself, before and
after through the router. Acceptance: green and at least 10% faster, else reverted with the numbers recorded.

## Outcome (2026-12-21)

No change made: the spec has no wall-clock holds left. The 3 s Digit9 hold and 1.5 s hover are already `stepLive(1)` between
down and up, and there is no `waitForTimeout`. Baseline (PC job 20261221-181039-short-fc2b13, sha ccf3af7, x3): 12 passed in
163 s; per repeat picker 6.0-6.6 s, tag/KO 15.2-17.4 s, two rounds 14.7-16.6 s, 1280x720 KO 8.4-10.7 s (about 46-49 s). The only
real-time waits are the two `expect.poll` on the live region (5 s and 10 s timeouts), which are paced by the Announcer's 1.5 s
line gap: fix belongs to announcer-min-gap-test-flag-1221, not this spec. Remaining cost is fight setup and 160+ stepped ticks.
