---
status: done
added: 2026-12-15
priority: medium
---

# Hero panel keyboard and empty dom tests

dom tests in `src/ui/screens/hero-panel.dom.test.ts`: the Add-to-team button is a type=button in the tab order, fires onAdd on click and keyboard activation, is absent (and setAction safe) without onAdd, and a hero with no quirks renders no empty Quirks list.
