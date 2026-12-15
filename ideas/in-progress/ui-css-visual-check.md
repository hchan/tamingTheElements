---
status: in-progress
added: 2026-12-15
sim: no
size: S
priority: medium
---

# UI CSS screens visual check

The ui-css-backlog-shrink rounds 1 and 2 added about 40 CSS rules (23-help-polish.css, 04-settings.css) with no visual check. One e2e spec, tests/e2e/ui-css-screens-shots.spec.ts, shoots the menu screens at 1280x720 (shots in .scratch/ui-css-shots), asserts text stays inside the viewport, and any real layout defect gets a minimal CSS fix.
