---
status: done
sim: no
size: S
added: 2026-12-08
---

# QUICK_BACK_ID in online-quick relay and screen dom tests

`online-quick-relay.dom.test.ts` and `online-quick-screen.dom.test.ts` use the DOM-id literal `'quickBack'`. Import `QUICK_BACK_ID` from `./online-quick-view` instead. Test-only.
