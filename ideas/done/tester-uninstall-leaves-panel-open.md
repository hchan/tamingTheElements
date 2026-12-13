---
status: done
added: 2026-12-13
priority: medium
---

# Tester UI teardown leaves the panel open

The cleanup returned by `installTesterUi` (src/ui/tester/install.ts) removed the key listener, badge and bench panel but never closed
the tester panel. An open panel kept `#testerPanelBackdrop` in the DOM, its capture-phase keydown listener (swallowing Escape/Tab),
its session subscription, and the module-level `open` flag, so `openTesterPanel` returned early after the next install.

Fixed: the cleanup now calls `closeTesterPanel()` first. Test in src/ui/tester/install.dom.test.ts (fails without the fix).
