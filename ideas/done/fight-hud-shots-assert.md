---
status: done
added: 2026-12-13
---

# Fight HUD shots spec asserts

`tests/e2e/fight-hud-shots.spec.ts` had no expect calls and collected no page errors, so a broken HUD passed. Both tests now use `collectErrors` and assert `hudBars()` reports a life and a super rect per side. Long gate: visual, unchanged tag.
