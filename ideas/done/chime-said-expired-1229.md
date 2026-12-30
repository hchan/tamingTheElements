---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A Resonance Chime was announced as expired after it rang

## Goal

The second ring ends with reason timeout, so the screen reader said the trap expired after it had hit.

## Outcome

A Chime's timeout is no longer announced. Test: `src/game/hud/trap-feedback-real.test.ts` (real sim fight, failed first). Not checked in a browser.
