---
status: done
sim: no
size: S
added: 2026-12-08
---

# QUICK_STATUS_ID const

`'quickStatus'` is a raw id literal in online-quick-view.ts, online-quick-kit.ts and online-quick-screen.dom.test.ts. Export `QUICK_STATUS_ID`
from online-quick-view.ts (as `QUICK_FAILURE_ID`) and use it in all three. Acceptance: `git grep -n "'quickStatus'" -- src` finds only the definition.
