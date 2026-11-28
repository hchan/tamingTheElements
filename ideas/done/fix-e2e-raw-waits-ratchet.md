---
status: done
added: 2026-11-28
---

# fix-e2e-raw-waits-ratchet

Shipped: Replaced three raw page.waitForFunction(ARENA_READY) calls in damage-number-shot, hazard-foe-overlap and wall-tuck-shots e2e specs with waitForArena (unverified in a browser); grandfather counts untouched.
