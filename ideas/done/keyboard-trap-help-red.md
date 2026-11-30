---
status: done
added: 2026-11-29
size: S
sim: no
---

# Keyboard trap on #help (red)

tests/e2e/keyboard.spec.ts "no keyboard trap on #help" was an unrecorded red in the 2026-11-29 nightly.

Shipped (2026-11-29): the test matched the focused control with startsWith("Back"), and the open "How to fight" section carries a "Back to top, from How to fight" button that also matches; Enter on it scrolls and never leaves, so waitForRoute(#main) timed out. Not reproducible in 3 isolated runs (focus starts on the top Back link), so the order-dependent miss is the likeliest nightly cause, not proven. tabTo now takes an exact flag and the trap test uses it. No src change (Back is reachable; no trap).
