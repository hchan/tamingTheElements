---
status: idea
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
