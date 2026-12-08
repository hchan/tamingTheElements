---
status: done
added: 2026-11-30
priority: low
sim: no
size: S
blocked-by: none
parent: lobby-11-lobby-panel-polish
---

# Lobby panel Tab order dom test

Finish the focus order / Tab wrap item of lobby-11-lobby-panel-polish: a dom test in online-lobby-view.dom.test.ts that pins the Tab order across the panel's controls (list rows, Host/Cancel, Back) and states whether the panel traps focus (wrap) or lets Tab leave to the page. The view is changed only if the test exposes a real defect.

Done: online-lobby-view.dom.test.ts line 108 pins the Tab order, no focus trap.
