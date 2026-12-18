---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# Strengthen weak UI screen tests (round 4)

Five dom tests under `src/ui/screens` asserted only `not.toThrow`, `toBeDefined` or `toBeTruthy`. Each now asserts a value:
hero-panel (setAction adds no `.heroAdd`), menu-showcase (torn-down mount leaves the host with 0 child nodes), wiki
(partner line names the right element), settings-sections (slider `aria-valuetext` is "40 percent" after a change),
screens-a11y-names (settings form is a FORM). Test files only.
