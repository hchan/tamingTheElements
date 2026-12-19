---
status: done
added: 2026-12-17
priority: low
---

# Weak tests round 5: ui

Replaced length > 0 assertions with exact values; each fails under one mutation of the code under test.

| Test | Mutation | Result |
|---|---|---|
| src/ui/router-titles.test.ts | tour title `World Tour` to `Tour` in router.ts | fails |
| src/ui/screens/about.test.ts | credit text edited in about.ts | fails |
| src/ui/screens/ui-pure-exports.test.ts | ABOUT_LINES text edited | fails |
| src/ui/screens/objectives.test.ts | `level(s) to meet` text in core/rules/objectives.ts | fails |
| src/ui/screens/help-static-copy.test.ts | gamepad Move keys text in help-controls.ts | fails |

No src/game test was changed; the src/game matches left were not-throw guards that already pair with exact state checks.
