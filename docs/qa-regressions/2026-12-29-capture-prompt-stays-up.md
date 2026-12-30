---
date: 2026-12-29
report: "Key Bindings went on asking for the new key or gamepad button after Tab or the other capture had ended the wait, and a refused Shift or Caps Lock was named ShiftLeft or CapsLock"
cause: "Only Escape and the timeout wrote a new status line when a capture ended, and the key namer had no words for keys that can only be refused (idea [capture-stale-prompt-1229](../../ideas/done/capture-stale-prompt-1229.md))"
test: "`src/ui/screens/key-bindings-stale-prompt.dom.test.ts`"
screenshot: "none"
---

Found by probing (not owner-reported).
