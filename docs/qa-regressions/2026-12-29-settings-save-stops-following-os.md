---
date: 2026-12-29
report: "After Save on a Settings screen that was open while the system's reduce motion or high contrast came on, the game ignored the system setting"
cause: "Save stored every box, including untouched ones now stale (idea [a11y-settings-save-keeps-following-os](../../ideas/done/a11y-settings-save-keeps-following-os.md))"
test: "`src/ui/screens/settings-a11y-os-flip.dom.test.ts`"
screenshot: "none"
---

Found by an accessibility hunt (not owner-reported).
