---
status: done
priority: low
added: 2026-12-08
---

# Fullscreen toggle out of the responsive e2e

Deleted the e2e `the F key and the button toggle fullscreen where the browser allows it` from `tests/e2e/responsive.spec.ts`. `src/game/boot/presentation.dom.test.ts` already pins the button click, the F key, typing-target ignore and cleanup on destroy. Shown red by removing `toggle()` from `onKey` (2 tests fail) and by replacing the click handler (1 fails), both reverted. `e2e-durations.json` responsive.spec.ts: tests 18 to 17, srcTests 4 to 3.
