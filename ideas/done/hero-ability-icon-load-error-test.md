---
status: done
priority: low
sim: no
size: S
added: 2026-12-08
---

# Test hero ability icon load and error handlers

`abilityIcon` in `src/ui/screens/hero-panel.ts` adds `heroIconStrip` on load for wide images and removes the img on error; neither handler had a test. Add dom tests in `hero-panel.dom.test.ts`.
