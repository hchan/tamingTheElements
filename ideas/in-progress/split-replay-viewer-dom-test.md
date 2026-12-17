---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Split replay-viewer.dom.test.ts

`src/game/app/replay-viewer.dom.test.ts` (440 lines) is split with no assertion changes:

- `replay-viewer.dom.test.ts` (207 lines): screen, controls, open and error paths.
- `replay-viewer-recent.dom.test.ts` (180 lines): recent list, unhandled rejections, share link.
- `replay-viewer-mocks-testkit.ts` (hoisted state `h` and the three mock factories; no `./replay-viewer` import, so a
  `vi.mock` factory can use it without a cycle) and `replay-viewer-testkit.ts` (`mount`, `chooseFile`, hooks).

Passing count: 25 before, 25 after (`vitest run --project dom src/game/app/replay-viewer`).
