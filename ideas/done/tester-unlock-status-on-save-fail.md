---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Tester unlock status ignores a failed save

`testerControls` (src/ui/screens/settings-sections.ts) shows "Full garrison unlocked" even when the save fails, and shows nothing when the load fails.
Fix: an error in the status ("Could not ...") on load or save failure or rejection; success text only on a successful save.
