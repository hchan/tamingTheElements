---
status: done
added: 2026-12-08
sim: no
size: S
---

# Tester panel: extract buildSaveBox

Move the "Hero and save" fieldset block of `openTesterPanel` in `src/ui/tester/panel.ts` into a top-level `buildSaveBox`, following `buildMatchBox` / `buildOptionBoxes`. Behaviour-preserving; `openTesterPanel` should be 60 lines or fewer.
