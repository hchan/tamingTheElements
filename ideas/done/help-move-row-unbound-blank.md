---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Help Move row shows a blank for an unbound direction

`keysOf` in src/ui/screens/help-controls.ts joins an empty binding to '', so Move reads "W or ArrowUp, , S, D". An unbound direction should read "unbound", as the other Help rows do.
