---
status: done
added: 2026-12-08
sim: no
size: S
---

# settings-dom-test-split

Split src/ui/screens/settings.dom.test.ts (374 lines): move the applyUiScale / loadSave and retired relay (TURN) describes to a new settings-save.dom.test.ts; shared fakeStore, flush, mountWith, submit go to settings-kit.ts. Test count unchanged, no duplicated helpers, both files under 300 lines.
