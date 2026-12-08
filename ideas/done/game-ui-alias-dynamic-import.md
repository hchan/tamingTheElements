---
status: in-progress
added: 2026-12-08
sim: no
size: S
priority: low
---

# game-ui-import-alias test also catches dynamic import, double quotes and vi.mock

The regex only matched static single-quoted `from` imports. Widen to from, import( and vi.mock( with either quote style, with a self-test.
