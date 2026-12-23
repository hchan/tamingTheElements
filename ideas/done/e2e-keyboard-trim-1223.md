---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Trim tests/e2e/keyboard.spec.ts

The newest nightly (raw-20261223-141947-full-68fff0) spent about 111 s on keyboard.spec.ts (16 tests, each re-seeding the menu).
Rotate the secondary route cases per UTC day with `pickDaySubset` and a `TTE_E2E_KEYBOARD_FULL` flag (weekly rest run), pinning the
regression-critical routes. If no safe cut exists, close as NO-GO.

Acceptance: measured before and after seconds in Outcome; no assertion removed (every route still runs within a few days or under the FULL flag).

## Outcome

Rotated the no-trap route cases (settings and keyBindings pinned, the other six over 3 UTC days) and the Shift+Tab sticky-bar check
(keyBindings pinned, settings on alternate days) in tests/e2e/keyboard.spec.ts; `TTE_E2E_KEYBOARD_FULL=1` (weekly rest run, picked up by the
flag scan) runs all 16. Measured on the PC short lane: before 16 passed in 34 s (job raw-20261223-165822-short-7151f7), after 11 passed in
24 s today (job raw-20261223-170040-short-96f845); the nightly's 111 s was under load. No assertion removed; tools/ci/e2e-durations.json (sec 22) unchanged.
