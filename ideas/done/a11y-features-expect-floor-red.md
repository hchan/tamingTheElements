---
status: done
added: 2026-12-01
---

# a11y-features expect floor red on main

tests/repo/e2e-raw-waits.test.ts "assertion floor" failed: "a11y-features.spec.ts: expects 37 < floor 39".

Cause: commit 165130cc9 (test-pyramid-shift-e2e-down slice 4) removed the e2e test "leaving the box as the OS default stores nothing" (2 expects) on purpose. Both asserts exist in src/ui/screens/settings-os-prefs.dom.test.ts ("leaving the boxes as the OS default stores nothing": stored save has no reduceMotion key; checkbox defaults follow the OS).

Fix: floor in tests/repo/fixtures/e2e-raw-waits.json lowered 39 to 37 for a11y-features.spec.ts (JSON has no comments; reason recorded here). Before: 1 failed, 6 passed. After: 7 passed.
