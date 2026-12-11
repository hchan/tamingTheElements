---
status: done
sim: no
size: S
added: 2026-12-08
---

# Split settingsScreen renderForm

`settingsScreen` in src/ui/screens/settings.ts is about 122 lines, mostly nested `renderForm`. Move the advanced section builder (World Tour, Other, transfer controls) and the submit handler (load, apply, save) to module-level functions. No behaviour, DOM order, id or text change. Acceptance: no function over 80 lines, settings dom tests green unchanged.
