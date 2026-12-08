---
status: done
added: 2026-12-08
sim: no
size: S
---
# Move the panel-options helpers tests into panel-options.dom.test.ts

The 'panel-options helpers' block at the end of src/ui/tester/panel.dom.test.ts tests panel-options.ts. Move it into panel-options.dom.test.ts with a small local rig. Acceptance: panel.dom.test.ts no longer imports ./panel-options; test count unchanged.
