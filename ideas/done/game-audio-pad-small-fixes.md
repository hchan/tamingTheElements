---
status: done
sim: no
size: S
added: 2026-12-08
---

# Game audio and pad small fixes

`padButtonLabel` returned "Button NaN", "Button -1" and "Button 1.5" for non-index input; it now returns "Button ?".
`sampleId` in sample-sfx.ts stays exported: tests/repo/sfx-sample-files.test.ts imports it.
