---
status: idea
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

Open.
