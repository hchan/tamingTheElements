---
date: 2026-12-29
report: "While choosing a key on Key Bindings, a browser shortcut (Ctrl+R, Cmd+L) set the bare letter as the new key and the shortcut did nothing"
cause: "The key and gamepad captures read every keydown, chords included (idea [key-rebinding-faults-1229](../../ideas/done/key-rebinding-faults-1229.md))"
test: "`src/ui/screens/key-bindings-chord-capture.dom.test.ts`"
screenshot: "none"
---

One defect found by reading the code; the table in docs/QA-REGRESSIONS.md is generated from these files.
