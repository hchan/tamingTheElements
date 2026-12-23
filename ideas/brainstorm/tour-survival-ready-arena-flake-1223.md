---
status: idea
added: 2026-12-23
priority: medium
size: S
sim: no
class: chore
---
# tour-challenges-survival: "waiting for a new ready arena" flake under nightly load

In the 2026-12-22/23 nightly, `tests/e2e/tour-challenges-survival.spec.ts` attempt 1 failed after 50 s (`fight()` waited 30 s for a new ready arena, predicate `arena !== window.__tteSeen`), and the retry passed at 58 s, adding about 108 s to the night. On the PC short lane the same spec takes 20.7 s. Check whether the first fight's `__tteSeen` marker is set before the Survival start click lands (so the first wait can never see a different arena), or raise the wait only for the nightly lane. Needs a repeat run on the full lane to reproduce.
