---
status: done
sim: no
size: S
added: 2026-12-08
---

# quick-failure-id-const

Export `QUICK_FAILURE_ID = 'quickFailure'` from `src/game/app/online-quick-view.ts`, use it at `failBox.id`, and replace the literals in `online-quick-screen.dom.test.ts` and `online-quick-relay.dom.test.ts`. Leave `'quickStatus'` alone.
