---
status: in-progress
priority: low
added: 2026-12-08
---

# Arcade preview key stays unread

`src/game/platform/arcade-setting.ts` keeps the `arcadePreview` key only so old saves load. Pin with `tests/repo/arcade-preview-unread.test.ts`
that only the setting module, the settings screen and their tests mention it in src and tests.
