---
slug: retry-save-double-click-focus
status: done
added: 2026-12-13
priority: medium
---

# Retry saving: in-flight guard and focus handling

The Retry saving button now disables itself and sets aria-busy while the save runs, ignores re-entry, moves focus to the first menu link when the save succeeds (before the button is removed) and re-enables and refocuses itself on failure. Tests: src/game/app/flow-retry-save.dom.test.ts.
